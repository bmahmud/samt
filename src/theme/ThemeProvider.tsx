import React, { createContext, useContext, useMemo } from 'react';
import { useNow } from '../lib/useNow';
import { dayTimes } from '../lib/prayer';
import { useLocation } from '../state/location';
import { useSettings } from '../state/settings';
import { DAWN, NIGHT, type Palette } from './tokens';

const ThemeContext = createContext<Palette>(NIGHT);

/**
 * Picks the palette. In "auto", Dawn runs from sunrise to Maghrib at the
 * user's location (falling back to 06:00–18:00 before we have a fix).
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { settings } = useSettings();
  const { coords } = useLocation();
  const now = useNow(60_000); // re-evaluate each minute

  const palette = useMemo(() => {
    if (settings.theme === 'night') return NIGHT;
    if (settings.theme === 'dawn') return DAWN;
    if (coords) {
      const t = dayTimes(now, coords.lat, coords.lon, { method: settings.method, madhab: settings.madhab });
      return now >= t.sunrise && now < t.maghrib ? DAWN : NIGHT;
    }
    const h = now.getHours();
    return h >= 6 && h < 18 ? DAWN : NIGHT;
  }, [settings.theme, settings.method, settings.madhab, coords, now]);

  return <ThemeContext.Provider value={palette}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
