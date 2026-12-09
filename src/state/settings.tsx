import Storage from 'expo-sqlite/kv-store';
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { MadhabSetting, MethodSetting, PrayerKey } from '../lib/prayer';

export type ThemeSetting = 'auto' | 'night' | 'dawn';
/**
 * How a prayer announces itself; any combination. Banner is the base: iOS can
 * only buzz or chime as part of a visible notification. The adhan comes later.
 */
export type Alert = { banner: boolean; vibrate: boolean; tone: boolean };
export type Alerts = Record<PrayerKey, Alert>;
export const NO_ALERT: Alert = { banner: false, vibrate: false, tone: false };
export const isOn = (a: Alert) => a.banner || a.vibrate || a.tone;

/** Earlier builds stored one mode per prayer; carry those choices over. */
function migrateAlert(v: unknown): Alert {
  if (v && typeof v === 'object') return { ...NO_ALERT, ...(v as Partial<Alert>) };
  switch (v) {
    case 'silent':
      return { banner: true, vibrate: false, tone: false };
    case 'vibrate':
      return { banner: true, vibrate: true, tone: false };
    case 'tone':
      return { banner: true, vibrate: false, tone: true };
    default:
      return NO_ALERT;
  }
}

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
  alerts: { fajr: NO_ALERT, dhuhr: NO_ALERT, asr: NO_ALERT, maghrib: NO_ALERT, isha: NO_ALERT },
};

const KEY = 'samt.settings.v1';

function load(): Settings {
  try {
    const raw = Storage.getItemSync(KEY);
    if (!raw) return DEFAULTS;
    const saved = JSON.parse(raw);
    const alerts = { ...DEFAULTS.alerts };
    for (const k of Object.keys(alerts) as PrayerKey[]) alerts[k] = migrateAlert(saved.alerts?.[k]);
    return { ...DEFAULTS, ...saved, alerts };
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
