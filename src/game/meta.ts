import { createSeededRng } from './spawner';
import type { HudSnapshot } from './types';

/* ------------------------------------------------------------------ */
/* Skins (bought with crystals)                                        */
/* ------------------------------------------------------------------ */

export interface SkinDef {
  id: string;
  name: string;
  price: number;
  jacket: string;
  skis: string;
  accent: string;
}

export const SKINS: SkinDef[] = [
  { id: 'classic', name: 'Clásico', price: 0, jacket: '#e63946', skis: '#0ea5e9', accent: '#f97316' },
  { id: 'emerald', name: 'Esmeralda', price: 250, jacket: '#10b981', skis: '#065f46', accent: '#fde047' },
  { id: 'royal', name: 'Real', price: 500, jacket: '#7c3aed', skis: '#312e81', accent: '#f0abfc' },
  { id: 'sunset', name: 'Atardecer', price: 800, jacket: '#f97316', skis: '#be123c', accent: '#fef08a' },
  { id: 'ghost', name: 'Fantasma', price: 1500, jacket: '#e2e8f0', skis: '#64748b', accent: '#38bdf8' },
];

export function getSkin(id: string): SkinDef {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}

/* ------------------------------------------------------------------ */
/* Daily seed                                                          */
/* ------------------------------------------------------------------ */

export function getDailyKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function getDailySeed(date: Date = new Date()): number {
  return Number(getDailyKey(date));
}

/* ------------------------------------------------------------------ */
/* Missions & achievements                                             */
/* ------------------------------------------------------------------ */

export type MissionMetric =
  | 'distance'
  | 'gatesPassed'
  | 'coins'
  | 'tricksLanded'
  | 'maxCombo'
  | 'bestGateStreak'
  | 'hopsCleared'
  | 'topSpeedKmh'
  | 'score';

export interface MissionDef {
  id: string;
  label: string;
  metric: MissionMetric;
  target: number;
  /** Crystals awarded when completed */
  reward: number;
}

export const MISSION_POOL: MissionDef[] = [
  { id: 'dist1000', label: 'Recorre 1000 m en una bajada', metric: 'distance', target: 1000, reward: 60 },
  { id: 'dist2000', label: 'Recorre 2000 m en una bajada', metric: 'distance', target: 2000, reward: 120 },
  { id: 'gates20', label: 'Pasa 20 puertas en una bajada', metric: 'gatesPassed', target: 20, reward: 60 },
  { id: 'coins40', label: 'Recoge 40 cristales en una bajada', metric: 'coins', target: 40, reward: 60 },
  { id: 'tricks5', label: 'Completa 5 trucos en una bajada', metric: 'tricksLanded', target: 5, reward: 80 },
  { id: 'combo8', label: 'Alcanza combo x8', metric: 'maxCombo', target: 8, reward: 90 },
  { id: 'streak10', label: 'Racha de 10 puertas seguidas', metric: 'bestGateStreak', target: 10, reward: 100 },
  { id: 'hops6', label: 'Salta 6 obstáculos bajos', metric: 'hopsCleared', target: 6, reward: 60 },
  { id: 'speed130', label: 'Alcanza 130 km/h', metric: 'topSpeedKmh', target: 130, reward: 70 },
  { id: 'score20k', label: 'Suma 20.000 puntos', metric: 'score', target: 20000, reward: 100 },
];

export const ACHIEVEMENTS: MissionDef[] = [
  { id: 'a_dist3000', label: 'Descenso épico: 3000 m', metric: 'distance', target: 3000, reward: 200 },
  { id: 'a_combo10', label: 'Combo máximo x10', metric: 'maxCombo', target: 10, reward: 150 },
  { id: 'a_tricks12', label: 'Acróbata: 12 trucos en una bajada', metric: 'tricksLanded', target: 12, reward: 150 },
  { id: 'a_streak20', label: 'Slalomista perfecto: 20 puertas seguidas', metric: 'bestGateStreak', target: 20, reward: 200 },
  { id: 'a_score50k', label: 'Leyenda: 50.000 puntos', metric: 'score', target: 50000, reward: 250 },
];

/** Three distinct missions, identical for everybody on the same day */
export function pickDailyMissions(seed: number, count = 3): MissionDef[] {
  const rng = createSeededRng(seed ^ 0x9e3779b1);
  const pool = [...MISSION_POOL];
  const picked: MissionDef[] = [];
  while (picked.length < count && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

export function isMissionComplete(mission: MissionDef, snapshot: HudSnapshot): boolean {
  return snapshot[mission.metric] >= mission.target;
}
