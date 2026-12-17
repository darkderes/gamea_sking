export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type ObstacleKind =
  | 'pine_small'
  | 'pine_tall'
  | 'rock_low'
  | 'rock_large'
  | 'log'
  | 'cabin';

export type PowerUpKind = 'shield' | 'magnet' | 'slowmo' | 'turbo';

export type TrickKind = 'spin360' | 'backflip';

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  /** True only on the frame the jump/trick key was pressed */
  jumpPressed: boolean;
  /** Optional continuous steering axis in [-1, 1] (used by gyroscope / touch analog) */
  steerAxis?: number;
}

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  x: number;
  z: number;
  scale: number;
  rotationY: number;
  halfWidth: number;
  halfDepth: number;
  height: number;
  jumpable: boolean;
  smashed: boolean;
  hopped: boolean;
}

export interface BorderTreeEntity {
  id: number;
  x: number;
  z: number;
  scale: number;
  variant: 0 | 1 | 2;
}

export interface SlalomGateEntity {
  id: number;
  x: number;
  z: number;
  halfWidth: number;
  color: 'red' | 'blue';
  status: 'pending' | 'passed' | 'missed';
}

export interface RampEntity {
  id: number;
  x: number;
  z: number;
  halfWidth: number;
  length: number;
  height: number;
  launched: boolean;
}

export interface CoinEntity {
  id: number;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface PowerUpEntity {
  id: number;
  kind: PowerUpKind;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface ActivePowerUps {
  magnet: number;
  slowmo: number;
  turbo: number;
}

export interface SkierState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  forwardSpeed: number;
  /** Normalized carving tilt [-1, 1] */
  carveAngle: number;
  /** 0..1 aerodynamic tuck */
  tuckFactor: number;
  /** 0..1 snowplow braking */
  brakeFactor: number;
  isAirborne: boolean;
  trickType: TrickKind | null;
  /** 0..1 progress of current trick */
  trickProgress: number;
  /** Completed tricks during the current jump */
  tricksThisJump: number;
  hasShield: boolean;
  invulnerableTimer: number;
  landingBoostTimer: number;
  stumbleTimer: number;
  /** Remaining time a recent jump press is still honoured */
  jumpBufferTimer: number;
}

export interface ZoneInfo {
  index: number;
  name: string;
  minDistance: number;
  densityMultiplier: number;
  gateHalfWidth: number;
}

export type GameEvent =
  | { type: 'gate_pass'; combo: number; points: number }
  | { type: 'gate_miss' }
  | { type: 'gate_streak'; streak: number; points: number }
  | { type: 'coin'; points: number }
  | { type: 'jump'; fromRamp: boolean }
  | { type: 'trick_start'; trick: TrickKind }
  | { type: 'trick_complete'; trick: TrickKind; points: number }
  | { type: 'trick_fail' }
  | { type: 'landing_clean'; boosted: boolean }
  | { type: 'obstacle_hop'; points: number }
  | { type: 'powerup'; kind: PowerUpKind }
  | { type: 'shield_break' }
  | { type: 'turbo_smash'; points: number }
  | { type: 'zone_change'; zoneName: string }
  | { type: 'crash' };

export interface HudSnapshot {
  score: number;
  distance: number;
  speedKmh: number;
  combo: number;
  maxCombo: number;
  gatesPassed: number;
  coins: number;
  tricksLanded: number;
  topSpeedKmh: number;
  bestGateStreak: number;
  hopsCleared: number;
  zoneName: string;
  hasShield: boolean;
  activePowerUps: ActivePowerUps;
}
