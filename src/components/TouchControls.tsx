import { useEffect, useRef, useState } from 'react';
import { gyroController, liveControls } from '../input/controls';
import { touchInput } from '../input/inputBus';
import { useGameStore } from '../store/useGameStore';

type Key = 'left' | 'right' | 'up' | 'down' | 'jump';

function useIsTouchDevice(): boolean {
  const [isTouch, setIsTouch] = useState(false);
  useEffect(() => {
    const check = () =>
      setIsTouch(
        window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window
      );
    check();
    // A touch on a hybrid laptop should also reveal the controls
    const onTouch = () => setIsTouch(true);
    window.addEventListener('touchstart', onTouch, { once: true, passive: true });
    return () => window.removeEventListener('touchstart', onTouch);
  }, []);
  return isTouch;
}

function press(key: Key) {
  if (key === 'jump') {
    touchInput.jumpHeld = true;
    touchInput.jumpPressed = true;
  } else {
    touchInput[key] = true;
  }
}

function release(key: Key) {
  if (key === 'jump') touchInput.jumpHeld = false;
  else touchInput[key] = false;
}

function PadButton({ k, label, className }: { k: Key; label: string; className?: string }) {
  return (
    <button
      type="button"
      className={`touch-btn ${className ?? ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        e.preventDefault();
        press(k);
      }}
      onPointerUp={() => release(k)}
      onPointerCancel={() => release(k)}
      onLostPointerCapture={() => release(k)}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={label}
    >
      {label}
    </button>
  );
}

/** Live low-overhead indicator showing current phone tilt angle when gyroscope is active. */
function GyroTiltBar() {
  const dotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      if (dotRef.current) {
        const pct = 50 + Math.max(-1, Math.min(1, liveControls.gyroSteer)) * 42;
        dotRef.current.style.left = `${pct}%`;
      }
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="gyro-meter" aria-hidden="true">
      <div className="gyro-meter-center" />
      <div ref={dotRef} className="gyro-meter-dot" />
    </div>
  );
}

export function TouchControls() {
  const phase = useGameStore((s) => s.phase);
  const gyroEnabled = useGameStore((s) => s.gyroEnabled);
  const gyroStatus = useGameStore((s) => s.gyroStatus);
  const setGyroEnabled = useGameStore((s) => s.setGyroEnabled);
  const setGyroStatus = useGameStore((s) => s.setGyroStatus);
  const pushToast = useGameStore((s) => s.pushToast);
  const isTouch = useIsTouchDevice();

  if (!isTouch || phase !== 'playing') return null;

  const gyroActive = gyroEnabled && gyroStatus === 'active';
  const gyroSupported = gyroController.isSupported();

  const handleToggleGyro = async () => {
    if (gyroActive) {
      setGyroEnabled(false);
      pushToast('MODO BOTONES', 'cyan');
      return;
    }
    const status = await gyroController.enableFromUserGesture();
    setGyroStatus(status);
    if (status === 'active') {
      setGyroEnabled(true);
      pushToast('GIROSCOPIO ACTIVO', 'green');
    } else {
      setGyroEnabled(false);
      pushToast('SIN PERMISO DE GIROSCOPIO', 'red');
    }
  };

  const handleRecalibrate = () => {
    gyroController.recalibrate();
    pushToast('GIROSCOPIO CENTRADO', 'cyan');
  };

  return (
    <div className="touch-layer">
      <div className="touch-cluster touch-left-col">
        {gyroActive ? (
          <div className="gyro-hud-widget">
            <GyroTiltBar />
            <div className="gyro-widget-actions">
              <button
                type="button"
                className="touch-pill-btn"
                onClick={handleRecalibrate}
              >
                🎯 Centrar
              </button>
              <button
                type="button"
                className="touch-pill-btn"
                onClick={() => void handleToggleGyro()}
              >
                ◀▶ Botones
              </button>
            </div>
          </div>
        ) : (
          <div className="touch-steer-wrap">
            {gyroSupported && gyroStatus !== 'denied' && (
              <button
                type="button"
                className="touch-pill-btn"
                onClick={() => void handleToggleGyro()}
              >
                📱 Activar Giro
              </button>
            )}
            <div className="touch-cluster">
              <PadButton k="left" label="◀" />
              <PadButton k="right" label="▶" />
            </div>
          </div>
        )}
      </div>

      <div className="touch-cluster touch-right-col">
        <div className="touch-speed-stack">
          <PadButton k="up" label="▲" className="touch-small" />
          <PadButton k="down" label="▼" className="touch-small" />
        </div>
        <PadButton k="jump" label="SALTO" className="touch-jump" />
      </div>
    </div>
  );
}
