# Samt — Qibla Finder

*Samt* (سمت) is Arabic for "direction / bearing" — and the root of the English word **azimuth**.

## Run it
```bash
npm install
npx expo start        # scan the QR with Expo Go on your iPhone
```
The compass needs a real device (simulators have no magnetometer).

## How it works
Expo Router app with three sections, switched from a custom "sill" nav bar (`expo-router/ui` headless tabs).

- **Times** (`src/app/index.tsx`) — prayer times computed offline with [`adhan`](https://github.com/batoulapps/adhan-js).
  - *Sky arc* (`src/components/SkyArc.tsx`): the day as an astrolabe horizon — daylight dome above,
    night bowl below; each prayer sits where the sun actually is, with the countdown under the dome.
  - *Arcade* (`src/components/Arcade.tsx`): the five prayers as a row of arches; the current one's lamp is lit.
  - Hijri date (Umm al-Qura via `Intl`, arithmetic fallback; advances at Maghrib; ±2-day adjustment)
    with a moon-phase glyph.
- **Qibla** (`src/app/qibla.tsx`) — the mihrab compass: great-circle bearing (`src/lib/qibla.ts`),
  rotating astrolabe dial, turn arc, turquoise glow + haptic within ±3°.
- **Settings** (`src/app/settings.tsx`) — theme (Auto / Night / Dawn), calculation method (Auto picks a
  regional default), Asr convention (with today's Asr time for each), Hijri offset, miles/km, 12/24h.
  Persisted with `expo-sqlite/kv-store`.

Themes live in `src/theme/tokens.ts`. **Auto** switches to Dawn at sunrise and back to Night at Maghrib.

Sanity checks: Fairfax Station VA → 56.4°, London → 119.0°, Jakarta → 295.1°.

## Build for TestFlight
```bash
eas build -p ios && eas submit -p ios
```
Bundle ID is `com.bilal.samt` in `app.json` — change it if you like.
