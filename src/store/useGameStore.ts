import { create } from 'zustand';
import type { ActivePowerUps, GamePhase, HudSnapshot } from '../game/types';

export type ToastTone = 'gold' | 'cyan' | 'green' | 'red';

export interface HudToast {
  id: number;
  text: string;
  tone: ToastTone;
}

const BEST_SCORE_KEY = 'alpine_carver_best_score_v1';
const MUTED_KEY = 'alpine_carver_muted_v1';

function readStoredNumber(key: string, fallback: number): number {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function readStoredBool(key: string, fallback: boolean): boolean {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === 'true';
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

interface GameStoreState {
  phase: GamePhase;
  runId: number;
  score: number;
  bestScore: number;
  isNewRecord: boolean;
  distance: number;
  speedKmh: number;
  combo: number;
  maxCombo: number;
  gatesPassed: number;
  coins: number;
  tricksLanded: number;
  topSpeedKmh: number;
  zoneName: string;
  hasShield: boolean;
  activePowerUps: ActivePowerUps;
  muted: boolean;
  toasts: HudToast[];

  startGame: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  returnToMenu: () => void;
  finishRun: (snapshot: HudSnapshot) => void;
  syncHud: (snapshot: HudSnapshot) => void;
  toggleMute: () => void;
  pushToast: (text: string, tone?: ToastTone) => void;
  clearToasts: () => void;
}

let nextToastId = 1;

export const useGameStore = create<GameStoreState>((set, get) => ({
  phase: 'menu',
  runId: 0,
  score: 0,
  bestScore: readStoredNumber(BEST_SCORE_KEY, 0),
  isNewRecord: false,
  distance: 0,
  speedKmh: 0,
  combo: 1,
  maxCombo: 1,
  gatesPassed: 0,
  coins: 0,
  tricksLanded: 0,
  topSpeedKmh: 0,
  zoneName: 'Pista Soleada',
  hasShield: false,
  activePowerUps: { magnet: 0, slowmo: 0, turbo: 0 },
  muted: readStoredBool(MUTED_KEY, false),
  toasts: [],

  startGame: () => {
    set((state) => ({
      phase: 'playing',
      runId: state.runId + 1,
      score: 0,
      isNewRecord: false,
      distance: 0,
      speedKmh: 74,
      combo: 1,
      maxCombo: 1,
      gatesPassed: 0,
      coins: 0,
      tricksLanded: 0,
      topSpeedKmh: 74,
      zoneName: 'Pista Soleada',
      hasShield: false,
      activePowerUps: { magnet: 0, slowmo: 0, turbo: 0 },
      toasts: [],
    }));
  },

  pauseGame: () => {
    if (get().phase === 'playing') {
      set({ phase: 'paused' });
    }
  },

  resumeGame: () => {
    if (get().phase === 'paused') {
      set({ phase: 'playing' });
    }
  },

  returnToMenu: () => {
    set({
      phase: 'menu',
      toasts: [],
    });
  },

  finishRun: (snapshot) => {
    const prevBest = get().bestScore;
    const beatRecord = snapshot.score > prevBest && snapshot.score > 0;
    const nextBest = beatRecord ? snapshot.score : prevBest;
    if (beatRecord) {
      writeStorage(BEST_SCORE_KEY, String(nextBest));
    }
    set({
      phase: 'gameover',
      score: snapshot.score,
      bestScore: nextBest,
      isNewRecord: beatRecord,
      distance: snapshot.distance,
      speedKmh: snapshot.speedKmh,
      combo: snapshot.combo,
      maxCombo: snapshot.maxCombo,
      gatesPassed: snapshot.gatesPassed,
      coins: snapshot.coins,
      tricksLanded: snapshot.tricksLanded,
      topSpeedKmh: snapshot.topSpeedKmh,
      zoneName: snapshot.zoneName,
      hasShield: snapshot.hasShield,
      activePowerUps: snapshot.activePowerUps,
    });
  },

  syncHud: (snapshot) => {
    const prevBest = get().bestScore;
    const nextBest = Math.max(prevBest, snapshot.score);
    set({
      score: snapshot.score,
      bestScore: nextBest,
      distance: snapshot.distance,
      speedKmh: snapshot.speedKmh,
      combo: snapshot.combo,
      maxCombo: snapshot.maxCombo,
      gatesPassed: snapshot.gatesPassed,
      coins: snapshot.coins,
      tricksLanded: snapshot.tricksLanded,
      topSpeedKmh: snapshot.topSpeedKmh,
      zoneName: snapshot.zoneName,
      hasShield: snapshot.hasShield,
      activePowerUps: snapshot.activePowerUps,
    });
  },

  toggleMute: () => {
    const nextMuted = !get().muted;
    writeStorage(MUTED_KEY, String(nextMuted));
    set({ muted: nextMuted });
  },

  pushToast: (text, tone = 'cyan') => {
    const id = nextToastId++;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { id, text, tone }],
    }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        }));
      }, 1650);
    }
  },

  clearToasts: () => set({ toasts: [] }),
}));
