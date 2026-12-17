export type GyroStatus = 'idle' | 'active' | 'denied' | 'unsupported';

export interface GyroComputeParams {
  beta: number | null;
  gamma: number | null;
  orientationAngle: number;
  zeroOffset?: number;
  deadzoneDeg?: number;
  maxTiltDeg?: number;
}

/**
 * Pure helper converting DeviceOrientation angles into normalized steering [-1, 1]
 * across Portrait (0 / 180) and Landscape (90 / -90 / 270) on iOS & Android.
 */
export function extractRawTiltDegrees(
  beta: number | null,
  gamma: number | null,
  orientationAngle: number
): number {
  const b = beta ?? 0;
  const g = gamma ?? 0;
  const normalized = ((orientationAngle % 360) + 360) % 360;

  if (normalized === 90) {
    // Landscape-left (notch on left on iPhone 13)
    return b;
  }
  if (normalized === 270) {
    // Landscape-right (notch on right on iPhone 13)
    return -b;
  }
  if (normalized === 180) {
    return -g;
  }
  // Portrait (0 deg)
  return g;
}

export function computeGyroSteer({
  beta,
  gamma,
  orientationAngle,
  zeroOffset = 0,
  deadzoneDeg = 2.4,
  maxTiltDeg = 23,
}: GyroComputeParams): number {
  const raw = extractRawTiltDegrees(beta, gamma, orientationAngle);
  const delta = raw - zeroOffset;
  const absDelta = Math.abs(delta);
  if (absDelta <= deadzoneDeg) return 0;

  const span = Math.max(1, maxTiltDeg - deadzoneDeg);
  const linear = Math.min(1, (absDelta - deadzoneDeg) / span);
  // Subtle non-linear curve for fine precision near center and crisp hard carving
  const curved = Math.pow(linear, 1.15);
  return delta < 0 ? -curved : curved;
}

function getScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  let angle = 0;
  const screenAngle = window.screen?.orientation?.angle;
  if (typeof screenAngle === 'number') {
    angle = screenAngle;
  } else {
    const legacyOrientation = (window as unknown as { orientation?: number }).orientation;
    if (typeof legacyOrientation === 'number') {
      angle = legacyOrientation;
    } else {
      angle = window.innerWidth > window.innerHeight ? 90 : 0;
    }
  }
  // When CSS forces a 90deg landscape rotation on portrait touch screens, treat 0deg as 90deg
  if (
    angle === 0 &&
    window.matchMedia?.('(orientation: portrait) and (pointer: coarse)').matches
  ) {
    return 90;
  }
  return angle;
}

/**
 * Zero-overhead mutable bridge shared between touch UI, gyroscope listener, and 60fps R3F loop.
 */
export const liveControls = {
  touchLeft: false,
  touchRight: false,
  touchUp: false,
  touchDown: false,
  touchJumpHeld: false,
  touchJumpQueued: false,
  touchDragSteer: 0,
  gyroSteer: 0,
  gyroRawTilt: 0,
  gyroZeroOffset: 0,
  gyroHasReading: false,

  resetTouch(): void {
    this.touchLeft = false;
    this.touchRight = false;
    this.touchUp = false;
    this.touchDown = false;
    this.touchJumpHeld = false;
    this.touchJumpQueued = false;
    this.touchDragSteer = 0;
  },

  triggerJump(): void {
    this.touchJumpQueued = true;
    this.touchJumpHeld = true;
  },

  releaseJump(): void {
    this.touchJumpHeld = false;
  },

  calibrateGyro(): void {
    if (this.gyroHasReading) {
      this.gyroZeroOffset = this.gyroRawTilt;
      this.gyroSteer = 0;
    }
  },
};

type DeviceOrientationCtor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

class GyroController {
  private listening = false;
  private enabled = false;
  private pendingAutoCalibrate = false;
  private sensitivity = 1.0;

  setSensitivity(value: number): void {
    this.sensitivity = Math.max(0.5, Math.min(2.0, value));
  }

  isSupported(): boolean {
    return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
  }

  requiresExplicitPermission(): boolean {
    if (!this.isSupported()) return false;
    const ctor = window.DeviceOrientationEvent as DeviceOrientationCtor;
    return typeof ctor.requestPermission === 'function';
  }

  isTouchDevice(): boolean {
    if (typeof window === 'undefined') return false;
    return (
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia?.('(pointer: coarse)').matches === true
    );
  }

  private handleOrientation = (event: DeviceOrientationEvent): void => {
    if (event.gamma === null && event.beta === null) return;
    const angle = getScreenOrientationAngle();
    const rawTilt = extractRawTiltDegrees(event.beta, event.gamma, angle);

    liveControls.gyroRawTilt = rawTilt;
    liveControls.gyroHasReading = true;

    if (this.pendingAutoCalibrate) {
      // Only auto-center within a reasonable resting tilt range so wild initial tilts don't break control
      liveControls.gyroZeroOffset = Math.max(-18, Math.min(18, rawTilt));
      this.pendingAutoCalibrate = false;
    }

    if (!this.enabled) {
      liveControls.gyroSteer = 0;
      return;
    }

    const maxTiltDeg = 23 / this.sensitivity;
    const targetSteer = computeGyroSteer({
      beta: event.beta,
      gamma: event.gamma,
      orientationAngle: angle,
      zeroOffset: liveControls.gyroZeroOffset,
      maxTiltDeg,
    });

    // Low-pass smoothing for buttery hand-held carving
    liveControls.gyroSteer += (targetSteer - liveControls.gyroSteer) * 0.34;
    if (Math.abs(liveControls.gyroSteer) < 0.008) {
      liveControls.gyroSteer = 0;
    }
  };

  /**
   * MUST be invoked directly inside a user gesture (click / touchend) on iOS Safari.
   */
  async enableFromUserGesture(): Promise<GyroStatus> {
    if (!this.isSupported()) {
      return 'unsupported';
    }

    const ctor = window.DeviceOrientationEvent as DeviceOrientationCtor;
    if (typeof ctor.requestPermission === 'function') {
      try {
        const result = await ctor.requestPermission();
        if (result !== 'granted') {
          this.enabled = false;
          liveControls.gyroSteer = 0;
          return 'denied';
        }
      } catch {
        this.enabled = false;
        liveControls.gyroSteer = 0;
        return 'denied';
      }
    }

    this.enabled = true;
    this.pendingAutoCalibrate = true;
    if (!this.listening) {
      window.addEventListener('deviceorientation', this.handleOrientation, true);
      this.listening = true;
    }
    return 'active';
  }

  disable(): void {
    this.enabled = false;
    liveControls.gyroSteer = 0;
  }

  recalibrate(): void {
    if (liveControls.gyroHasReading) {
      liveControls.calibrateGyro();
    } else {
      this.pendingAutoCalibrate = true;
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }
}

export const gyroController = new GyroController();
