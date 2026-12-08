import Storage from 'expo-sqlite/kv-store';
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { MadhabSetting, MethodSetting, PrayerKey } from '../lib/prayer';

export type ThemeSetting = 'auto' | 'night' | 'dawn';
/** How a prayer announces itself. The adhan itself comes later. */
export type AlertMode = 'off' | 'silent' | 'vibrate' | 'tone';
export type Alerts = Record<PrayerKey, AlertMode>;

export type Settings = {
  theme: ThemeSetting;
  method: MethodSetting;
  madhab: MadhabSetting;
  units: 'mi' | 'km';
  clock: '12h' | '24h';
  hijriOffset: number; // −2 … +2 days
  alerts: Alerts;
};

const DEFAULTS: Settings = {
  theme: 'auto',
  method: 'auto',
  madhab: 'shafi',
  units: 'mi',
  clock: '12h',
  hijriOffset: 0,
  alerts: { fajr: 'off', dhuhr: 'off', asr: 'off', maghrib: 'off', isha: 'off' },
};

const KEY = 'samt.settings.v1';

function load(): Settings {
  try {
    const raw = Storage.getItemSync(KEY);
    if (!raw) return DEFAULTS;
    const saved = JSON.parse(raw);
    return { ...DEFAULTS, ...saved, alerts: { ...DEFAULTS.alerts, ...saved.alerts } };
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
