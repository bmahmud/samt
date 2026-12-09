import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance as I } from 'expo-notifications';
import { useCallback, useEffect, useRef } from 'react';
import { Alert as RNAlert, AppState, Linking, Platform } from 'react-native';
import { useLocation } from '../state/location';
import { type Alert, type Alerts, isOn, NO_ALERT, useSettings } from '../state/settings';
import { dayTimes, formatClock, PRAYERS, type PrayerConfig, type PrayerKey } from './prayer';

/**
 * Per-prayer alerts as local notifications, scheduled ahead of time so they
 * fire even when the app is closed. iOS keeps at most 64 pending requests, so
 * we queue a rolling window and top it up whenever the app comes back.
 *
 * Each prayer combines Banner, Vibrate and Tone. On iOS a notification's sound
 * decides both: Tone plays our chime (the phone also buzzes if its haptics
 * setting allows); Vibrate alone plays a silent sound, which still buzzes;
 * Banner alone is quiet.
 */

const SUPPORTED = Platform.OS === 'ios' || Platform.OS === 'android';
const MAX_PENDING = 60;
const MAX_DAYS = 14;
const CHIME = 'samt_chime.wav';
const SILENCE = 'samt_silence.wav';
/**
 * Expo Go can't carry our bundled sound files (they're added at build time by
 * the config plugin), so there Tone uses the system sound and Vibrate is quiet.
 * (StoreClient also covers expo-dev-client builds; this app doesn't use one.)
 */
const HAS_CUSTOM_SOUNDS = Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

export type AlertFlag = keyof Alert;
export const ALERT_FLAGS: { key: AlertFlag; label: string }[] = [
  { key: 'banner', label: 'BANNER' },
  { key: 'vibrate', label: 'VIBRATE' },
  { key: 'tone', label: 'TONE' },
];

// While the app is open: always show the banner; play the sound when the prayer asks for one.
if (SUPPORTED) {
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      const d = n.request.content.data as Partial<Alert> | undefined;
      return {
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: !!(d?.tone || d?.vibrate),
        shouldSetBadge: false,
      };
    },
  });
}

/** Android fixes sound and vibration per channel, so each combination gets one. */
const channelId = (a: Alert) => `samt-${a.tone ? 't' : ''}${a.vibrate ? 'v' : ''}${a.tone || a.vibrate ? '' : 'b'}`;

async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  const combos: Alert[] = [
    { banner: true, vibrate: false, tone: false },
    { banner: true, vibrate: true, tone: false },
    { banner: true, vibrate: false, tone: true },
    { banner: true, vibrate: true, tone: true },
  ];
  for (const a of combos) {
    await Notifications.setNotificationChannelAsync(channelId(a), {
      name: `Prayer alerts · ${['Banner', a.vibrate && 'Vibrate', a.tone && 'Tone'].filter(Boolean).join(' + ')}`,
      importance: a.tone || a.vibrate ? I.HIGH : I.DEFAULT,
      sound: a.tone ? (HAS_CUSTOM_SOUNDS ? CHIME : 'default') : null,
      enableVibrate: a.vibrate,
      vibrationPattern: a.vibrate ? [0, 400, 200, 400] : null,
    });
  }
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
  RNAlert.alert('Notifications are off', 'Allow notifications for Samt in Settings to be alerted at prayer times.', [
    { text: 'Not now', style: 'cancel' },
    { text: 'Open Settings', onPress: () => Linking.openSettings() },
  ]);
  return false;
}

function sound(a: Alert): Notifications.NotificationContentInput['sound'] {
  if (a.tone) return HAS_CUSTOM_SOUNDS ? CHIME : 'default';
  if (a.vibrate) return HAS_CUSTOM_SOUNDS ? SILENCE : false;
  return false;
}

function content(key: PrayerKey, a: Alert, at: Date, h24: boolean): Notifications.NotificationContentInput {
  const p = PRAYERS.find((x) => x.key === key)!;
  const c = formatClock(at, h24);
  return {
    title: `${p.en} · ${p.ar}`,
    body: `It is time for ${p.en} — ${c.time}${c.ampm ? ' ' + c.ampm : ''}`,
    data: { prayer: key, ...a },
    threadIdentifier: 'prayer-times',
    sound: sound(a),
    interruptionLevel: 'active',
  };
}

const TEST_ID = 'samt-test';

async function reschedule(lat: number, lon: number, cfg: PrayerConfig, alerts: Alerts, h24: boolean) {
  // Clear the queue, but leave a pending test alert alone.
  for (const n of await Notifications.getAllScheduledNotificationsAsync()) {
    if (n.identifier !== TEST_ID) await Notifications.cancelScheduledNotificationAsync(n.identifier);
  }
  const on = PRAYERS.filter((p) => isOn(alerts[p.key]));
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
      const a = alerts[p.key];
      await Notifications.scheduleNotificationAsync({
        content: content(p.key, a, at, h24),
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: channelId(a) },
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

/**
 * Toggle one part of a prayer's alert. Vibrate and Tone ride on a banner, so
 * switching either on also turns Banner on, and switching Banner off silences
 * the prayer entirely. Turning anything on asks for permission first.
 */
export function useToggleAlert() {
  const { settings, update } = useSettings();
  return useCallback(
    async (key: PrayerKey, flag: AlertFlag) => {
      const cur = settings.alerts[key];
      let next: Alert = { ...cur, [flag]: !cur[flag] };
      if (flag !== 'banner' && next[flag]) next.banner = true;
      if (flag === 'banner' && !next.banner) next = NO_ALERT;
      if (isOn(next) && !isOn(cur) && SUPPORTED && !(await ensurePermission())) return;
      update({ alerts: { ...settings.alerts, [key]: next } });
    },
    [settings.alerts, update],
  );
}

/** Fire this prayer's alert in a few seconds, so you can hear and feel it. Lock the phone to see it as it will arrive. */
export async function sendTestAlert(key: PrayerKey, a: Alert, h24: boolean) {
  if (!SUPPORTED || !isOn(a) || !(await ensurePermission())) return;
  await Notifications.scheduleNotificationAsync({
    identifier: TEST_ID,
    content: { ...content(key, a, new Date(), h24), body: 'Test alert — this is how the prayer time will arrive.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: channelId(a) },
  });
}
