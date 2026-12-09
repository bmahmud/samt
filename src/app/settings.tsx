import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, Line, Path, Polygon, Rect } from 'react-native-svg';
import { AlertToggles, describeAlert } from '../components/AlertMode';
import { Screen } from '../components/Screen';
import { HIJRI_MONTHS_EN, toHijri } from '../lib/hijri';
import { ALERT_FLAGS, sendTestAlert, useToggleAlert } from '../lib/alerts';
import { autoMethod, dayTimes, formatClock, METHODS, type MethodSetting, PRAYERS } from '../lib/prayer';
import { useLocation } from '../state/location';
import { type Settings, type ThemeSetting, useSettings } from '../state/settings';
import { useTheme } from '../theme/ThemeProvider';
import { archPath, DAWN, F, NIGHT, type Palette } from '../theme/tokens';

/**
 * Settings as an instrument panel: each control is an engraved plate,
 * and every choice previews its consequence (the palette, the Asr time,
 * the Hijri date) right where you make it.
 */
export default function SettingsScreen() {
  const C = useTheme();
  const s = useMemo(() => makeStyles(C), [C]);
  const { settings, update } = useSettings();
  const toggleAlert = useToggleAlert();
  const { coords, place } = useLocation();
  const today = new Date();
  const h24 = settings.clock === '24h';

  const asrFor = (madhab: 'shafi' | 'hanafi') => {
    if (!coords) return null;
    const t = dayTimes(today, coords.lat, coords.lon, { method: settings.method, madhab }).asr;
    const c = formatClock(t, h24);
    return `${c.time}${c.ampm ? ' ' + c.ampm : ''}`;
  };
  const auto = coords ? METHODS.find((m) => m.key === autoMethod(coords.lat, coords.lon)) : null;
  const resolved = settings.method === 'auto' ? auto : METHODS.find((m) => m.key === settings.method);
  const hijri = toHijri(today, settings.hijriOffset);

  return (
    <Screen>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.titleRow}>
          <Text style={s.title}>SETTINGS</Text>
          <View style={s.titleRule} />
          <Text style={s.titleAr}>الضبط</Text>
        </View>

        <Plate s={s} label="APPEARANCE">
          <View style={s.row3}>
            {(['auto', 'night', 'dawn'] as ThemeSetting[]).map((t) => (
              <ThemeTile
                key={t}
                kind={t}
                selected={settings.theme === t}
                onPress={() => update({ theme: t })}
                s={s}
                C={C}
              />
            ))}
          </View>
          <Text style={s.hint}>
            {settings.theme === 'auto'
              ? 'Dawn from sunrise until Maghrib, Night after — following the sun where you are.'
              : settings.theme === 'night'
                ? 'Lapis and gold, always. Easy on the eyes for Fajr and Isha.'
                : 'Limestone and lapis, always. Most legible in daylight.'}
          </Text>
        </Plate>

        <Plate s={s} label="ALERTS">
          <View style={s.alertRow}>
            <View style={s.alertName} />
            <View style={s.alertCols}>
              {ALERT_FLAGS.map((m) => (
                <Text key={m.key} style={s.alertCol}>
                  {m.label}
                </Text>
              ))}
            </View>
          </View>
          {PRAYERS.map((p) => (
            <View key={p.key} style={s.alertRow}>
              <View style={s.alertName}>
                <Text style={s.alertAr} allowFontScaling={false}>
                  {p.ar}
                </Text>
                <Text style={s.alertEn}>{p.en.toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <AlertToggles compact value={settings.alerts[p.key]} onToggle={(f) => toggleAlert(p.key, f)} />
              </View>
              <Pressable
                onPress={() => sendTestAlert(p.key, settings.alerts[p.key], h24)}
                accessibilityRole="button"
                accessibilityLabel={`Test ${p.en} alert: ${describeAlert(settings.alerts[p.key])}`}
                style={({ pressed }) => [s.alertTest, pressed && { opacity: 0.5 }]}
              >
                <Svg width={9} height={10}>
                  <Polygon points="0,0 9,5 0,10" fill={C.gold} fillOpacity={settings.alerts[p.key].banner ? 1 : 0.3} />
                </Svg>
              </Pressable>
            </View>
          ))}
          <Text style={s.hint}>
            Combine freely: Banner alone is quiet; Vibrate buzzes; Tone plays the Samt chime. Vibrate and Tone always come
            with a banner. ▶ sends a test in 5 seconds — lock the phone to feel it as it will arrive. On iPhone the ring
            switch must be on to hear Tone.
          </Text>
        </Plate>

        <Plate s={s} label="CALCULATION METHOD">
          <View style={s.wrap}>
            <Chip
              s={s}
              selected={settings.method === 'auto'}
              onPress={() => update({ method: 'auto' })}
              label={auto ? `Auto · ${auto.short}` : 'Auto'}
            />
            {METHODS.map((m) => (
              <Chip
                key={m.key}
                s={s}
                selected={settings.method === m.key}
                onPress={() => update({ method: m.key as MethodSetting })}
                label={m.short}
              />
            ))}
          </View>
          {resolved && <Text style={s.hint}>{resolved.long}</Text>}
        </Plate>

        <Plate s={s} label="ASR · JURISTIC METHOD">
          <View style={s.row2}>
            <ShadowTile
              s={s}
              C={C}
              ratio={1}
              title="Standard"
              sub="Shafiʿi · Maliki · Hanbali"
              time={asrFor('shafi')}
              selected={settings.madhab === 'shafi'}
              onPress={() => update({ madhab: 'shafi' })}
            />
            <ShadowTile
              s={s}
              C={C}
              ratio={2}
              title="Hanafi"
              sub="Later Asr"
              time={asrFor('hanafi')}
              selected={settings.madhab === 'hanafi'}
              onPress={() => update({ madhab: 'hanafi' })}
            />
          </View>
          <Text style={s.hint}>Asr begins when a shadow reaches once — or twice — the length of its object.</Text>
        </Plate>

        <Plate s={s} label="HIJRI DATE ADJUSTMENT">
          <View style={s.row5}>
            {[-2, -1, 0, 1, 2].map((n) => (
              <Chip
                key={n}
                s={s}
                grow
                selected={settings.hijriOffset === n}
                onPress={() => update({ hijriOffset: n })}
                label={n === 0 ? '0' : n > 0 ? `+${n}` : `−${-n}`}
              />
            ))}
          </View>
          <Text style={s.preview}>
            {hijri.day} {HIJRI_MONTHS_EN[hijri.month - 1]} {hijri.year} AH
          </Text>
          <Text style={s.hint}>Match your local moon-sighting or masjid calendar.</Text>
        </Plate>

        <View style={s.row2}>
          <Plate s={s} label="DISTANCE" flex>
            <Segment s={s} value={settings.units} options={[['mi', 'Miles'], ['km', 'Km']]} onChange={(units) => update({ units })} />
          </Plate>
          <Plate s={s} label="CLOCK" flex>
            <Segment s={s} value={settings.clock} options={[['12h', '12h'], ['24h', '24h']]} onChange={(clock) => update({ clock })} />
          </Plate>
        </View>

        <Text style={s.footer}>
          SAMT · سمت{'\n'}
          {coords ? `${place.toUpperCase()} · ${coords.lat.toFixed(3)}, ${coords.lon.toFixed(3)}` : 'LOCATION UNAVAILABLE'}
        </Text>
      </ScrollView>
    </Screen>
  );
}

type S = ReturnType<typeof makeStyles>;

function Plate({ s, label, children, flex }: { s: S; label: string; children: React.ReactNode; flex?: boolean }) {
  return (
    <View style={[s.plate, flex && { flex: 1 }]}>
      <View style={s.plateHead}>
        <View style={s.diamond} />
        <Text style={s.plateLabel}>{label}</Text>
      </View>
      {children}
    </View>
  );
}

function Chip({ s, label, selected, onPress, grow }: { s: S; label: string; selected: boolean; onPress: () => void; grow?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [s.chip, grow && { flex: 1 }, selected && s.chipOn, pressed && { opacity: 0.6 }]}
    >
      <Text style={[s.chipText, selected && s.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

function Segment<T extends Settings['units'] | Settings['clock']>({
  s,
  value,
  options,
  onChange,
}: {
  s: S;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <View style={s.row5}>
      {options.map(([v, label]) => (
        <Chip key={v} s={s} grow label={label} selected={value === v} onPress={() => onChange(v)} />
      ))}
    </View>
  );
}

/** A miniature mihrab painted in the palette it selects. Auto is split down the middle. */
function ThemeTile({ kind, selected, onPress, s, C }: { kind: ThemeSetting; selected: boolean; onPress: () => void; s: S; C: Palette }) {
  const w = 64;
  const h = 78;
  const arch = archPath(10, 8, w - 20, h - 8, 22, true);
  const paint = (P: Palette, clip?: string) => (
    <>
      <Rect x={0} y={0} width={w} height={h} fill={P.wall} clipPath={clip} />
      <Path d={arch} fill={P.nicheTop} stroke={P.gold} strokeWidth={1.4} clipPath={clip} />
      <Rect x={w / 2 - 4} y={h - 16} width={8} height={8} fill={P.kaaba} clipPath={clip} />
      <Rect x={w / 2 - 4} y={h - 14} width={8} height={1.5} fill={P.kiswah} clipPath={clip} />
    </>
  );
  const name = kind === 'auto' ? 'Auto' : kind === 'night' ? 'Night' : 'Dawn';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${name} theme`}
      style={({ pressed }) => [s.tile, selected && s.tileOn, pressed && { opacity: 0.7 }]}
    >
      <Svg width={w} height={h}>
        <Defs>
          <ClipPath id="left">
            <Rect x={0} y={0} width={w / 2} height={h} />
          </ClipPath>
          <ClipPath id="right">
            <Rect x={w / 2} y={0} width={w / 2} height={h} />
          </ClipPath>
        </Defs>
        {kind === 'night' && paint(NIGHT)}
        {kind === 'dawn' && paint(DAWN)}
        {kind === 'auto' && (
          <>
            {paint(NIGHT, 'url(#left)')}
            {paint(DAWN, 'url(#right)')}
            <Line x1={w / 2} y1={0} x2={w / 2} y2={h} stroke={C.gold} strokeWidth={0.6} strokeOpacity={0.6} />
          </>
        )}
      </Svg>
      <Text style={[s.tileLabel, selected && { color: C.bone }]}>{name.toUpperCase()}</Text>
    </Pressable>
  );
}

/** A gnomon and its shadow — the actual definition of each Asr convention. */
function ShadowTile(props: {
  s: S;
  C: Palette;
  ratio: 1 | 2;
  title: string;
  sub: string;
  time: string | null;
  selected: boolean;
  onPress: () => void;
}) {
  const { s, C, ratio, title, sub, time, selected, onPress } = props;
  const stick = 22;
  const ground = 46;
  const x0 = 10;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [s.shadowTile, selected && s.tileOn, pressed && { opacity: 0.7 }]}
    >
      <Svg width={64} height={ground + 4}>
        <Line x1={0} y1={ground} x2={64} y2={ground} stroke={C.gold} strokeOpacity={0.5} strokeWidth={0.8} />
        <Line x1={x0} y1={ground} x2={x0} y2={ground - stick} stroke={C.bone} strokeWidth={2} />
        <Line x1={x0} y1={ground} x2={x0 + stick * ratio} y2={ground} stroke={selected ? C.goldBright : C.gold} strokeWidth={3} />
        <Polygon points={`${x0 + 34},${4} ${x0 + 38},${8} ${x0 + 34},${12} ${x0 + 30},${8}`} fill={C.sun} />
        <Line x1={x0 + 34} y1={8} x2={x0 + stick * ratio} y2={ground} stroke={C.sun} strokeOpacity={0.4} strokeWidth={0.7} strokeDasharray="2 2" />
      </Svg>
      <Text style={s.shadowTitle}>{title}</Text>
      <Text style={s.shadowSub}>{sub}</Text>
      {time && <Text style={[s.shadowTime, selected && { color: C.bone }]}>ASR {time}</Text>}
    </Pressable>
  );
}

const makeStyles = (C: Palette) => {
  const plateBg = C.name === 'night' ? 'rgba(18,49,64,0.32)' : 'rgba(255,255,255,0.5)';
  return StyleSheet.create({
    scroll: { paddingHorizontal: 16, paddingBottom: 32 },
    titleRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 10, paddingBottom: 8, paddingHorizontal: 8 },
    title: { fontFamily: F.display, fontSize: 15, letterSpacing: 8, color: C.bone },
    titleRule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: C.goldDim, marginHorizontal: 14 },
    titleAr: { fontFamily: F.arabic, fontSize: 20, lineHeight: 34, color: C.gold },

    plate: {
      marginTop: 12,
      padding: 16,
      borderWidth: StyleSheet.hairlineWidth * 2,
      borderColor: C.goldDim,
      backgroundColor: plateBg,
    },
    plateHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
    diamond: { width: 5, height: 5, backgroundColor: C.gold, transform: [{ rotate: '45deg' }] },
    plateLabel: { fontFamily: F.monoMedium, fontSize: 9.5, letterSpacing: 2.2, color: C.gold },
    hint: { fontFamily: F.display, fontSize: 13, lineHeight: 19, color: C.boneMuted, marginTop: 12 },
    preview: { fontFamily: F.display, fontSize: 17, color: C.bone, marginTop: 12 },

    alertRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
    alertName: { width: 72 },
    alertCols: { flex: 1, flexDirection: 'row', marginRight: 36 },
    alertTest: { width: 24, height: 44, alignItems: 'center', justifyContent: 'center' },
    alertCol: { flex: 1, textAlign: 'center', fontFamily: F.monoMedium, fontSize: 8.5, letterSpacing: 0.6, color: C.ash, marginBottom: -2 },
    alertAr: { fontFamily: F.arabicBold, fontSize: 17, lineHeight: 28, color: C.gold },
    alertEn: { fontFamily: F.monoMedium, fontSize: 9.5, letterSpacing: 1.2, color: C.boneMuted },
    row2: { flexDirection: 'row', gap: 12 },
    row3: { flexDirection: 'row', gap: 10 },
    row5: { flexDirection: 'row', gap: 6 },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },

    chip: {
      minHeight: 44,
      paddingHorizontal: 12,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: C.goldDim,
    },
    chipOn: { borderColor: C.goldBright, backgroundColor: C.goldDim },
    chipText: { fontFamily: F.mono, fontSize: 11, letterSpacing: 0.6, color: C.boneMuted },
    chipTextOn: { color: C.bone },

    tile: { flex: 1, alignItems: 'center', paddingVertical: 10, borderWidth: 1, borderColor: C.goldDim },
    tileOn: { borderColor: C.goldBright, backgroundColor: C.goldDim },
    tileLabel: { fontFamily: F.monoMedium, fontSize: 9.5, letterSpacing: 2, color: C.boneMuted, marginTop: 8 },

    shadowTile: { flex: 1, padding: 12, borderWidth: 1, borderColor: C.goldDim },
    shadowTitle: { fontFamily: F.display, fontSize: 17, color: C.bone, marginTop: 8 },
    shadowSub: { fontFamily: F.mono, fontSize: 9, letterSpacing: 0.6, color: C.ash, marginTop: 2 },
    shadowTime: { fontFamily: F.monoMedium, fontSize: 11, letterSpacing: 1.2, color: C.boneMuted, marginTop: 10 },

    footer: { fontFamily: F.mono, fontSize: 9, letterSpacing: 1.6, lineHeight: 16, color: C.ash, textAlign: 'center', marginTop: 28 },
  });
};
