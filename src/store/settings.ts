import { create } from 'zustand';

export interface AppSettings {
  onboarded: boolean;
  defaultCameraId: string | null;
  mirrorCapture: boolean;
  shutterSound: boolean;
  countdownTick: boolean;
  wakeLock: boolean;
  timerSeconds: 0 | 3 | 5 | 10;
  intervalSeconds: 2 | 3 | 4;
  theme: 'auto' | 'light' | 'dark';
  reducedMotionOverride: boolean;
  largeControls: boolean;
  haptics: boolean;
  singleKeyShortcuts: boolean;
  favoriteTemplates: string[];
  installDismissed: boolean;
  brandingDefault: 'corner' | 'footer' | 'off';
}

const STORAGE_KEY = 'snapin:settings:v1';

const DEFAULT_SETTINGS: AppSettings = {
  onboarded: false,
  defaultCameraId: null,
  mirrorCapture: true,
  shutterSound: false,
  countdownTick: false,
  wakeLock: true,
  timerSeconds: 3,
  intervalSeconds: 3,
  theme: 'light',
  reducedMotionOverride: false,
  largeControls: false,
  haptics: true,
  singleKeyShortcuts: true,
  favoriteTemplates: [],
  installDismissed: false,
  brandingDefault: 'corner',
};

function loadSettings(): AppSettings {
  if (typeof localStorage === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function persistSettings(s: AppSettings): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Ignore storage errors
  }
}

interface SettingsStore extends AppSettings {
  update: (patch: Partial<AppSettings>) => void;
  toggleFavoriteTemplate: (id: string) => void;
  resetSettings: () => void;
}

function pickSettings(s: AppSettings): AppSettings {
  return {
    onboarded: s.onboarded,
    defaultCameraId: s.defaultCameraId,
    mirrorCapture: s.mirrorCapture,
    shutterSound: s.shutterSound,
    countdownTick: s.countdownTick,
    wakeLock: s.wakeLock,
    timerSeconds: s.timerSeconds,
    intervalSeconds: s.intervalSeconds,
    theme: s.theme,
    reducedMotionOverride: s.reducedMotionOverride,
    largeControls: s.largeControls,
    haptics: s.haptics,
    singleKeyShortcuts: s.singleKeyShortcuts,
    favoriteTemplates: s.favoriteTemplates,
    installDismissed: s.installDismissed,
    brandingDefault: s.brandingDefault,
  };
}

export const useSettingsStore = create<SettingsStore>((set) => ({
  ...loadSettings(),
  update: (patch) =>
    set((state) => {
      const next = { ...state, ...patch };
      persistSettings(pickSettings(next));
      return next;
    }),
  toggleFavoriteTemplate: (id) =>
    set((state) => {
      const favs = state.favoriteTemplates.includes(id)
        ? state.favoriteTemplates.filter((f) => f !== id)
        : [...state.favoriteTemplates, id];
      const next = { ...state, favoriteTemplates: favs };
      persistSettings(pickSettings(next));
      return next;
    }),
  resetSettings: () => {
    persistSettings(DEFAULT_SETTINGS);
    set(DEFAULT_SETTINGS);
  },
}));
