import { DEFAULT_SETTINGS } from './constants';
import type { BestRecords, Settings } from './types';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeOutCubic(t: number): number {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

export function easeInOutQuad(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

export function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function randInt(min: number, max: number): number {
  return Math.floor(randRange(min, max + 1));
}

const SETTINGS_KEY = 'srt_settings_v1';
const RECORDS_KEY = 'srt_records_v1';
const TUTORIAL_KEY = 'srt_tutorial_seen_v1';

export function safeLoadSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function safeSaveSettings(settings: Settings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors in private or sandboxed environments
  }
}

export function safeLoadRecords(): BestRecords {
  try {
    const raw = window.localStorage.getItem(RECORDS_KEY);
    if (!raw) {
      return {
        arcadeWins: 0,
        highestCombo: 0,
        flawlessRounds: 0,
        fastestWinSeconds: null,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      arcadeWins: Number(parsed.arcadeWins) || 0,
      highestCombo: Number(parsed.highestCombo) || 0,
      flawlessRounds: Number(parsed.flawlessRounds) || 0,
      fastestWinSeconds:
        typeof parsed.fastestWinSeconds === 'number' ? parsed.fastestWinSeconds : null,
    };
  } catch {
    return {
      arcadeWins: 0,
      highestCombo: 0,
      flawlessRounds: 0,
      fastestWinSeconds: null,
    };
  }
}

export function safeSaveRecords(records: BestRecords): void {
  try {
    window.localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }
}

export function safeHasSeenTutorial(): boolean {
  try {
    return window.localStorage.getItem(TUTORIAL_KEY) === '1';
  } catch {
    return false;
  }
}

export function safeMarkTutorialSeen(): void {
  try {
    window.localStorage.setItem(TUTORIAL_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}
