import { describe, expect, it } from 'vitest';
import {
  CHUNK_LENGTH,
  CORRIDOR_CLEARANCE,
  PISTE_HALF_WIDTH,
  getZoneForDistance,
} from '../constants';
import { ChunkSpawner } from '../spawner';

describe('ChunkSpawner', () => {
  it('keeps the guaranteed slalom corridor clear of obstacles across many chunks', () => {
    const spawner = new ChunkSpawner(12345);
    let prevCorridorX = 0;

    for (let i = 0; i < 60; i++) {
      const zStart = -i * CHUNK_LENGTH;
      const virtualDistance = i * CHUNK_LENGTH;
      const chunk = spawner.spawnChunk(zStart, virtualDistance);

      for (const obs of chunk.obstacles) {
        const t = (zStart - obs.z) / CHUNK_LENGTH;
        const localCorridorX =
          prevCorridorX + (chunk.corridorX - prevCorridorX) * t;
        const clearance = Math.abs(obs.x - localCorridorX);
        expect(clearance).toBeGreaterThanOrEqual(
          CORRIDOR_CLEARANCE + obs.halfWidth - 0.01
        );
        expect(Math.abs(obs.x)).toBeLessThanOrEqual(PISTE_HALF_WIDTH);
      }

      prevCorridorX = chunk.corridorX;
    }
  });

  it('spawns slalom gates, ramps, coins, and power-ups over a full descent', () => {
    const spawner = new ChunkSpawner(9876);
    let gates = 0;
    let ramps = 0;
    let coins = 0;
    let powerUps = 0;

    for (let i = 0; i < 40; i++) {
      const chunk = spawner.spawnChunk(-i * CHUNK_LENGTH, i * CHUNK_LENGTH);
      gates += chunk.gates.length;
      ramps += chunk.ramps.length;
      coins += chunk.coins.length;
      powerUps += chunk.powerUps.length;
    }

    expect(gates).toBeGreaterThanOrEqual(15);
    expect(ramps).toBeGreaterThanOrEqual(3);
    expect(coins).toBeGreaterThanOrEqual(50);
    expect(powerUps).toBeGreaterThanOrEqual(4);
  });

  it('progresses cleanly across alpine difficulty zones', () => {
    expect(getZoneForDistance(0).name).toBe('Pista Soleada');
    expect(getZoneForDistance(400).name).toBe('Slalom de Pinos');
    expect(getZoneForDistance(950).name).toBe('Desfiladero Alpino');
    expect(getZoneForDistance(2000).name).toBe('Diamante Negro');
  });
});
