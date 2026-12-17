import { describe, expect, it } from 'vitest';
import {
  BASE_SPEED,
  OBSTACLE_SPECS,
  PISTE_HALF_WIDTH,
  SLOWMO_TIME_SCALE,
} from '../constants';
import { SkiSimulation } from '../simulation';
import type { GameEvent, InputState } from '../types';

const IDLE_INPUT: InputState = {
  left: false,
  right: false,
  up: false,
  down: false,
  jumpHeld: false,
  jumpPressed: false,
};

function stepMultiple(
  sim: SkiSimulation,
  frames: number,
  dt: number,
  input: InputState = IDLE_INPUT,
  autoSpawn = false
): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < frames; i++) {
    const frameInput = i === 0 ? input : { ...input, jumpPressed: false };
    all.push(...sim.step(dt, frameInput, autoSpawn));
  }
  return all;
}

describe('SkiSimulation', () => {
  it('carves laterally and clamps inside piste boundaries', () => {
    const sim = new SkiSimulation(42);
    sim.reset(42, false);

    stepMultiple(sim, 40, 0.02, { ...IDLE_INPUT, right: true });
    expect(sim.skier.x).toBeGreaterThan(4);
    expect(sim.skier.carveAngle).toBeGreaterThan(0.2);

    // Push past the right boundary
    stepMultiple(sim, 120, 0.02, { ...IDLE_INPUT, right: true });
    expect(sim.skier.x).toBeLessThanOrEqual(PISTE_HALF_WIDTH);
  });

  it('crashes when hitting a tall pine tree without protection', () => {
    const sim = new SkiSimulation(42);
    sim.reset(42, false);
    sim.obstacles.push({
      id: 99,
      kind: 'pine_tall',
      x: 0,
      z: -3,
      scale: 1,
      rotationY: 0,
      ...OBSTACLE_SPECS.pine_tall,
      smashed: false,
      hopped: false,
    });

    const events = stepMultiple(sim, 20, 0.02, IDLE_INPUT);
    expect(sim.crashed).toBe(true);
    expect(events.some((e) => e.type === 'crash')).toBe(true);
  });

  it('jumps cleanly over a low log and awards obstacle hop bonus', () => {
    const sim = new SkiSimulation(42);
    sim.reset(42, false);
    sim.obstacles.push({
      id: 100,
      kind: 'log',
      x: 0,
      z: -5.5,
      scale: 1,
      rotationY: 0,
      ...OBSTACLE_SPECS.log,
      smashed: false,
      hopped: false,
    });

    const events = stepMultiple(sim, 30, 0.02, {
      ...IDLE_INPUT,
      jumpHeld: true,
      jumpPressed: true,
    });

    expect(sim.crashed).toBe(false);
    expect(events.some((e) => e.type === 'obstacle_hop')).toBe(true);
  });

  it('launches from a jump ramp and completes a 360 spin trick with landing boost', () => {
    const sim = new SkiSimulation(42);
    sim.reset(42, false);
    sim.ramps.push({
      id: 200,
      x: 0,
      z: -6,
      halfWidth: 2.3,
      length: 6,
      height: 1.55,
      launched: false,
    });

    const events: GameEvent[] = [];
    let trickTriggered = false;

    for (let i = 0; i < 120; i++) {
      const shouldStartTrick =
        !trickTriggered && sim.skier.isAirborne && sim.skier.y > 1.8;
      if (shouldStartTrick) trickTriggered = true;

      events.push(
        ...sim.step(
          0.02,
          { ...IDLE_INPUT, jumpPressed: shouldStartTrick },
          false
        )
      );
    }

    expect(events.some((e) => e.type === 'jump' && e.fromRamp)).toBe(true);
    expect(events.some((e) => e.type === 'trick_complete')).toBe(true);
    expect(
      events.some((e) => e.type === 'landing_clean' && e.boosted)
    ).toBe(true);
    expect(sim.tricksLanded).toBeGreaterThanOrEqual(1);
    expect(sim.skier.landingBoostTimer).toBeGreaterThan(0);
  });

  it('increments combo on slalom gate pass and resets combo on missed gate', () => {
    const sim = new SkiSimulation(42);
    sim.reset(42, false);
    sim.gates.push(
      {
        id: 300,
        x: 0,
        z: -4,
        halfWidth: 3.2,
        color: 'red',
        status: 'pending',
      },
      {
        id: 301,
        x: 11,
        z: -10,
        halfWidth: 3.0,
        color: 'blue',
        status: 'pending',
      }
    );

    const firstEvents = stepMultiple(sim, 15, 0.02, IDLE_INPUT);
    expect(firstEvents.some((e) => e.type === 'gate_pass')).toBe(true);
    expect(sim.combo).toBe(2);
    expect(sim.gatesPassed).toBe(1);

    const secondEvents = stepMultiple(sim, 25, 0.02, IDLE_INPUT);
    expect(secondEvents.some((e) => e.type === 'gate_miss')).toBe(true);
    expect(sim.combo).toBe(1);
  });

  it('applies all 4 power-ups correctly (shield, turbo, magnet, slowmo)', () => {
    const sim = new SkiSimulation(42);
    sim.reset(42, false);

    // 1. Shield absorbs crash and clears obstacle
    sim.skier.hasShield = true;
    sim.obstacles.push({
      id: 400,
      kind: 'rock_large',
      x: 0,
      z: -2.5,
      scale: 1,
      rotationY: 0,
      ...OBSTACLE_SPECS.rock_large,
      smashed: false,
      hopped: false,
    });
    const shieldEvents = stepMultiple(sim, 15, 0.02, IDLE_INPUT);
    expect(sim.crashed).toBe(false);
    expect(sim.skier.hasShield).toBe(false);
    expect(shieldEvents.some((e) => e.type === 'shield_break')).toBe(true);

    // 2. Turbo smashes obstacle without crashing
    sim.skier.invulnerableTimer = 0;
    sim.activePowerUps.turbo = 4;
    sim.obstacles.push({
      id: 401,
      kind: 'pine_tall',
      x: 0,
      z: -3.5,
      scale: 1,
      rotationY: 0,
      ...OBSTACLE_SPECS.pine_tall,
      smashed: false,
      hopped: false,
    });
    const turboEvents = stepMultiple(sim, 15, 0.02, IDLE_INPUT);
    expect(sim.crashed).toBe(false);
    expect(turboEvents.some((e) => e.type === 'turbo_smash')).toBe(true);

    // 3. Magnet pulls nearby off-axis coin
    sim.activePowerUps.turbo = 0;
    sim.activePowerUps.magnet = 5;
    sim.coins.push({
      id: 402,
      x: 6.5,
      y: 1.0,
      z: -3.0,
      collected: false,
    });
    const magnetEvents = stepMultiple(sim, 30, 0.02, IDLE_INPUT);
    expect(magnetEvents.some((e) => e.type === 'coin')).toBe(true);
    expect(sim.coinsCollected).toBe(1);

    // 4. Slow-mo scales world forward progression
    sim.reset(42, false);
    sim.activePowerUps.slowmo = 4;
    sim.step(0.05, IDLE_INPUT, false);
    expect(sim.distance).toBeCloseTo(BASE_SPEED * SLOWMO_TIME_SCALE * 0.05, 1);
  });
});
