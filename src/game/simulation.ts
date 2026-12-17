import {
  AIR_LATERAL_CONTROL,
  BASE_SPEED,
  BRAKE_SPEED_PENALTY,
  CHUNK_LENGTH,
  COIN_BASE_POINTS,
  DESPAWN_BEHIND_Z,
  GATE_BASE_POINTS,
  GATE_STREAK_INTERVAL,
  GATE_STREAK_POINTS,
  GRAVITY,
  JUMP_BUFFER_TIME,
  TRICK_CHAIN_BONUS,
  HOP_BASE_POINTS,
  HOP_VELOCITY,
  LANDING_BOOST_BONUS,
  LANDING_BOOST_DURATION,
  LATERAL_ACCEL,
  LATERAL_DAMPING,
  LATERAL_MAX_SPEED,
  MAGNET_PULL_RADIUS,
  MAGNET_PULL_SPEED,
  MAX_BASE_SPEED,
  MAX_COMBO,
  MIN_TRICK_ALTITUDE,
  PISTE_HALF_WIDTH,
  POWERUP_DURATIONS,
  RAMP_LAUNCH_BASE,
  RAMP_LAUNCH_SPEED_FACTOR,
  SCORE_PER_METER,
  SHIELD_CLEAR_RADIUS,
  SHIELD_INVULN_DURATION,
  SKIER_HALF_DEPTH,
  SKIER_HALF_WIDTH,
  SLOWMO_TIME_SCALE,
  SPAWN_AHEAD_Z,
  SPEED_GROWTH_PER_METER,
  STUMBLE_DURATION,
  TRICK_BASE_POINTS,
  TRICK_DURATION,
  TUCK_SPEED_BONUS,
  TURBO_SMASH_POINTS,
  TURBO_SPEED_MULTIPLIER,
  getZoneForDistance,
  speedToKmh,
} from './constants';
import { ChunkSpawner } from './spawner';
import type {
  ActivePowerUps,
  BorderTreeEntity,
  CoinEntity,
  GameEvent,
  HudSnapshot,
  InputState,
  ObstacleEntity,
  PowerUpEntity,
  RampEntity,
  SkierState,
  SlalomGateEntity,
} from './types';

function compactInPlace<T>(arr: T[], keep: (item: T) => boolean): void {
  let w = 0;
  for (let r = 0; r < arr.length; r++) {
    const item = arr[r];
    if (keep(item)) {
      if (w !== r) arr[w] = item;
      w++;
    }
  }
  arr.length = w;
}

export class SkiSimulation {
  skier: SkierState;
  obstacles: ObstacleEntity[] = [];
  borderTrees: BorderTreeEntity[] = [];
  gates: SlalomGateEntity[] = [];
  ramps: RampEntity[] = [];
  coins: CoinEntity[] = [];
  powerUps: PowerUpEntity[] = [];
  activePowerUps: ActivePowerUps = { magnet: 0, slowmo: 0, turbo: 0 };

  score = 0;
  distance = 0;
  combo = 1;
  maxCombo = 1;
  gatesPassed = 0;
  coinsCollected = 0;
  tricksLanded = 0;
  topSpeedKmh = 0;
  gateStreak = 0;
  bestGateStreak = 0;
  hopsCleared = 0;
  currentZoneIndex = 0;
  crashed = false;
  cameraShake = 0;
  elapsedTime = 0;

  private spawner: ChunkSpawner;
  private furthestSpawnZ = 0;
  private spawnedDistance = 0;
  private seed?: number;

  constructor(seed?: number) {
    this.seed = seed;
    this.spawner = new ChunkSpawner(seed);
    this.skier = this.createInitialSkier();
    this.reset(seed);
  }

  private createInitialSkier(): SkierState {
    return {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      forwardSpeed: BASE_SPEED,
      carveAngle: 0,
      tuckFactor: 0,
      brakeFactor: 0,
      isAirborne: false,
      trickType: null,
      trickProgress: 0,
      tricksThisJump: 0,
      hasShield: false,
      invulnerableTimer: 0,
      landingBoostTimer: 0,
      stumbleTimer: 0,
      jumpBufferTimer: 0,
    };
  }

  reset(seed?: number, prefillWorld = true): void {
    const activeSeed = seed ?? this.seed;
    this.spawner.reset(activeSeed);
    this.skier = this.createInitialSkier();
    this.obstacles = [];
    this.borderTrees = [];
    this.gates = [];
    this.ramps = [];
    this.coins = [];
    this.powerUps = [];
    this.activePowerUps = { magnet: 0, slowmo: 0, turbo: 0 };

    this.score = 0;
    this.distance = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.gatesPassed = 0;
    this.coinsCollected = 0;
    this.tricksLanded = 0;
    this.topSpeedKmh = speedToKmh(BASE_SPEED);
    this.gateStreak = 0;
    this.bestGateStreak = 0;
    this.hopsCleared = 0;
    this.currentZoneIndex = 0;
    this.crashed = false;
    this.cameraShake = 0;
    this.elapsedTime = 0;

    this.furthestSpawnZ = -18;
    this.spawnedDistance = 0;

    if (prefillWorld) {
      this.ensureChunksAhead();
    }
  }

  private ensureChunksAhead(): void {
    while (this.furthestSpawnZ > SPAWN_AHEAD_Z) {
      const chunk = this.spawner.spawnChunk(
        this.furthestSpawnZ,
        this.spawnedDistance
      );
      this.obstacles.push(...chunk.obstacles);
      this.borderTrees.push(...chunk.borderTrees);
      this.gates.push(...chunk.gates);
      this.ramps.push(...chunk.ramps);
      this.coins.push(...chunk.coins);
      this.powerUps.push(...chunk.powerUps);
      this.furthestSpawnZ -= CHUNK_LENGTH;
      this.spawnedDistance += CHUNK_LENGTH;
    }
  }

  getHudSnapshot(): HudSnapshot {
    return {
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      speedKmh: speedToKmh(this.skier.forwardSpeed),
      combo: this.combo,
      maxCombo: this.maxCombo,
      gatesPassed: this.gatesPassed,
      coins: this.coinsCollected,
      tricksLanded: this.tricksLanded,
      topSpeedKmh: this.topSpeedKmh,
      bestGateStreak: this.bestGateStreak,
      hopsCleared: this.hopsCleared,
      zoneName: getZoneForDistance(this.distance).name,
      hasShield: this.skier.hasShield,
      activePowerUps: { ...this.activePowerUps },
    };
  }

  step(rawDt: number, input: InputState, autoSpawn = true): GameEvent[] {
    const events: GameEvent[] = [];
    if (this.crashed) return events;

    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    if (dt === 0) return events;

    this.elapsedTime += dt;
    this.cameraShake = Math.max(0, this.cameraShake - dt * 3.2);

    // 1. Update timers
    if (this.activePowerUps.magnet > 0) {
      this.activePowerUps.magnet = Math.max(0, this.activePowerUps.magnet - dt);
    }
    if (this.activePowerUps.slowmo > 0) {
      this.activePowerUps.slowmo = Math.max(0, this.activePowerUps.slowmo - dt);
    }
    if (this.activePowerUps.turbo > 0) {
      this.activePowerUps.turbo = Math.max(0, this.activePowerUps.turbo - dt);
    }
    if (this.skier.invulnerableTimer > 0) {
      this.skier.invulnerableTimer = Math.max(0, this.skier.invulnerableTimer - dt);
    }
    if (this.skier.landingBoostTimer > 0) {
      this.skier.landingBoostTimer = Math.max(0, this.skier.landingBoostTimer - dt);
    }
    if (this.skier.stumbleTimer > 0) {
      this.skier.stumbleTimer = Math.max(0, this.skier.stumbleTimer - dt);
    }
    if (this.skier.jumpBufferTimer > 0) {
      this.skier.jumpBufferTimer = Math.max(0, this.skier.jumpBufferTimer - dt);
    }

    const worldTimeScale = this.activePowerUps.slowmo > 0 ? SLOWMO_TIME_SCALE : 1;
    const worldDt = dt * worldTimeScale;

    // 2. Compute forward speed
    const targetTuck = input.up && !input.down ? 1 : 0;
    const targetBrake = input.down && !input.up && !this.skier.isAirborne ? 1 : 0;
    this.skier.tuckFactor += (targetTuck - this.skier.tuckFactor) * Math.min(1, dt * 8);
    this.skier.brakeFactor += (targetBrake - this.skier.brakeFactor) * Math.min(1, dt * 10);

    const progressionSpeed = Math.min(
      MAX_BASE_SPEED,
      BASE_SPEED + this.distance * SPEED_GROWTH_PER_METER
    );
    let targetSpeed =
      progressionSpeed +
      this.skier.tuckFactor * TUCK_SPEED_BONUS -
      this.skier.brakeFactor * BRAKE_SPEED_PENALTY;

    // Slight speed bleed on hard carving
    targetSpeed -= Math.abs(this.skier.carveAngle) * 1.8;

    if (this.skier.landingBoostTimer > 0) {
      targetSpeed += LANDING_BOOST_BONUS;
    }
    if (this.skier.stumbleTimer > 0) {
      targetSpeed *= 0.72;
    }
    if (this.activePowerUps.turbo > 0) {
      targetSpeed *= TURBO_SPEED_MULTIPLIER;
    }

    this.skier.forwardSpeed +=
      (targetSpeed - this.skier.forwardSpeed) * Math.min(1, dt * 4.5);

    const effectiveSpeed = this.skier.forwardSpeed * worldTimeScale;
    const dz = effectiveSpeed * dt;
    this.distance += dz;

    const currentKmh = speedToKmh(this.skier.forwardSpeed);
    if (currentKmh > this.topSpeedKmh) {
      this.topSpeedKmh = currentKmh;
    }

    // Passive score per meter scaled by combo + tuck bonus
    const tuckScoreMult = 1 + this.skier.tuckFactor * 0.35;
    this.score += dz * SCORE_PER_METER * this.combo * tuckScoreMult;

    // Check zone progression
    const zone = getZoneForDistance(this.distance);
    if (zone.index > this.currentZoneIndex) {
      this.currentZoneIndex = zone.index;
      events.push({ type: 'zone_change', zoneName: zone.name });
    }

    // 3. Lateral carving physics (supports keyboard digital + gyroscope continuous axis)
    const digitalDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const analogDir =
      input.steerAxis !== undefined && Math.abs(input.steerAxis) > 0.01
        ? Math.max(-1, Math.min(1, input.steerAxis))
        : 0;
    const steerDir = digitalDir !== 0 ? digitalDir : analogDir;
    const controlScale = this.skier.isAirborne ? AIR_LATERAL_CONTROL : 1;

    if (steerDir !== 0) {
      this.skier.vx += steerDir * LATERAL_ACCEL * controlScale * dt;
      // Gently pull toward proportional target speed when using subtle analog tilt
      if (digitalDir === 0 && !this.skier.isAirborne) {
        const desiredVx = steerDir * LATERAL_MAX_SPEED;
        this.skier.vx += (desiredVx - this.skier.vx) * Math.min(1, dt * 6.5);
      }
    } else if (!this.skier.isAirborne) {
      const damping = Math.exp(-LATERAL_DAMPING * dt);
      this.skier.vx *= damping;
      if (Math.abs(this.skier.vx) < 0.05) this.skier.vx = 0;
    }

    const maxLat = LATERAL_MAX_SPEED * (1 + this.skier.brakeFactor * 0.14);
    this.skier.vx = Math.max(-maxLat, Math.min(maxLat, this.skier.vx));
    this.skier.x += this.skier.vx * dt;

    // Elastic piste bounds
    if (this.skier.x < -PISTE_HALF_WIDTH) {
      this.skier.x = -PISTE_HALF_WIDTH;
      this.skier.vx = Math.max(0, this.skier.vx * -0.25);
    } else if (this.skier.x > PISTE_HALF_WIDTH) {
      this.skier.x = PISTE_HALF_WIDTH;
      this.skier.vx = Math.min(0, this.skier.vx * -0.25);
    }

    const targetCarve = Math.max(-1, Math.min(1, this.skier.vx / (LATERAL_MAX_SPEED * 0.72)));
    this.skier.carveAngle += (targetCarve - this.skier.carveAngle) * Math.min(1, dt * 11);

    // 4. Advance world entities toward +Z (behind skier)
    this.furthestSpawnZ += dz;
    for (const obs of this.obstacles) obs.z += dz;
    for (const tree of this.borderTrees) tree.z += dz;
    for (const gate of this.gates) gate.z += dz;
    for (const ramp of this.ramps) ramp.z += dz;
    for (const coin of this.coins) coin.z += dz;
    for (const p of this.powerUps) p.z += dz;

    // 5. Ramp contact & launch
    let groundHeight = 0;
    for (const ramp of this.ramps) {
      const halfLen = ramp.length * 0.5;
      const inX = Math.abs(this.skier.x - ramp.x) <= ramp.halfWidth + 0.25;
      const inZ = this.zInRange(ramp.z - halfLen, ramp.z + halfLen);
      if (inX && inZ) {
        // Entities travel toward +Z, so the skier (at z = 0) meets the ramp's
        // far edge (ramp.z + halfLen) first and leaves from its lip (ramp.z - halfLen).
        const progress = Math.max(
          0,
          Math.min(1, (ramp.z + halfLen - 0) / ramp.length)
        );
        const surfaceY = progress * ramp.height;
        if (this.skier.y <= surfaceY + 0.55 && this.skier.vy <= 3.5) {
          groundHeight = Math.max(groundHeight, surfaceY);
          this.skier.y = surfaceY;
          this.skier.vy = 0;
          this.skier.isAirborne = false;
        }
        if (progress >= 0.84 && !ramp.launched && this.skier.y <= ramp.height + 0.6) {
          ramp.launched = true;
          this.skier.y = Math.max(this.skier.y, ramp.height);
          this.skier.vy =
            RAMP_LAUNCH_BASE + this.skier.forwardSpeed * RAMP_LAUNCH_SPEED_FACTOR;
          this.skier.isAirborne = true;
          this.skier.tricksThisJump = 0;
          this.skier.trickType = null;
          this.skier.trickProgress = 0;
          events.push({ type: 'jump', fromRamp: true });
        }
      }
    }

    // 6. Jump & air trick input
    if (input.jumpPressed) {
      this.skier.jumpBufferTimer = JUMP_BUFFER_TIME;
    }
    if (this.skier.jumpBufferTimer > 0) {
      if (!this.skier.isAirborne && this.skier.y <= groundHeight + 0.08) {
        this.skier.jumpBufferTimer = 0;
        this.skier.vy = HOP_VELOCITY;
        this.skier.isAirborne = true;
        this.skier.tricksThisJump = 0;
        this.skier.trickType = null;
        this.skier.trickProgress = 0;
        events.push({ type: 'jump', fromRamp: false });
      } else if (
        this.skier.isAirborne &&
        this.skier.y >= MIN_TRICK_ALTITUDE &&
        this.skier.trickType === null
      ) {
        this.skier.jumpBufferTimer = 0;
        const trick = input.up || input.down ? 'backflip' : 'spin360';
        this.skier.trickType = trick;
        this.skier.trickProgress = 0;
        events.push({ type: 'trick_start', trick });
      }
    }

    // 7. Vertical physics & trick progress
    if (this.skier.isAirborne || this.skier.y > groundHeight) {
      this.skier.vy -= GRAVITY * worldDt;
      this.skier.y += this.skier.vy * worldDt;

      if (this.skier.trickType !== null) {
        this.skier.trickProgress += dt / TRICK_DURATION;
        if (this.skier.trickProgress >= 1) {
          const completed = this.skier.trickType;
          const chain = 1 + this.skier.tricksThisJump * TRICK_CHAIN_BONUS;
          this.skier.trickType = null;
          this.skier.trickProgress = 0;
          this.skier.tricksThisJump += 1;
          this.tricksLanded += 1;
          const pts = Math.round(TRICK_BASE_POINTS * this.combo * chain);
          this.score += pts;
          events.push({ type: 'trick_complete', trick: completed, points: pts });
        }
      }

      // Touchdown check
      if (this.skier.y <= groundHeight) {
        this.skier.y = groundHeight;
        this.skier.vy = 0;
        this.skier.isAirborne = false;

        if (
          this.skier.trickType !== null &&
          this.skier.trickProgress > 0.18 &&
          this.skier.trickProgress < 0.85
        ) {
          // Unfinished trick -> stumble!
          this.skier.trickType = null;
          this.skier.trickProgress = 0;
          this.skier.tricksThisJump = 0;
          this.skier.stumbleTimer = STUMBLE_DURATION;
          this.combo = 1;
          this.cameraShake = 0.55;
          events.push({ type: 'trick_fail' });
        } else {
          this.skier.trickType = null;
          this.skier.trickProgress = 0;
          const boosted = this.skier.tricksThisJump > 0;
          if (boosted) {
            this.skier.landingBoostTimer = LANDING_BOOST_DURATION;
          }
          this.skier.tricksThisJump = 0;
          this.cameraShake = Math.max(this.cameraShake, boosted ? 0.25 : 0.14);
          events.push({ type: 'landing_clean', boosted });
        }
      }
    }

    // 8. Slalom gate evaluation
    for (const gate of this.gates) {
      if (gate.status !== 'pending') continue;
      if (gate.z >= 0) {
        if (Math.abs(this.skier.x - gate.x) <= gate.halfWidth + 0.35) {
          gate.status = 'passed';
          this.gatesPassed += 1;
          this.combo = Math.min(MAX_COMBO, this.combo + 1);
          if (this.combo > this.maxCombo) this.maxCombo = this.combo;
          const pts = GATE_BASE_POINTS * this.combo;
          this.score += pts;
          events.push({ type: 'gate_pass', combo: this.combo, points: pts });
          this.gateStreak += 1;
          if (this.gateStreak > this.bestGateStreak) this.bestGateStreak = this.gateStreak;
          if (this.gateStreak % GATE_STREAK_INTERVAL === 0) {
            const bonus = GATE_STREAK_POINTS * this.combo;
            this.score += bonus;
            events.push({ type: 'gate_streak', streak: this.gateStreak, points: bonus });
          }
        } else {
          gate.status = 'missed';
          this.gateStreak = 0;
          if (this.combo > 1) {
            this.combo = 1;
            events.push({ type: 'gate_miss' });
          }
        }
      }
    }

    // 9. Coin collection & Magnet pull
    const magnetActive = this.activePowerUps.magnet > 0;
    for (const coin of this.coins) {
      if (coin.collected) continue;
      // Only coins near the skier can be collected (or pulled by the magnet)
      if (!magnetActive && coin.z < -3) continue;
      if (magnetActive && coin.z < -MAGNET_PULL_RADIUS - 2) continue;
      const dx = this.skier.x - coin.x;
      const dy = this.skier.y + 0.85 - coin.y;
      const dzCoin = 0 - coin.z;
      const distSq = dx * dx + dy * dy + dzCoin * dzCoin;

      if (magnetActive && distSq < MAGNET_PULL_RADIUS * MAGNET_PULL_RADIUS && distSq > 0.01) {
        const dist = Math.sqrt(distSq);
        const step = Math.min(dist, MAGNET_PULL_SPEED * worldDt);
        coin.x += (dx / dist) * step;
        coin.y += (dy / dist) * step;
        coin.z += (dzCoin / dist) * step;
      }

      const postDx = this.skier.x - coin.x;
      const postDy = this.skier.y + 0.85 - coin.y;
      const postDz = 0 - coin.z;
      if (postDx * postDx + postDy * postDy + postDz * postDz <= 1.75 * 1.75) {
        coin.collected = true;
        this.coinsCollected += 1;
        const pts = COIN_BASE_POINTS * this.combo;
        this.score += pts;
        events.push({ type: 'coin', points: pts });
      }
    }

    // 10. Power-up collection
    for (const p of this.powerUps) {
      if (p.collected || p.z < -3) continue;
      const dx = this.skier.x - p.x;
      const dy = this.skier.y + 0.9 - p.y;
      const dzP = 0 - p.z;
      if (dx * dx + dy * dy + dzP * dzP <= 2.0 * 2.0) {
        p.collected = true;
        if (p.kind === 'shield') {
          this.skier.hasShield = true;
        } else {
          this.activePowerUps[p.kind] = POWERUP_DURATIONS[p.kind];
        }
        events.push({ type: 'powerup', kind: p.kind });
      }
    }

    // 11. Obstacle collisions
    for (const obs of this.obstacles) {
      if (obs.smashed) continue;
      const hitX = Math.abs(this.skier.x - obs.x) < obs.halfWidth + SKIER_HALF_WIDTH;
      const hitZ = Math.abs(obs.z) < obs.halfDepth + SKIER_HALF_DEPTH;
      if (!hitX || !hitZ) continue;

      // Cleanly jumping over low obstacles
      if (obs.jumpable && this.skier.y >= obs.height - 0.15) {
        if (!obs.hopped) {
          obs.hopped = true;
          this.hopsCleared += 1;
          const pts = HOP_BASE_POINTS * this.combo;
          this.score += pts;
          events.push({ type: 'obstacle_hop', points: pts });
        }
        continue;
      }

      // Turbo smashes straight through obstacles!
      if (this.activePowerUps.turbo > 0) {
        obs.smashed = true;
        const pts = TURBO_SMASH_POINTS * this.combo;
        this.score += pts;
        this.cameraShake = Math.max(this.cameraShake, 0.35);
        events.push({ type: 'turbo_smash', points: pts });
        continue;
      }

      // Brief post-shield invulnerability
      if (this.skier.invulnerableTimer > 0) {
        continue;
      }

      // Shield absorbs collision and clears nearby hazards
      if (this.skier.hasShield) {
        this.skier.hasShield = false;
        this.skier.invulnerableTimer = SHIELD_INVULN_DURATION;
        this.cameraShake = 0.7;
        for (const other of this.obstacles) {
          const ox = other.x - this.skier.x;
          const oz = other.z;
          if (ox * ox + oz * oz <= SHIELD_CLEAR_RADIUS * SHIELD_CLEAR_RADIUS) {
            other.smashed = true;
          }
        }
        events.push({ type: 'shield_break' });
        continue;
      }

      // Crash -> Game Over
      this.crashed = true;
      this.cameraShake = 1.0;
      events.push({ type: 'crash' });
      break;
    }

    // 12. Despawn passed entities & spawn new chunks ahead
    // In-place compaction avoids allocating six new arrays every frame
    compactInPlace(this.obstacles, (o) => o.z < DESPAWN_BEHIND_Z && !o.smashed);
    compactInPlace(this.borderTrees, (t) => t.z < DESPAWN_BEHIND_Z + 12);
    compactInPlace(this.gates, (g) => g.z < DESPAWN_BEHIND_Z);
    compactInPlace(this.ramps, (r) => r.z < DESPAWN_BEHIND_Z);
    compactInPlace(this.coins, (c) => c.z < DESPAWN_BEHIND_Z && !c.collected);
    compactInPlace(this.powerUps, (p) => p.z < DESPAWN_BEHIND_Z && !p.collected);

    if (autoSpawn) {
      this.ensureChunksAhead();
    }

    return events;
  }

  /** Helper check used inside ramp overlap logic */
  private zInRange(minZ: number, maxZ: number): boolean {
    return 0 >= minZ && 0 <= maxZ;
  }
}
