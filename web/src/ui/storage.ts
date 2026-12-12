import { emptyDaily, type DailyRecord } from '../engine/progress';
import type { Tier } from '../engine/types';

/** Versioned local persistence (R13). Everything stays in this browser. */
export const STORAGE_KEY = 'rarity-labs';
export const STORAGE_VERSION = 1;

export interface Settings {
  sound: boolean;
  volume: number;
  motion: 'system' | 'reduced' | 'full';
  patterns: boolean;
}

export interface RarestFind {
  id: string;
  name: string;
  pct: number;
  tier: Tier;
  challengeId: string;
  at: string;
}

export interface Flag {
  challengeId: string;
  packVersion: string;
  input: string;
  outcome: string;
  entityId?: string;
  note: string;
  at: string;
}

export interface SaveData {
  v: 1;
  settings: Settings;
  records: {
    sessions: number;
    bestSession: number;
    bestRound: Record<string, number>;
    rarest: RarestFind | null;
    /** Rounds played per pool (packId). */
    poolRounds: Record<string, number>;
    /** Rarest find per pool (packId). */
    rarestByPool: Record<string, RarestFind>;
    /** Best star rating per experiment (0-3). */
    stars: Record<string, number>;
    /** Every point ever scored: drives the lab rank. */
    lifetimePoints: number;
    /** Longest run of correct answers in one experiment. */
    bestStreak: number;
    /** Quickfire: best game score and games played. */
    quickBest: number;
    quickGames: number;
  };
  /** Quickfire prompts played recently (most recent first), so new games avoid repeats. */
  recentPrompts: string[];
  daily: DailyRecord;
  recent: string[];
  flags: Flag[];
}

/** Experiments remembered for the session selector's cooldowns (most recent first). */
export const HISTORY_LENGTH = 150;

export const DEFAULT_SETTINGS: Settings = { sound: true, volume: 0.6, motion: 'system', patterns: false };

export function defaultSave(): SaveData {
  return {
    v: 1,
    settings: { ...DEFAULT_SETTINGS },
    records: { sessions: 0, bestSession: 0, bestRound: {}, rarest: null, poolRounds: {}, rarestByPool: {}, stars: {}, lifetimePoints: 0, bestStreak: 0, quickBest: 0, quickGames: 0 },
    recentPrompts: [],
    daily: emptyDaily(),
    recent: [],
    flags: [],
  };
}

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Load, migrating or resetting unknown versions without throwing. */
export function loadSave(): SaveData {
  const s = storage();
  const raw = s?.getItem(STORAGE_KEY);
  if (!raw) return defaultSave();
  try {
    const data = JSON.parse(raw) as Partial<SaveData> & { v?: number };
    if (data.v !== STORAGE_VERSION) {
      // unknown or future version: keep a backup and start fresh rather than misread it
      s?.setItem(`${STORAGE_KEY}:backup-v${data.v ?? 'unknown'}`, raw);
      return defaultSave();
    }
    const d = defaultSave();
    return {
      v: 1,
      settings: { ...d.settings, ...data.settings },
      records: { ...d.records, ...data.records },
      daily: { ...d.daily, ...data.daily },
      recent: Array.isArray(data.recent) ? data.recent.slice(0, HISTORY_LENGTH) : [],
      recentPrompts: Array.isArray(data.recentPrompts) ? data.recentPrompts.slice(0, HISTORY_LENGTH) : [],
      flags: Array.isArray(data.flags) ? data.flags : [],
    };
  } catch {
    s?.setItem(`${STORAGE_KEY}:backup-corrupt`, raw);
    return defaultSave();
  }
}

export function writeSave(data: SaveData): void {
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* storage full or blocked: the game still works for this session */
  }
}
