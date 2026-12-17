import {
  CHUNK_LENGTH,
  CORRIDOR_CLEARANCE,
  OBSTACLE_SPECS,
  PISTE_HALF_WIDTH,
  getZoneForDistance,
} from './constants';
import type {
  BorderTreeEntity,
  CoinEntity,
  ObstacleEntity,
  ObstacleKind,
  PowerUpEntity,
  PowerUpKind,
  RampEntity,
  SlalomGateEntity,
} from './types';

export interface SpawnedChunk {
  obstacles: ObstacleEntity[];
  borderTrees: BorderTreeEntity[];
  gates: SlalomGateEntity[];
  ramps: RampEntity[];
  coins: CoinEntity[];
  powerUps: PowerUpEntity[];
  corridorX: number;
}

export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const POWERUP_POOL: PowerUpKind[] = ['shield', 'magnet', 'slowmo', 'turbo'];

export class ChunkSpawner {
  private nextId = 1;
  private chunkIndex = 0;
  private corridorX = 0;
  private gateColorToggle: 'red' | 'blue' = 'red';
  private chunksSincePowerUp = 0;
  private rng: () => number;

  constructor(seed?: number) {
    this.rng = seed !== undefined ? createSeededRng(seed) : Math.random;
  }

  reset(seed?: number): void {
    this.nextId = 1;
    this.chunkIndex = 0;
    this.corridorX = 0;
    this.gateColorToggle = 'red';
    this.chunksSincePowerUp = 0;
    this.rng = seed !== undefined ? createSeededRng(seed) : Math.random;
  }

  private allocId(): number {
    return this.nextId++;
  }

  private randRange(min: number, max: number): number {
    return min + this.rng() * (max - min);
  }

  private pickObstacleKind(zoneIndex: number, nearEdge: boolean): ObstacleKind {
    if (nearEdge && zoneIndex >= 1 && this.rng() < 0.14) {
      return 'cabin';
    }
    const r = this.rng();
    if (r < 0.34) return 'pine_small';
    if (r < 0.62) return 'pine_tall';
    if (r < 0.77) return 'rock_low';
    if (r < 0.89) return 'log';
    return 'rock_large';
  }

  /**
   * Generates one chunk of length CHUNK_LENGTH centered around [zStart - CHUNK_LENGTH, zStart].
   * Always preserves a safe slalom corridor around `corridorX`.
   */
  spawnChunk(zStart: number, virtualDistance: number): SpawnedChunk {
    const idx = this.chunkIndex++;
    const zone = getZoneForDistance(virtualDistance);

    // Smoothly wind the guaranteed corridor across the slope
    const prevCorridorX = this.corridorX;
    const maxStep = Math.min(6.2, 4.2 + zone.index * 0.65);
    const desiredTarget =
      Math.sin(idx * 0.75) * 9.5 + this.randRange(-2.8, 2.8);
    const delta = Math.max(
      -maxStep,
      Math.min(maxStep, desiredTarget - prevCorridorX)
    );
    this.corridorX = Math.max(
      -PISTE_HALF_WIDTH + 5.2,
      Math.min(PISTE_HALF_WIDTH - 5.2, prevCorridorX + delta)
    );
    const midCorridorX = (prevCorridorX + this.corridorX) * 0.5;

    const obstacles: ObstacleEntity[] = [];
    const borderTrees: BorderTreeEntity[] = [];
    const gates: SlalomGateEntity[] = [];
    const ramps: RampEntity[] = [];
    const coins: CoinEntity[] = [];
    const powerUps: PowerUpEntity[] = [];

    // 1. Decorative forest walls on both sides of the piste
    for (let i = 0; i < 6; i++) {
      const z = zStart - (i / 6) * CHUNK_LENGTH - this.randRange(0, 3.5);
      const leftX = -(PISTE_HALF_WIDTH + 1.8 + this.randRange(0, 18));
      const rightX = PISTE_HALF_WIDTH + 1.8 + this.randRange(0, 18);
      borderTrees.push(
        {
          id: this.allocId(),
          x: leftX,
          z,
          scale: this.randRange(0.9, 1.65),
          variant: (Math.floor(this.rng() * 3) as 0 | 1 | 2),
        },
        {
          id: this.allocId(),
          x: rightX,
          z: z - this.randRange(0, 2.5),
          scale: this.randRange(0.9, 1.65),
          variant: (Math.floor(this.rng() * 3) as 0 | 1 | 2),
        }
      );
    }

    // Leave first chunk gently open so the player starts smoothly
    if (idx === 0) {
      for (let i = 0; i < 4; i++) {
        coins.push({
          id: this.allocId(),
          x: 0,
          y: 0.9,
          z: zStart - 6 - i * 4.2,
          collected: false,
        });
      }
      return {
        obstacles,
        borderTrees,
        gates,
        ramps,
        coins,
        powerUps,
        corridorX: this.corridorX,
      };
    }

    const zMid = zStart - CHUNK_LENGTH * 0.5;

    // 2. Slalom gates every 2 chunks
    const hasGate = idx % 2 === 1;
    if (hasGate) {
      gates.push({
        id: this.allocId(),
        x: this.corridorX,
        z: zMid,
        halfWidth: zone.gateHalfWidth,
        color: this.gateColorToggle,
        status: 'pending',
      });
      this.gateColorToggle = this.gateColorToggle === 'red' ? 'blue' : 'red';

      // Guide coins along the slalom line into the gate
      for (let i = 0; i < 3; i++) {
        const t = i / 2;
        const cx = prevCorridorX + (this.corridorX - prevCorridorX) * t;
        coins.push({
          id: this.allocId(),
          x: cx,
          y: 0.95,
          z: zMid + 7 - i * 3.5,
          collected: false,
        });
      }
    }

    // 3. Jump ramps on non-gate chunks (~42% chance)
    let rampX: number | null = null;
    if (!hasGate && this.rng() < 0.44) {
      rampX = midCorridorX + this.randRange(-1.8, 1.8);
      rampX = Math.max(-PISTE_HALF_WIDTH + 4, Math.min(PISTE_HALF_WIDTH - 4, rampX));
      const rampZ = zMid + 3.5;
      ramps.push({
        id: this.allocId(),
        x: rampX,
        z: rampZ,
        halfWidth: 2.3,
        length: 6.2,
        height: 1.55,
        launched: false,
      });

      // Parabolic coin arc in the air beyond the ramp!
      for (let i = 0; i < 5; i++) {
        const u = i / 4; // 0..1
        const arcZ = rampZ - 4.2 - i * 3.1;
        const arcY = 2.1 + Math.sin(u * Math.PI) * 2.4;
        coins.push({
          id: this.allocId(),
          x: rampX,
          y: arcY,
          z: arcZ,
          collected: false,
        });
      }
    } else if (!hasGate && this.rng() < 0.6) {
      // Curved snow coin ribbon
      const coinSide = this.rng() < 0.5 ? midCorridorX : this.randRange(-10, 10);
      for (let i = 0; i < 4; i++) {
        coins.push({
          id: this.allocId(),
          x: coinSide + Math.sin(i * 0.7) * 1.1,
          y: 0.95,
          z: zStart - 4 - i * 4.5,
          collected: false,
        });
      }
    }

    // 4. Power-ups every 5–7 chunks
    this.chunksSincePowerUp++;
    if (this.chunksSincePowerUp >= 5 && (this.chunksSincePowerUp >= 7 || this.rng() < 0.45)) {
      this.chunksSincePowerUp = 0;
      const kind = POWERUP_POOL[Math.floor(this.rng() * POWERUP_POOL.length)];
      const offset = this.randRange(-3.5, 3.5);
      const px = Math.max(
        -PISTE_HALF_WIDTH + 3,
        Math.min(PISTE_HALF_WIDTH - 3, midCorridorX + offset)
      );
      powerUps.push({
        id: this.allocId(),
        kind,
        x: px,
        y: 1.25,
        z: zMid - 4,
        collected: false,
      });
    }

    // 5. Obstacles with guaranteed corridor clearance
    const baseObstacleCount = Math.round((4.5 + this.rng() * 3.0) * zone.densityMultiplier);
    let attempts = 0;
    const maxAttempts = baseObstacleCount * 5;

    while (obstacles.length < baseObstacleCount && attempts < maxAttempts) {
      attempts++;
      const z = zStart - this.randRange(1.5, CHUNK_LENGTH - 1.5);
      const t = (zStart - z) / CHUNK_LENGTH; // 0..1 across chunk
      const localCorridorX = prevCorridorX + (this.corridorX - prevCorridorX) * t;

      const x = this.randRange(-PISTE_HALF_WIDTH + 1.4, PISTE_HALF_WIDTH - 1.4);
      const nearEdge = Math.abs(x) > PISTE_HALF_WIDTH - 4.2;
      const kind = this.pickObstacleKind(zone.index, nearEdge);
      const spec = OBSTACLE_SPECS[kind];
      const scale = kind === 'cabin' ? 1 : this.randRange(0.86, 1.18);
      const halfWidth = spec.halfWidth * scale;
      const halfDepth = spec.halfDepth * scale;

      // Never block the guaranteed slalom corridor
      const minClear = CORRIDOR_CLEARANCE + halfWidth;
      if (Math.abs(x - localCorridorX) < minClear) {
        continue;
      }

      // Keep clear of slalom gate poles & opening
      if (hasGate && Math.abs(z - zMid) < 6 && Math.abs(x - this.corridorX) < zone.gateHalfWidth + halfWidth + 1.5) {
        continue;
      }

      // Keep clear of jump ramp approach & landing pad
      if (rampX !== null && Math.abs(x - rampX) < 3.6 + halfWidth) {
        continue;
      }

      // Avoid overlapping other obstacles
      let overlaps = false;
      for (const existing of obstacles) {
        const dx = Math.abs(existing.x - x);
        const dz = Math.abs(existing.z - z);
        if (dx < existing.halfWidth + halfWidth + 1.2 && dz < existing.halfDepth + halfDepth + 1.8) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      obstacles.push({
        id: this.allocId(),
        kind,
        x,
        z,
        scale,
        rotationY: kind === 'cabin' ? (x < 0 ? 0.35 : -0.35) : this.randRange(0, Math.PI * 2),
        halfWidth,
        halfDepth,
        height: spec.height * scale,
        jumpable: spec.jumpable,
        smashed: false,
        hopped: false,
      });
    }

    return {
      obstacles,
      borderTrees,
      gates,
      ramps,
      coins,
      powerUps,
      corridorX: this.corridorX,
    };
  }
}
