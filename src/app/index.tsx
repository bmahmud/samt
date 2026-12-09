import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { AlertToggles } from '../components/AlertMode';
import { Arcade, type ArcadeItem } from '../components/Arcade';
import { MoonGlyph } from '../components/MoonGlyph';
import { Screen } from '../components/Screen';
import { SkyArc } from '../components/SkyArc';
import { HIJRI_MONTHS_AR, HIJRI_MONTHS_EN, moonPhase, toArabicDigits, toHijri } from '../lib/hijri';
import {
  dayTimes,
  formatClock,
  formatCountdown,
  moment,
  PRAYERS,
  type PrayerKey,
  resolveMethod,
  METHODS,
  windowEnd,
} from '../lib/prayer';
import { type AlertFlag, sendTestAlert, useToggleAlert } from '../lib/alerts';
import { useNow } from '../lib/useNow';
import { useLocation } from '../state/location';
import { type Alert, useSettings } from '../state/settings';
import { useTheme } from '../theme/ThemeProvider';
import { F, type Palette } from '../theme/tokens';

const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export default function TimesScreen() {
  const C = useTheme();
  const s = useMemo(() => makeStyles(C), [C]);
  const { width } = useWindowDimensions();
  const { settings } = useSettings();
  const { status, coords, place } = useLocation();
  const now = useNow(1000);
  const toggleAlert = useToggleAlert();
  const h24 = settings.clock === '24h';
  const cfg = { method: settings.method, madhab: settings.madhab };

  // Recompute times only when the civil day or the config changes, not every second.
  const today = dayKey(now);
  const times = useMemo(() => {
    if (!coords) return null;
    const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(base);
    tomorrow.setDate(base.getDate() + 1);
    return {
      today: dayTimes(base, coords.lat, coords.lon, cfg),
      tomorrowFajr: dayTimes(tomorrow, coords.lat, coords.lon, cfg).fajr,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coords, today, settings.method, settings.madhab]);

  const m = times ? moment(now, times.today, times.tomorrowFajr) : null;
  const [picked, setPicked] = useState<PrayerKey | null>(null);
  const selected: PrayerKey = picked ?? m?.current ?? m?.next ?? 'fajr';

  const afterMaghrib = !!times && now >= times.today.maghrib;
  const hijri = toHijri(now, settings.hijriOffset, afterMaghrib);
  const phase = moonPhase(hijri);

  const nextInfo = m ? PRAYERS.find((p) => p.key === m.next)! : null;
  const items: ArcadeItem[] = times
    ? PRAYERS.map((p) => {
        const t = times.today[p.key];
        const c = formatClock(t, h24);
        return { key: p.key, en: p.en, ar: p.ar, time: c.time, ampm: c.ampm, past: now >= windowEnd(p.key, times.today, times.tomorrowFajr), alert: settings.alerts[p.key] };
      })
    : PRAYERS.map((p) => ({ key: p.key, en: p.en, ar: p.ar, time: '—', ampm: '', past: false, alert: settings.alerts[p.key] }));

  const clock = (d: Date) => {
    const c = formatClock(d, h24);
    return `${c.time}${c.ampm ? ' ' + c.ampm : ''}`;
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {/* Colophon: the Hijri date as an inscription */}
        <View style={s.colophon} accessible accessibilityLabel={`${hijri.day} ${HIJRI_MONTHS_EN[hijri.month - 1]} ${hijri.year} AH`}>
          {/* masthead: the name in both scripts, the moon between them */}
          <View style={s.moonRow}>
            <View style={[s.rule, { backgroundColor: C.goldDim }]} />
            <Text style={s.brand} accessibilityRole="header">
              SAMT
            </Text>
            <MoonGlyph phase={phase} size={26} />
            <Text style={s.brandAr} allowFontScaling={false}>
              سَمْت
            </Text>
            <View style={[s.rule, { backgroundColor: C.goldDim }]} />
          </View>
          <Text style={s.hijriAr} allowFontScaling={false}>
            {toArabicDigits(hijri.day)} {HIJRI_MONTHS_AR[hijri.month - 1]} {toArabicDigits(hijri.year)}
          </Text>
          <Text style={s.hijriEn}>
            {hijri.day} {HIJRI_MONTHS_EN[hijri.month - 1]} {hijri.year} <Text style={s.ah}>AH</Text>
          </Text>
          <Text style={s.civil} numberOfLines={1}>
            {WEEKDAYS[now.getDay()]} · {now.getDate()} {MONTHS[now.getMonth()]} {now.getFullYear()}
            {status === 'ready' ? ` · ${place.toUpperCase()}` : ''}
          </Text>
        </View>

        <SkyArc width={width} times={times?.today ?? null} now={now} current={m?.current ?? null} moonPhase={phase}>
          {m && nextInfo ? (
            <View style={s.countdown} accessible accessibilityLabel={`${nextInfo.en} in ${formatCountdown(m.nextAt.getTime() - now.getTime())}`}>
              <Text style={s.nextAr} allowFontScaling={false}>
                {nextInfo.ar}
              </Text>
              <Text style={s.timer} allowFontScaling={false}>
                {formatCountdown(m.nextAt.getTime() - now.getTime())}
              </Text>
              <Text style={s.until}>
                UNTIL {nextInfo.en.toUpperCase()} · {clock(m.nextAt)}
              </Text>
            </View>
          ) : (
            <Text style={s.until}>{status === 'denied' ? 'LOCATION NEEDED' : 'FINDING YOUR LOCATION…'}</Text>
          )}
        </SkyArc>

        {status === 'denied' ? (
          <View style={s.denied}>
            <Text style={s.deniedText}>Prayer times are calculated from where you are. Allow location access to see them.</Text>
            <Pressable onPress={() => Linking.openSettings()} style={({ pressed }) => [s.btn, pressed && { opacity: 0.6 }]}>
              <Text style={s.btnText}>OPEN SETTINGS</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Arcade
              width={width - 20}
              items={items}
              current={m?.current ?? null}
              next={m?.next ?? 'fajr'}
              selected={selected}
              onSelect={setPicked}
            />

            {times && m && (
              <Inscription
                s={s}
                C={C}
                prayer={selected}
                {...(selected === 'isha' && now < times.today.fajr
                  ? // Small hours: we're still in last night's Isha, which closes at Fajr.
                    { start: new Date(times.today.isha.getTime() - 86_400_000), end: times.today.fajr }
                  : { start: times.today[selected], end: windowEnd(selected, times.today, times.tomorrowFajr) })}
                now={now}
                isNow={selected === m.current}
                clock={clock}
                alert={settings.alerts[selected]}
                onToggle={(f) => toggleAlert(selected, f)}
                onTest={() => sendTestAlert(selected, settings.alerts[selected], h24)}
              />
            )}

            {times && coords && (
              <View style={s.ledger}>
                <Ledger s={s} label="SUNRISE" value={clock(times.today.sunrise)} />
                <Ledger s={s} label="MIDNIGHT" value={clock(times.today.midnight)} />
                <Ledger s={s} label="LAST THIRD" value={clock(times.today.lastThird)} />
              </View>
            )}
            {coords && (
              <Text style={s.method}>
                {METHODS.find((x) => x.key === resolveMethod(cfg, coords.lat, coords.lon))?.long} ·{' '}
                {settings.madhab === 'hanafi' ? 'Hanafi Asr' : 'Standard Asr'}
              </Text>
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

type S = ReturnType<typeof makeStyles>;

/** A panel engraved with the chosen prayer's window, and how far through it we are. */
function Inscription(props: {
  s: S;
  C: Palette;
  prayer: PrayerKey;
  start: Date;
  end: Date;
  now: Date;
  isNow: boolean;
  clock: (d: Date) => string;
  alert: Alert;
  onToggle: (f: AlertFlag) => void;
  onTest: () => void;
}) {
  const { s, C, prayer, start, end, now, isNow, clock, alert, onToggle, onTest } = props;
  const info = PRAYERS.find((p) => p.key === prayer)!;
  const total = end.getTime() - start.getTime();
  const done = Math.min(1, Math.max(0, (now.getTime() - start.getTime()) / total));
  const left = end.getTime() - now.getTime();
  const status = now < start ? 'BEGINS' : now >= end ? 'ENDED' : 'ENDS IN';

  return (
    <View style={s.inscription}>
      <View style={s.inscriptionHead}>
        <Text style={s.inscTitle}>{info.en}</Text>
        <Text style={[s.inscAr, { color: isNow ? C.turquoise : C.gold }]}>{info.ar}</Text>
      </View>
      <View style={s.track}>
        <View style={[s.trackFill, { width: `${done * 100}%`, backgroundColor: isNow ? C.turquoise : C.gold }]} />
      </View>
      <View style={s.inscRow}>
        <Text style={s.inscMeta}>{clock(start)}</Text>
        <Text style={[s.inscMeta, isNow && { color: C.turquoise }]}>
          {status === 'ENDS IN' ? `ENDS IN ${formatCountdown(left).slice(0, -3)}` : status === 'BEGINS' ? 'UPCOMING' : 'PASSED'}
        </Text>
        <Text style={s.inscMeta}>{clock(end)}</Text>
      </View>
      <Text style={s.alertLabel}>ALERT AT {info.en.toUpperCase()}</Text>
      <AlertToggles value={alert} onToggle={onToggle} onTest={onTest} />
    </View>
  );
}

function Ledger({ s, label, value }: { s: S; label: string; value: string }) {
  return (
    <View style={s.ledgerItem}>
      <Text style={s.ledgerLabel}>{label}</Text>
      <Text style={s.ledgerValue}>{value}</Text>
    </View>
  );
}

const makeStyles = (C: Palette) =>
  StyleSheet.create({
    scroll: { paddingBottom: 32 },
    colophon: { alignItems: 'center', paddingTop: 12, paddingHorizontal: 24 },
    moonRow: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'stretch' },
    brand: { fontFamily: F.display, fontSize: 15, letterSpacing: 6, color: C.bone, marginRight: -6 },
    brandAr: { fontFamily: F.arabicBold, fontSize: 20, lineHeight: 34, color: C.gold },
    rule: { flex: 1, height: StyleSheet.hairlineWidth * 2 },
    hijriAr: { fontFamily: F.arabicBold, fontSize: 24, lineHeight: 42, color: C.gold, marginTop: 4 },
    hijriEn: { fontFamily: F.display, fontSize: 18, color: C.bone, letterSpacing: 0.3 },
    ah: { fontFamily: F.mono, fontSize: 11, color: C.ash },
    civil: { fontFamily: F.mono, fontSize: 11, letterSpacing: 1.6, color: C.ash, marginTop: 8 },

    countdown: { alignItems: 'center' },
    nextAr: { fontFamily: F.arabicBold, fontSize: 26, lineHeight: 44, color: C.gold },
    timer: { fontFamily: F.mono, fontSize: 36, lineHeight: 42, color: C.bone, letterSpacing: 1 },
    until: { fontFamily: F.monoMedium, fontSize: 11, letterSpacing: 2, color: C.ash, marginTop: 4 },

    inscription: {
      marginTop: 18,
      marginHorizontal: 16,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderWidth: StyleSheet.hairlineWidth * 2,
      borderColor: C.goldDim,
      backgroundColor: C.name === 'night' ? 'rgba(18,49,64,0.35)' : 'rgba(255,255,255,0.45)',
    },
    inscriptionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    inscTitle: { fontFamily: F.display, fontSize: 20, color: C.bone },
    inscAr: { fontFamily: F.arabicBold, fontSize: 20, lineHeight: 34 },
    track: { height: 3, backgroundColor: C.goldDim, marginTop: 8 },
    trackFill: { height: 3 },
    inscRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
    alertLabel: { fontFamily: F.monoMedium, fontSize: 10, letterSpacing: 1.8, color: C.ash, marginTop: 16, marginBottom: 8 },
    inscMeta: { fontFamily: F.mono, fontSize: 12, letterSpacing: 1.2, color: C.boneMuted },

    ledger: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: 16, marginTop: 16 },
    ledgerItem: { alignItems: 'center', flex: 1 },
    ledgerLabel: { fontFamily: F.mono, fontSize: 10, letterSpacing: 1.8, color: C.ash },
    ledgerValue: { fontFamily: F.display, fontSize: 18, color: C.bone, marginTop: 4 },
    method: { fontFamily: F.mono, fontSize: 10.5, letterSpacing: 0.8, color: C.ash, textAlign: 'center', marginTop: 18, paddingHorizontal: 24 },

    denied: { alignItems: 'center', paddingHorizontal: 40, marginTop: 8 },
    deniedText: { fontFamily: F.display, fontSize: 17, lineHeight: 26, color: C.bone, textAlign: 'center' },
    btn: { marginTop: 20, borderWidth: 1, borderColor: C.gold, paddingHorizontal: 22, paddingVertical: 12 },
    btnText: { fontFamily: F.monoMedium, fontSize: 12, letterSpacing: 2.4, color: C.goldBright },
  });
