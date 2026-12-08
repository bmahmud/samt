import * as Location from 'expo-location';
import React, { createContext, useContext, useEffect, useState } from 'react';

export type LocationStatus = 'loading' | 'denied' | 'ready' | 'error';

type Ctx = {
  status: LocationStatus;
  coords: { lat: number; lon: number } | null;
  place: string;
};

const LocationContext = createContext<Ctx>({ status: 'loading', coords: null, place: 'Locating…' });

/** One GPS fix shared by every screen (prayer times and Qibla both need it). */
export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Ctx>({ status: 'loading', coords: null, place: 'Locating…' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          if (!cancelled) setState((s) => ({ ...s, status: 'denied' }));
          return;
        }
        const pos =
          (await Location.getLastKnownPositionAsync()) ??
          (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
        if (cancelled) return;
        const { latitude: lat, longitude: lon } = pos.coords;
        setState({ status: 'ready', coords: { lat, lon }, place: `${lat.toFixed(3)}, ${lon.toFixed(3)}` });

        Location.reverseGeocodeAsync({ latitude: lat, longitude: lon })
          .then(([p]) => {
            const name = p && [p.city ?? p.subregion, p.region].filter(Boolean).join(', ');
            if (!cancelled && name) setState((s) => ({ ...s, place: name }));
          })
          .catch(() => {});
      } catch {
        if (!cancelled) setState((s) => ({ ...s, status: 'error' }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return <LocationContext.Provider value={state}>{children}</LocationContext.Provider>;
}

export const useLocation = () => useContext(LocationContext);
