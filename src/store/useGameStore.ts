import { create } from 'zustand';
import { COUNTDOWN_SECONDS } from '../game/constants';
import {
  ACHIEVEMENTS,
  SKINS,
  getDailyKey,
  getDailySeed,
  isMissionComplete,
  pickDailyMissions,
  type MissionDef,
} from '../game/meta';
import type { ActivePowerUps, GamePhase, HudSnapshot } from '../game/types';
import { gyroController, type GyroStatus } from '../input/controls';

export type ToastTone = 'gold' | 'cyan' | 'green' | 'red';
export type GameMode = 'normal' | 'daily';

export interface HudToast {
  id: number;
  text: string;
  tone: ToastTone;
}

export interface ScoreEntry {
  score: number;
  distance: number;
  date: string;
  mode: GameMode;
}

export interface RunRewards {
  crystals: number;
  missions: MissionDef[];
  achievements: MissionDef[];
}

const BEST_SCORE_KEY = 'alpine_carver_best_score_v1';
const MUTED_KEY = 'alpine_carver_muted_v1';
const VOLUME_KEY = 'alpine_carver_volume_v1';
const REDUCE_FX_KEY = 'alpine_carver_reduce_fx_v1';
const WALLET_KEY = 'alpine_carver_wallet_v1';
const SKINS_KEY = 'alpine_carver_skins_v1';
const SELECTED_SKIN_KEY = 'alpine_carver_skin_v1';
const TOP_SCORES_KEY = 'alpine_carver_top_scores_v1';
const ACHIEVEMENTS_KEY = 'alpine_carver_achievements_v1';
const MISSIONS_KEY = 'alpine_carver_missions_v1';
const DAILY_BEST_KEY = 'alpine_carver_daily_best_v1';
const TUTORIAL_KEY = 'alpine_carver_tutorial_v1';
const GYRO_ENABLED_KEY = 'alpine_carver_gyro_enabled_v1';
const GYRO_SENS_KEY = 'alpine_carver_gyro_sens_v1';

const MAX_TOP_SCORES = 10;

function readStorageRaw(key: string): string | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readStoredNumber(key: string, fallback: number): number {
  const raw = readStorageRaw(key);
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function readStoredBool(key: string, fallback: boolean): boolean {
  const raw = readStorageRaw(key);
  return raw === null ? fallback : raw === 'true';
}

function readStoredJson<T>(key: string, fallback: T): T {
  const raw = readStorageRaw(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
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

function writeJson(key: string, value: unknown): void {
  writeStorage(key, JSON.stringify(value));
}

interface DailyBest {
  key: string;
  score: number;
}

interface MissionProgress {
  key: string;
  done: string[];
}

function readDailyBest(): number {
  const stored = readStoredJson<DailyBest>(DAILY_BEST_KEY, { key: '', score: 0 });
  return stored.key === getDailyKey() ? stored.score : 0;
}

function readMissionProgress(): string[] {
  const stored = readStoredJson<MissionProgress>(MISSIONS_KEY, { key: '', done: [] });
  return stored.key === getDailyKey() ? stored.done : [];
}

interface GameStoreState {
  phase: GamePhase;
  mode: GameMode;
  runId: number;
  /** Whole seconds left in the 3-2-1 countdown (0 = running) */
  countdown: number;
  score: number;
  bestScore: number;
  dailyBest: number;
  isNewRecord: boolean;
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
  muted: boolean;
  volume: number;
  reduceFx: boolean;
  gyroEnabled: boolean;
  gyroStatus: GyroStatus;
  gyroSensitivity: number;
  toasts: HudToast[];

  /* Persistent meta-progression */
  wallet: number;
  ownedSkins: string[];
  selectedSkin: string;
  topScores: ScoreEntry[];
  unlockedAchievements: string[];
  completedMissions: string[];
  tutorialDone: boolean;
  lastRewards: RunRewards | null;

  startGame: (mode?: GameMode) => void;
  pauseGame: () => void;
  resumeGame: () => void;
  setCountdown: (value: number) => void;
  returnToMenu: () => void;
  finishRun: (snapshot: HudSnapshot) => void;
  syncHud: (snapshot: HudSnapshot) => void;
  toggleMute: () => void;
  setVolume: (volume: number) => void;
  toggleReduceFx: () => void;
  setGyroEnabled: (enabled: boolean) => void;
  setGyroStatus: (status: GyroStatus) => void;
  setGyroSensitivity: (sensitivity: number) => void;
  buySkin: (id: string) => boolean;
  selectSkin: (id: string) => void;
  pushToast: (text: string, tone?: ToastTone) => void;
  clearToasts: () => void;
}

let nextToastId = 1;

export const useGameStore = create<GameStoreState>((set, get) => ({
  phase: 'menu',
  mode: 'normal',
  runId: 0,
  countdown: 0,
  score: 0,
  bestScore: readStoredNumber(BEST_SCORE_KEY, 0),
  dailyBest: readDailyBest(),
  isNewRecord: false,
  distance: 0,
  speedKmh: 0,
  combo: 1,
  maxCombo: 1,
  gatesPassed: 0,
  coins: 0,
  tricksLanded: 0,
  topSpeedKmh: 0,
  bestGateStreak: 0,
  hopsCleared: 0,
  zoneName: 'Pista Soleada',
  hasShield: false,
  activePowerUps: { magnet: 0, slowmo: 0, turbo: 0 },
  muted: readStoredBool(MUTED_KEY, false),
  volume: Math.min(1, readStoredNumber(VOLUME_KEY, 0.7)),
  reduceFx: readStoredBool(REDUCE_FX_KEY, false),
  gyroEnabled: readStoredBool(GYRO_ENABLED_KEY, gyroController.isTouchDevice()),
  gyroStatus: gyroController.isSupported() ? 'idle' : 'unsupported',
  gyroSensitivity: Math.max(0.6, Math.min(1.8, readStoredNumber(GYRO_SENS_KEY, 1.0))),
  toasts: [],

  wallet: readStoredNumber(WALLET_KEY, 0),
  ownedSkins: readStoredJson<string[]>(SKINS_KEY, ['classic']),
  selectedSkin: readStorageRaw(SELECTED_SKIN_KEY) ?? 'classic',
  topScores: readStoredJson<ScoreEntry[]>(TOP_SCORES_KEY, []),
  unlockedAchievements: readStoredJson<string[]>(ACHIEVEMENTS_KEY, []),
  completedMissions: readMissionProgress(),
  tutorialDone: readStoredBool(TUTORIAL_KEY, false),
  lastRewards: null,

  startGame: (mode) => {
    const nextMode: GameMode =
      mode === 'daily' || mode === 'normal' ? mode : get().mode;
    set((state) => ({
      phase: 'playing',
      mode: nextMode,
      runId: state.runId + 1,
      countdown: COUNTDOWN_SECONDS,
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
      bestGateStreak: 0,
      hopsCleared: 0,
      zoneName: 'Pista Soleada',
      hasShield: false,
      activePowerUps: { magnet: 0, slowmo: 0, turbo: 0 },
      toasts: [],
      lastRewards: null,
      dailyBest: readDailyBest(),
      completedMissions: readMissionProgress(),
    }));
  },

  pauseGame: () => {
    if (get().phase === 'playing') {
      set({ phase: 'paused' });
    }
  },

  resumeGame: () => {
    if (get().phase === 'paused') {
      set({ phase: 'playing', countdown: COUNTDOWN_SECONDS });
    }
  },

  setCountdown: (value) => {
    if (get().countdown !== value) set({ countdown: value });
  },

  returnToMenu: () => {
    set({
      phase: 'menu',
      countdown: 0,
      toasts: [],
    });
  },

  finishRun: (snapshot) => {
    const state = get();
    const prevBest = state.bestScore;
    const beatRecord = snapshot.score > prevBest && snapshot.score > 0;
    const nextBest = beatRecord ? snapshot.score : prevBest;
    if (beatRecord) {
      writeStorage(BEST_SCORE_KEY, String(nextBest));
    }

    // Daily mode keeps its own best for the day
    let nextDailyBest = state.dailyBest;
    if (state.mode === 'daily' && snapshot.score > state.dailyBest) {
      nextDailyBest = snapshot.score;
      writeJson(DAILY_BEST_KEY, { key: getDailyKey(), score: nextDailyBest });
    }

    // Local top-10 leaderboard
    let topScores = state.topScores;
    if (snapshot.score > 0) {
      topScores = [
        ...state.topScores,
        {
          score: snapshot.score,
          distance: snapshot.distance,
          date: new Date().toISOString().slice(0, 10),
          mode: state.mode,
        },
      ]
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_TOP_SCORES);
      writeJson(TOP_SCORES_KEY, topScores);
    }

    // Daily missions + permanent achievements
    const dailyMissions = pickDailyMissions(getDailySeed());
    const newMissions = dailyMissions.filter(
      (m) => !state.completedMissions.includes(m.id) && isMissionComplete(m, snapshot)
    );
    const completedMissions = [...state.completedMissions, ...newMissions.map((m) => m.id)];
    if (newMissions.length > 0) {
      writeJson(MISSIONS_KEY, { key: getDailyKey(), done: completedMissions });
    }

    const newAchievements = ACHIEVEMENTS.filter(
      (a) => !state.unlockedAchievements.includes(a.id) && isMissionComplete(a, snapshot)
    );
    const unlockedAchievements = [
      ...state.unlockedAchievements,
      ...newAchievements.map((a) => a.id),
    ];
    if (newAchievements.length > 0) {
      writeJson(ACHIEVEMENTS_KEY, unlockedAchievements);
    }

    // Collected crystals become spendable currency
    const crystals =
      snapshot.coins +
      newMissions.reduce((sum, m) => sum + m.reward, 0) +
      newAchievements.reduce((sum, a) => sum + a.reward, 0);
    const wallet = state.wallet + crystals;
    if (crystals > 0) writeStorage(WALLET_KEY, String(wallet));

    const tutorialDone = state.tutorialDone || snapshot.distance >= 300;
    if (tutorialDone && !state.tutorialDone) writeStorage(TUTORIAL_KEY, 'true');

    set({
      phase: 'gameover',
      countdown: 0,
      score: snapshot.score,
      bestScore: nextBest,
      dailyBest: nextDailyBest,
      isNewRecord: beatRecord,
      distance: snapshot.distance,
      speedKmh: snapshot.speedKmh,
      combo: snapshot.combo,
      maxCombo: snapshot.maxCombo,
      gatesPassed: snapshot.gatesPassed,
      coins: snapshot.coins,
      tricksLanded: snapshot.tricksLanded,
      topSpeedKmh: snapshot.topSpeedKmh,
      bestGateStreak: snapshot.bestGateStreak,
      hopsCleared: snapshot.hopsCleared,
      zoneName: snapshot.zoneName,
      hasShield: snapshot.hasShield,
      activePowerUps: snapshot.activePowerUps,
      topScores,
      completedMissions,
      unlockedAchievements,
      wallet,
      tutorialDone,
      lastRewards: { crystals, missions: newMissions, achievements: newAchievements },
    });
  },

  syncHud: (snapshot) => {
    // bestScore is only committed in finishRun (comparing against it here would
    // make every run look like it never beat the record).
    set({
      score: snapshot.score,
      distance: snapshot.distance,
      speedKmh: snapshot.speedKmh,
      combo: snapshot.combo,
      maxCombo: snapshot.maxCombo,
      gatesPassed: snapshot.gatesPassed,
      coins: snapshot.coins,
      tricksLanded: snapshot.tricksLanded,
      topSpeedKmh: snapshot.topSpeedKmh,
      bestGateStreak: snapshot.bestGateStreak,
      hopsCleared: snapshot.hopsCleared,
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

  setGyroEnabled: (enabled) => {
    writeStorage(GYRO_ENABLED_KEY, String(enabled));
    if (!enabled) {
      gyroController.disable();
    }
    set((state) => ({
      gyroEnabled: enabled,
      gyroStatus: !enabled && state.gyroStatus === 'active' ? 'idle' : state.gyroStatus,
    }));
  },

  setGyroStatus: (status) => set({ gyroStatus: status }),

  setGyroSensitivity: (sensitivity) => {
    const clamped = Math.max(0.6, Math.min(1.8, sensitivity));
    writeStorage(GYRO_SENS_KEY, String(clamped));
    gyroController.setSensitivity(clamped);
    set({ gyroSensitivity: clamped });
  },

  setVolume: (volume) => {
    const clamped = Math.max(0, Math.min(1, volume));
    writeStorage(VOLUME_KEY, String(clamped));
    set({ volume: clamped });
  },

  toggleReduceFx: () => {
    const next = !get().reduceFx;
    writeStorage(REDUCE_FX_KEY, String(next));
    set({ reduceFx: next });
  },

  buySkin: (id) => {
    const state = get();
    const skin = SKINS.find((s) => s.id === id);
    if (!skin || state.ownedSkins.includes(id) || state.wallet < skin.price) return false;
    const wallet = state.wallet - skin.price;
    const ownedSkins = [...state.ownedSkins, id];
    writeStorage(WALLET_KEY, String(wallet));
    writeJson(SKINS_KEY, ownedSkins);
    writeStorage(SELECTED_SKIN_KEY, id);
    set({ wallet, ownedSkins, selectedSkin: id });
    return true;
  },

  selectSkin: (id) => {
    if (!get().ownedSkins.includes(id)) return;
    writeStorage(SELECTED_SKIN_KEY, id);
    set({ selectedSkin: id });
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
