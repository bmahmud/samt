import Storage from 'expo-sqlite/kv-store';
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { MadhabSetting, MethodSetting } from '../lib/prayer';

export type ThemeSetting = 'auto' | 'night' | 'dawn';

export type Settings = {
  theme: ThemeSetting;
  method: MethodSetting;
  madhab: MadhabSetting;
  units: 'mi' | 'km';
  clock: '12h' | '24h';
  hijriOffset: number; // −2 … +2 days
};

const DEFAULTS: Settings = {
  theme: 'auto',
  method: 'auto',
  madhab: 'shafi',
  units: 'mi',
  clock: '12h',
  hijriOffset: 0,
};

const KEY = 'samt.settings.v1';

function load(): Settings {
  try {
    const raw = Storage.getItemSync(KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

type Ctx = { settings: Settings; update: (patch: Partial<Settings>) => void };
const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  // Synchronous read so the first frame already has the right theme.
  const [settings, setSettings] = useState<Settings>(load);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        Storage.setItemSync(KEY, JSON.stringify(next));
      } catch {
        // Persisting is best-effort; the in-memory value still applies.
      }
      return next;
    });
  }, []);

  const value = useMemo(() => ({ settings, update }), [settings, update]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
