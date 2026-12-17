import { describe, expect, it } from 'vitest';
import { GATE_STREAK_INTERVAL, ZONES, getZoneForDistance } from '../constants';
import { getDailyKey, getDailySeed, pickDailyMissions } from '../meta';
import { SkiSimulation } from '../simulation';
import type { GameEvent, InputState } from '../types';

const IDLE: InputState = {
  left: false,
  right: false,
  up: false,
  down: false,
  jumpHeld: false,
  jumpPressed: false,
};

describe('jump buffer', () => {
  it('hops when jump was pressed slightly before landing', () => {
    const sim = new SkiSimulation(1);
    sim.reset(1, false);
    // Airborne but too low for a trick: press is buffered, not lost
    sim.skier.isAirborne = true;
    sim.skier.y = 0.3;
    sim.skier.vy = -6;
    const events: GameEvent[] = [];
    events.push(...sim.step(0.016, { ...IDLE, jumpPressed: true }, false));
    for (let i = 0; i < 6; i++) events.push(...sim.step(0.016, IDLE, false));
    expect(events.filter((e) => e.type === 'jump').length).toBe(1);
    expect(sim.skier.isAirborne).toBe(true);
  });

  it('expires the buffered press after the window', () => {
    const sim = new SkiSimulation(1);
    sim.reset(1, false);
    sim.step(0.016, { ...IDLE, jumpPressed: true }, false); // hops at once
    expect(sim.skier.jumpBufferTimer).toBe(0);
  });
});

describe('gate streak', () => {
  it('awards a bonus every N consecutive gates and resets on miss', () => {
    const sim = new SkiSimulation(1);
    sim.reset(1, false);
    const events: GameEvent[] = [];
    for (let i = 0; i < GATE_STREAK_INTERVAL; i++) {
      sim.gates.push({ id: 900 + i, x: 0, z: -0.01, halfWidth: 3, color: 'red', status: 'pending' });
      events.push(...sim.step(0.016, IDLE, false));
    }
    expect(events.some((e) => e.type === 'gate_streak')).toBe(true);
    expect(sim.bestGateStreak).toBe(GATE_STREAK_INTERVAL);

    sim.gates.push({ id: 999, x: 15, z: -0.01, halfWidth: 1, color: 'blue', status: 'pending' });
    sim.step(0.016, IDLE, false);
    expect(sim.gateStreak).toBe(0);
    expect(sim.bestGateStreak).toBe(GATE_STREAK_INTERVAL);
  });
});

describe('zones & daily content', () => {
  it('has a final zone beyond the black diamond', () => {
    expect(ZONES.length).toBe(5);
    expect(getZoneForDistance(3000).name).toBe('Cima Helada');
  });

  it('picks the same 3 distinct missions for the same day', () => {
    const a = pickDailyMissions(20260101);
    const b = pickDailyMissions(20260101);
    expect(a.map((m) => m.id)).toEqual(b.map((m) => m.id));
    expect(new Set(a.map((m) => m.id)).size).toBe(3);
  });

  it('formats the daily key as YYYYMMDD', () => {
    const d = new Date(2026, 0, 5);
    expect(getDailyKey(d)).toBe('20260105');
    expect(getDailySeed(d)).toBe(20260105);
  });
});

describe('world arrays', () => {
  it('despawns passed entities in place', () => {
    const sim = new SkiSimulation(7);
    sim.reset(7, true);
    const ref = sim.obstacles;
    for (let i = 0; i < 200; i++) sim.step(0.016, IDLE, true);
    expect(sim.obstacles).toBe(ref);
    expect(sim.obstacles.every((o) => o.z < 24)).toBe(true);
  });
});
