import { describe, expect, it } from 'vitest';
import { computeGyroSteer, extractRawTiltDegrees } from '../../input/controls';
import { SkiSimulation } from '../simulation';
import type { InputState } from '../types';

const BASE_INPUT: InputState = {
  left: false,
  right: false,
  up: false,
  down: false,
  jumpHeld: false,
  jumpPressed: false,
  steerAxis: 0,
};

describe('Gyroscope orientation mapping & analog carving', () => {
  it('maps portrait (0°) gamma and landscape (90° / 270°) beta accurately', () => {
    expect(extractRawTiltDegrees(40, 15, 0)).toBe(15);
    expect(extractRawTiltDegrees(40, -12, 180)).toBe(12);
    expect(extractRawTiltDegrees(18, -45, 90)).toBe(18);
    expect(extractRawTiltDegrees(18, -45, -90)).toBe(-18);
    expect(extractRawTiltDegrees(18, -45, 270)).toBe(-18);
  });

  it('respects deadzone, calibration offset, and clamping in [-1, 1]', () => {
    // Within deadzone -> 0
    expect(
      computeGyroSteer({ beta: 45, gamma: 1.8, orientationAngle: 0 })
    ).toBe(0);

    // Calibrated around +8 deg resting tilt -> neutral
    expect(
      computeGyroSteer({
        beta: 45,
        gamma: 9.2,
        orientationAngle: 0,
        zeroOffset: 8,
      })
    ).toBe(0);

    // Tilted right beyond max -> clamped to +1
    expect(
      computeGyroSteer({ beta: 45, gamma: 40, orientationAngle: 0 })
    ).toBe(1);

    // Tilted left in landscape-left (90 deg) -> negative steer
    const leftLandscape = computeGyroSteer({
      beta: -14,
      gamma: -40,
      orientationAngle: 90,
    });
    expect(leftLandscape).toBeLessThan(-0.4);
    expect(leftLandscape).toBeGreaterThan(-1);
  });

  it('drives smooth proportional carving in SkiSimulation via steerAxis', () => {
    const gentleSim = new SkiSimulation(7);
    gentleSim.reset(7, false);
    const hardSim = new SkiSimulation(7);
    hardSim.reset(7, false);

    for (let i = 0; i < 30; i++) {
      gentleSim.step(0.02, { ...BASE_INPUT, steerAxis: 0.35 }, false);
      hardSim.step(0.02, { ...BASE_INPUT, steerAxis: 1.0 }, false);
    }

    expect(gentleSim.skier.x).toBeGreaterThan(0.5);
    expect(hardSim.skier.x).toBeGreaterThan(gentleSim.skier.x * 1.6);
  });
});
