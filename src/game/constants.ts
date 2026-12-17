import type { ObstacleKind, PowerUpKind, ZoneInfo } from './types';

/** Downhill visual slope tilt in radians (~12 deg) */
export const SLOPE_ANGLE_RAD = 0.21;

/** Playable lateral bounds [-PISTE_HALF_WIDTH, +PISTE_HALF_WIDTH] */
export const PISTE_HALF_WIDTH = 16;

/** Forward spawn horizon and despawn distance behind skier */
export const SPAWN_AHEAD_Z = -195;
export const DESPAWN_BEHIND_Z = 24;
export const CHUNK_LENGTH = 26;

/** Movement & speed tuning */
export const BASE_SPEED = 24;
export const MAX_BASE_SPEED = 46;
export const SPEED_GROWTH_PER_METER = 0.011;
export const TUCK_SPEED_BONUS = 7.5;
export const BRAKE_SPEED_PENALTY = 8.5;
export const TURBO_SPEED_MULTIPLIER = 1.42;
export const SLOWMO_TIME_SCALE = 0.56;
export const LANDING_BOOST_BONUS = 7.5;
export const LANDING_BOOST_DURATION = 1.4;
export const STUMBLE_DURATION = 0.7;

/** Carving / lateral handling */
export const LATERAL_ACCEL = 44;
export const LATERAL_MAX_SPEED = 18.5;
export const LATERAL_DAMPING = 7.2;
export const AIR_LATERAL_CONTROL = 0.38;

/** Jumping & tricks */
export const GRAVITY = 28;
export const HOP_VELOCITY = 9.8;
export const RAMP_LAUNCH_BASE = 14.8;
export const RAMP_LAUNCH_SPEED_FACTOR = 0.14;
export const MIN_TRICK_ALTITUDE = 0.55;
export const TRICK_DURATION = 0.58;

/** Skier collision footprint (forgiving arcade feel) */
export const SKIER_HALF_WIDTH = 0.55;
export const SKIER_HALF_DEPTH = 0.65;

/** Power-up durations (seconds) */
export const POWERUP_DURATIONS: Record<Exclude<PowerUpKind, 'shield'>, number> = {
  magnet: 9.0,
  slowmo: 6.5,
  turbo: 5.5,
};

export const MAGNET_PULL_RADIUS = 10.5;
export const MAGNET_PULL_SPEED = 28;
export const SHIELD_CLEAR_RADIUS = 10;
export const SHIELD_INVULN_DURATION = 1.35;

/** Scoring constants */
export const SCORE_PER_METER = 1.5;
export const COIN_BASE_POINTS = 50;
export const GATE_BASE_POINTS = 150;
export const TRICK_BASE_POINTS = 300;
export const HOP_BASE_POINTS = 60;
export const TURBO_SMASH_POINTS = 120;
export const MAX_COMBO = 10;
/** Bonus every N consecutive gates passed without a miss */
export const GATE_STREAK_INTERVAL = 5;
export const GATE_STREAK_POINTS = 250;
/** Extra trick value for each trick already chained in the same jump */
export const TRICK_CHAIN_BONUS = 0.5;

/** Input forgiveness: jump presses are remembered briefly */
export const JUMP_BUFFER_TIME = 0.12;

/** Seconds of 3-2-1 countdown on start / resume */
export const COUNTDOWN_SECONDS = 3;

export interface ObstacleSpec {
  halfWidth: number;
  halfDepth: number;
  height: number;
  jumpable: boolean;
}

export const OBSTACLE_SPECS: Record<ObstacleKind, ObstacleSpec> = {
  pine_small: { halfWidth: 0.9, halfDepth: 0.9, height: 3.4, jumpable: false },
  pine_tall: { halfWidth: 1.15, halfDepth: 1.15, height: 5.4, jumpable: false },
  rock_low: { halfWidth: 1.05, halfDepth: 0.95, height: 0.95, jumpable: true },
  rock_large: { halfWidth: 1.55, halfDepth: 1.4, height: 2.6, jumpable: false },
  log: { halfWidth: 2.1, halfDepth: 0.65, height: 0.85, jumpable: true },
  cabin: { halfWidth: 2.8, halfDepth: 2.5, height: 4.5, jumpable: false },
};

export const ZONES: ZoneInfo[] = [
  {
    index: 0,
    name: 'Pista Soleada',
    minDistance: 0,
    densityMultiplier: 0.85,
    gateHalfWidth: 3.5,
  },
  {
    index: 1,
    name: 'Slalom de Pinos',
    minDistance: 350,
    densityMultiplier: 1.1,
    gateHalfWidth: 3.2,
  },
  {
    index: 2,
    name: 'Desfiladero Alpino',
    minDistance: 900,
    densityMultiplier: 1.35,
    gateHalfWidth: 2.95,
  },
  {
    index: 3,
    name: 'Diamante Negro',
    minDistance: 1700,
    densityMultiplier: 1.6,
    gateHalfWidth: 2.75,
  },
  {
    index: 4,
    name: 'Cima Helada',
    minDistance: 2600,
    densityMultiplier: 1.8,
    gateHalfWidth: 2.6,
  },
];

export function getZoneForDistance(distance: number): ZoneInfo {
  let current = ZONES[0];
  for (const zone of ZONES) {
    if (distance >= zone.minDistance) {
      current = zone;
    }
  }
  return current;
}

/** Minimum horizontal clearance around the guaranteed slalom corridor */
export const CORRIDOR_CLEARANCE = 3.4;

/** Convert internal simulation speed (m/s) to arcade display km/h */
export function speedToKmh(speedMs: number): number {
  return Math.round(speedMs * 3.1);
}
