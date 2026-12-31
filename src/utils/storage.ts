import {
  PropFirmProfile,
  SavedSimulationRecord,
  SavedStrategyPreset,
  ChallengeProgram,
} from '../types/simulator';

const KEYS = {
  customFirms: 'chartvex_custom_firms_v2',
  customPrograms: 'chartvex_custom_programs_v2',
  presets: 'chartvex_strategy_presets_v2',
  history: 'chartvex_simulation_history_v2',
  theme: 'chartvex_theme_v2',
};

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadCustomFirms(): PropFirmProfile[] {
  if (typeof window === 'undefined') return [];
  return safeParse<PropFirmProfile[]>(localStorage.getItem(KEYS.customFirms), []);
}

export function saveCustomFirms(firms: PropFirmProfile[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(KEYS.customFirms, JSON.stringify(firms));
}

export function loadCustomPrograms(): ChallengeProgram[] {
  if (typeof window === 'undefined') return [];
  return safeParse<ChallengeProgram[]>(localStorage.getItem(KEYS.customPrograms), []);
}

export function saveCustomPrograms(programs: ChallengeProgram[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(KEYS.customPrograms, JSON.stringify(programs));
}

export function loadStrategyPresets(): SavedStrategyPreset[] {
  if (typeof window === 'undefined') return [];
  return safeParse<SavedStrategyPreset[]>(localStorage.getItem(KEYS.presets), []);
}

export function saveStrategyPresets(presets: SavedStrategyPreset[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(KEYS.presets, JSON.stringify(presets));
}

export function loadSimulationHistory(): SavedSimulationRecord[] {
  if (typeof window === 'undefined') return [];
  return safeParse<SavedSimulationRecord[]>(localStorage.getItem(KEYS.history), []);
}

export function saveSimulationHistory(history: SavedSimulationRecord[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(KEYS.history, JSON.stringify(history.slice(0, 60)));
}

export function loadThemePreference(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = localStorage.getItem(KEYS.theme);
  if (stored === 'dark' || stored === 'light') return stored;
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(KEYS.theme, theme);
}

export function resetAllStoredData(): void {
  if (typeof window === 'undefined') return;
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
}
