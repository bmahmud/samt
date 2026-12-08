import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance as I } from 'expo-notifications';
import { useCallback, useEffect, useRef } from 'react';
import { Alert, AppState, Linking, Platform } from 'react-native';
import { useLocation } from '../state/location';
import { type AlertMode, type Alerts, useSettings } from '../state/settings';
import { dayTimes, formatClock, PRAYERS, type PrayerConfig, type PrayerKey } from './prayer';

/**
 * Per-prayer alerts as local notifications, scheduled ahead of time so they
 * fire even when the app is closed. iOS keeps at most 64 pending requests, so
 * we queue a rolling window and top it up whenever the app comes back.
 */

const SUPPORTED = Platform.OS === 'ios' || Platform.OS === 'android';
const MAX_PENDING = 60;
const MAX_DAYS = 14;
/** iOS has no vibrate-only option; a silent custom sound still triggers the haptic. */
const SILENCE = 'samt_silence.wav';
/**
 * Expo Go can't carry our bundled sound files (they're added at build time by
 * the config plugin), so there Vibrate falls back to a silent banner.
 * (StoreClient also covers expo-dev-client builds; this app doesn't use one.)
 */
const HAS_CUSTOM_SOUNDS = Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

export const ALERT_MODES: { key: AlertMode; label: string }[] = [
  { key: 'off', label: 'OFF' },
  { key: 'silent', label: 'SILENT' },
  { key: 'vibrate', label: 'VIBRATE' },
  { key: 'tone', label: 'TONE' },
];

// Shown while the app is open: banner always, sound only when the prayer asks for it.
if (SUPPORTED) {
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      const mode = n.request.content.data?.mode as AlertMode | undefined;
      return {
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: mode === 'tone' || mode === 'vibrate',
        shouldSetBadge: false,
      };
    },
  });
}

/** Android fixes sound and vibration per channel, so each mode gets one. */
async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('prayer-tone', {
    name: 'Prayer alerts · Tone',
    importance: I.HIGH,
    sound: 'default',
    enableVibrate: true,
    vibrationPattern: [0, 250, 200, 250],
  });
  await Notifications.setNotificationChannelAsync('prayer-vibrate', {
    name: 'Prayer alerts · Vibrate',
    importance: I.HIGH,
    sound: null,
    enableVibrate: true,
    vibrationPattern: [0, 400, 200, 400],
  });
  await Notifications.setNotificationChannelAsync('prayer-silent', {
    name: 'Prayer alerts · Silent',
    importance: I.DEFAULT,
    sound: null,
    enableVibrate: false,
  });
}

/** Ask once; if the user said no before, offer the way to Settings. */
export async function ensurePermission(): Promise<boolean> {
  if (!SUPPORTED) return false;
  await ensureChannels();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (current.canAskAgain) {
    const asked = await Notifications.requestPermissionsAsync();
    if (asked.granted) return true;
  }
  Alert.alert('Notifications are off', 'Allow notifications for Samt in Settings to be alerted at prayer times.', [
    { text: 'Not now', style: 'cancel' },
    { text: 'Open Settings', onPress: () => Linking.openSettings() },
  ]);
  return false;
}

function content(key: PrayerKey, mode: AlertMode, at: Date, h24: boolean): Notifications.NotificationContentInput {
  const p = PRAYERS.find((x) => x.key === key)!;
  const c = formatClock(at, h24);
  return {
    title: `${p.en} · ${p.ar}`,
    body: `It is time for ${p.en} — ${c.time}${c.ampm ? ' ' + c.ampm : ''}`,
    data: { prayer: key, mode },
    threadIdentifier: 'prayer-times',
    sound: mode === 'tone' ? 'default' : mode === 'vibrate' && HAS_CUSTOM_SOUNDS ? SILENCE : false,
    interruptionLevel: 'active',
  };
}

async function reschedule(lat: number, lon: number, cfg: PrayerConfig, alerts: Alerts, h24: boolean) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const on = PRAYERS.filter((p) => alerts[p.key] !== 'off');
  if (!on.length) return;

  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  await ensureChannels();

  const now = Date.now();
  const days = Math.min(MAX_DAYS, Math.floor(MAX_PENDING / on.length));
  const start = new Date();
  for (let i = 0; i < days; i++) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const t = dayTimes(date, lat, lon, cfg);
    for (const p of on) {
      const at = t[p.key];
      if (at.getTime() <= now + 5_000) continue;
      const mode = alerts[p.key];
      await Notifications.scheduleNotificationAsync({
        content: content(p.key, mode, at, h24),
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: `prayer-${mode}` },
      });
    }
  }
}

/** Mounted once at the root: keeps the queue in step with settings, place and time. */
export function useAlertScheduler() {
  const { settings } = useSettings();
  const { coords } = useLocation();
  const { method, madhab, alerts, clock } = settings;
  const running = useRef<Promise<void>>(Promise.resolve());

  const run = useCallback(() => {
    if (!SUPPORTED || !coords) return;
    // Serialise runs so a cancel never interleaves with another run's schedule calls.
    running.current = running.current
      .then(() => reschedule(coords.lat, coords.lon, { method, madhab }, alerts, clock === '24h'))
      .catch(() => {});
  }, [coords, method, madhab, alerts, clock]);

  useEffect(run, [run]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => sub.remove();
  }, [run]);
}

/** Setter used by the UI: turning a prayer on asks for permission first. */
export function useSetAlert() {
  const { settings, update } = useSettings();
  return useCallback(
    async (key: PrayerKey, mode: AlertMode) => {
      if (mode !== 'off' && SUPPORTED && !(await ensurePermission())) return;
      update({ alerts: { ...settings.alerts, [key]: mode } });
    },
    [settings.alerts, update],
  );
}
