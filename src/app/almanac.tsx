import React, { useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Polygon } from 'react-native-svg';
import { MoonGlyph } from '../components/MoonGlyph';
import { Screen } from '../components/Screen';
import { HIJRI_MONTHS_AR, HIJRI_MONTHS_EN, moonPhase, toArabicDigits, toHijri, type HijriDate } from '../lib/hijri';
import { dayTimes, type DayTimes, formatClock, METHODS, PRAYERS, resolveMethod } from '../lib/prayer';
import { useNow } from '../lib/useNow';
import { useLocation } from '../state/location';
import { useSettings } from '../state/settings';
import { useTheme } from '../theme/ThemeProvider';
import { F, type Palette } from '../theme/tokens';

const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const SPANS = [30, 60] as const;

type Row = { key: string; date: Date; hijri: HijriDate; times: DayTimes; isToday: boolean; isFriday: boolean };
type Section = { key: string; hijri: HijriDate; data: Row[] };

/**
 * The almanac as a zīj — the astronomers' handbook of tables from which the
 * muwaqqit read the hours of prayer. Days are grouped under illuminated rubrics
 * for each Hijri month; Fridays carry a mark; today's line is lit.
 */
export default function AlmanacScreen() {
  const C = useTheme();
  const s = useMemo(() => makeStyles(C), [C]);
  const { settings } = useSettings();
  const { coords, place, status } = useLocation();
  const now = useNow(60_000);
  const [span, setSpan] = useState<(typeof SPANS)[number]>(30);
  const h24 = settings.clock === '24h';
  const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;

  const sections = useMemo<Section[]>(() => {
    if (!coords) return [];
    const cfg = { method: settings.method, madhab: settings.madhab };
    const out: Section[] = [];
    for (let i = 0; i < span; i++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      // The civil day's daytime Hijri date (the Islamic day turns at the previous Maghrib).
      const hijri = toHijri(date, settings.hijriOffset);
      const row: Row = {
        key: String(i),
        date,
        hijri,
        times: dayTimes(date, coords.lat, coords.lon, cfg),
        isToday: i === 0,
        isFriday: date.getDay() === 5,
      };
      const last = out[out.length - 1];
      if (last && last.hijri.month === hijri.month && last.hijri.year === hijri.year) last.data.push(row);
      else out.push({ key: `${hijri.year}-${hijri.month}`, hijri, data: [row] });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coords, todayKey, span, settings.method, settings.madhab, settings.hijriOffset]);

  const fmt = (d: Date) => formatClock(d, h24).time;
  const method = coords ? METHODS.find((m) => m.key === resolveMethod(settings, coords.lat, coords.lon))?.short : '';

  return (
    <Screen>
      <View style={s.head}>
        <View style={s.titleRow}>
          <View>
            <Text style={s.titleAr} allowFontScaling={false}>
              التقويم
            </Text>
            <Text style={s.title}>Almanac</Text>
          </View>
          <View style={s.spans}>
            {SPANS.map((n) => (
              <Pressable
                key={n}
                onPress={() => setSpan(n)}
                accessibilityRole="button"
                accessibilityState={{ selected: span === n }}
                style={[s.span, span === n && { borderColor: C.gold, backgroundColor: C.turquoiseWash }]}
              >
                <Text style={[s.spanText, span === n && { color: C.goldBright }]}>{n} DAYS</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Text style={s.sub} numberOfLines={1}>
          {status === 'ready' ? `${place.toUpperCase()} · ` : ''}
          {method?.toUpperCase()} · {settings.madhab === 'hanafi' ? 'HANAFI' : 'STANDARD'} ASR
        </Text>

        {/* column heads, engraved once and kept above the scrolling table */}
        <View style={s.colHead}>
          <View style={s.dateCol} />
          {PRAYERS.map((p) => (
            <View key={p.key} style={s.cell}>
              <Text style={s.colAr} allowFontScaling={false}>
                {p.ar}
              </Text>
              <Text style={s.colEn}>{p.en.toUpperCase()}</Text>
            </View>
          ))}
        </View>
        <View style={[s.doubleRule, { borderColor: C.gold }]} />
      </View>

      {!coords ? (
        <Text style={s.empty}>{status === 'denied' ? 'Allow location access to see the almanac.' : 'Finding your location…'}</Text>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(r) => r.key}
          stickySectionHeadersEnabled
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.list}
          renderSectionHeader={({ section }) => <Rubric s={s} C={C} hijri={section.hijri} />}
          renderItem={({ item }) => <DayRow s={s} C={C} row={item} fmt={fmt} />}
        />
      )}
    </Screen>
  );
}

type S = ReturnType<typeof makeStyles>;

/** A month rubric: crescent between rules, the month's name in both scripts. */
function Rubric({ s, C, hijri }: { s: S; C: Palette; hijri: HijriDate }) {
  return (
    <View style={[s.rubric, { backgroundColor: C.wall }]}>
      <View style={[s.rubricRule, { backgroundColor: C.goldDim }]} />
      <MoonGlyph phase={moonPhase({ ...hijri, day: 3 })} size={14} />
      <Text style={s.rubricAr} allowFontScaling={false}>
        {HIJRI_MONTHS_AR[hijri.month - 1]} {toArabicDigits(hijri.year)}
      </Text>
      <Text style={s.rubricEn}>
        {HIJRI_MONTHS_EN[hijri.month - 1].toUpperCase()} {hijri.year}
      </Text>
      <View style={[s.rubricRule, { backgroundColor: C.goldDim }]} />
    </View>
  );
}

function DayRow({ s, C, row, fmt }: { s: S; C: Palette; row: Row; fmt: (d: Date) => string }) {
  const { date, hijri, times, isToday, isFriday } = row;
  const accent = isToday ? C.turquoise : isFriday ? C.goldBright : C.bone;
  return (
    <View
      style={[s.row, isToday && { backgroundColor: C.turquoiseWash, borderColor: C.turquoise }, isFriday && !isToday && s.friday]}
      accessible
      accessibilityLabel={`${WD[date.getDay()]} ${date.getDate()} ${MON[date.getMonth()]}${isToday ? ', today' : ''}. ${PRAYERS.map((p) => `${p.en} ${fmt(times[p.key])}`).join(', ')}`}
    >
      <View style={s.dateCol}>
        <View style={s.dateTop}>
          <Text style={[s.wd, { color: isToday ? C.turquoise : isFriday ? C.gold : C.ash }]}>
            {isToday ? 'TODAY' : WD[date.getDay()]}
          </Text>
        </View>
        <View style={s.dateBottom}>
          <Text style={[s.dnum, { color: accent }]}>{date.getDate()}</Text>
          <Text style={s.hday} allowFontScaling={false}>
            {toArabicDigits(hijri.day)}
          </Text>
        </View>
        {date.getDate() === 1 || row.key === '0' ? <Text style={s.mon}>{MON[date.getMonth()]}</Text> : null}
      </View>
      {PRAYERS.map((p) => (
        <View key={p.key} style={s.cell}>
          <Text style={[s.time, isToday && { color: C.bone }]} allowFontScaling={false}>
            {fmt(times[p.key])}
          </Text>
        </View>
      ))}
      {isToday && <Lamp C={C} />}
      {isFriday && !isToday && <Text style={s.jumuah}>JUMUʿAH</Text>}
    </View>
  );
}

/** The lamp from the arcade, hung at the head of today's line. */
function Lamp({ C }: { C: Palette }) {
  return (
    <Svg width={10} height={14} style={{ position: 'absolute', left: 2, top: 4 }}>
      <Line x1={5} y1={0} x2={5} y2={6} stroke={C.turquoise} strokeWidth={0.8} />
      <Polygon points="5,6 8,9.5 5,13 2,9.5" fill={C.turquoise} />
    </Svg>
  );
}

const makeStyles = (C: Palette) =>
  StyleSheet.create({
    head: { paddingHorizontal: 16, paddingTop: 12 },
    titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
    titleAr: { fontFamily: F.arabicBold, fontSize: 22, lineHeight: 36, color: C.gold },
    title: { fontFamily: F.display, fontSize: 28, lineHeight: 32, color: C.bone },
    spans: { flexDirection: 'row', gap: 6, marginBottom: 4 },
    span: { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: C.goldDim, paddingHorizontal: 10, paddingVertical: 7 },
    spanText: { fontFamily: F.monoMedium, fontSize: 10.5, letterSpacing: 1.4, color: C.ash },
    sub: { fontFamily: F.mono, fontSize: 10.5, letterSpacing: 1.2, color: C.ash, marginTop: 8 },

    colHead: { flexDirection: 'row', marginTop: 16, paddingBottom: 6 },
    colAr: { fontFamily: F.arabicBold, fontSize: 15, lineHeight: 26, color: C.gold },
    colEn: { fontFamily: F.monoMedium, fontSize: 9, letterSpacing: 0.8, color: C.boneMuted },
    doubleRule: { borderTopWidth: 1.5, borderBottomWidth: StyleSheet.hairlineWidth, height: 4, opacity: 0.8 },

    list: { paddingHorizontal: 16, paddingBottom: 32 },
    rubric: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 14, paddingBottom: 8 },
    rubricRule: { flex: 1, height: StyleSheet.hairlineWidth * 2 },
    rubricAr: { fontFamily: F.arabicBold, fontSize: 16, lineHeight: 28, color: C.gold },
    rubricEn: { fontFamily: F.monoMedium, fontSize: 10, letterSpacing: 1.6, color: C.boneMuted },

    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 52,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: C.goldDim,
      borderWidth: 0,
    },
    friday: { backgroundColor: C.name === 'night' ? 'rgba(198,161,90,0.07)' : 'rgba(36,80,122,0.06)' },
    dateCol: { width: 62, paddingLeft: 12 },
    dateTop: { flexDirection: 'row' },
    dateBottom: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
    wd: { fontFamily: F.monoMedium, fontSize: 9.5, letterSpacing: 1.2 },
    dnum: { fontFamily: F.display, fontSize: 20, lineHeight: 24 },
    hday: { fontFamily: F.arabic, fontSize: 13, color: C.gold },
    mon: { fontFamily: F.mono, fontSize: 8.5, letterSpacing: 1, color: C.ash },
    cell: { flex: 1, alignItems: 'center' },
    time: { fontFamily: F.mono, fontSize: 14, color: C.boneMuted, letterSpacing: -0.2 },
    jumuah: {
      position: 'absolute',
      right: 0,
      bottom: 2,
      fontFamily: F.mono,
      fontSize: 7.5,
      letterSpacing: 1.2,
      color: C.gold,
      opacity: 0.8,
    },

    empty: { fontFamily: F.display, fontSize: 17, color: C.bone, textAlign: 'center', marginTop: 40, paddingHorizontal: 40 },
  });
