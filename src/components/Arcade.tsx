import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Polygon } from 'react-native-svg';
import type { PrayerKey } from '../lib/prayer';
import type { AlertMode } from '../state/settings';
import { ModeGlyph } from './AlertMode';
import { useTheme } from '../theme/ThemeProvider';
import { archPath, F } from '../theme/tokens';

export type ArcadeItem = {
  key: PrayerKey;
  en: string;
  ar: string;
  time: string;
  ampm: string;
  past: boolean;
  alert: AlertMode;
};

type Props = {
  width: number;
  items: ArcadeItem[];
  current: PrayerKey | null;
  next: PrayerKey;
  selected: PrayerKey;
  onSelect: (k: PrayerKey) => void;
};

/**
 * The five prayers as a riwaq — a colonnade of arches. The prayer whose time
 * it is has its lamp lit; the next one waits with an unlit lamp; the ones that
 * have passed recede.
 */
export function Arcade({ width, items, current, next, selected, onSelect }: Props) {
  const C = useTheme();
  const gap = 4;
  const w = (width - gap * 4) / 5;
  const h = Math.round(w * 1.9);
  const rise = w * 0.56;

  return (
    <View style={[styles.row, { width, gap }]}>
      {items.map((it) => {
        const isNow = it.key === current;
        const isNext = it.key === next;
        const isSel = it.key === selected;
        const stroke = isNow ? C.turquoise : isNext ? C.goldBright : C.gold;
        const outline = archPath(1, 4, w - 2, h - 5, rise, true);
        const inner = archPath(5, 10, w - 10, h - 14, rise - 4, true);
        const dim = it.past && !isNow;

        return (
          <Pressable
            key={it.key}
            onPress={() => onSelect(it.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSel }}
            accessibilityLabel={`${it.en}, ${it.time} ${it.ampm}${isNow ? ', current prayer' : isNext ? ', next prayer' : ''}`}
            style={({ pressed }) => [{ width: w, height: h + 12, opacity: dim ? 0.5 : 1 }, pressed && { opacity: 0.7 }]}
          >
            <Svg width={w} height={h + 12} style={StyleSheet.absoluteFill}>
              <Path d={outline} fill={isNow ? C.turquoiseWash : C.nicheTop} fillOpacity={isNow ? 1 : 0.55} />
              <Path d={outline} fill="none" stroke={stroke} strokeWidth={isNow ? 1.6 : 1.1} />
              <Path d={inner} fill="none" stroke={stroke} strokeOpacity={0.35} strokeWidth={0.6} />
              {/* finial */}
              <Polygon points={`${w / 2},0 ${w / 2 + 3},4 ${w / 2},8 ${w / 2 - 3},4`} fill={stroke} />
              {/* hanging lamp */}
              {(isNow || isNext) && (
                <>
                  <Line x1={w / 2} y1={12} x2={w / 2} y2={rise * 0.62} stroke={stroke} strokeWidth={0.7} />
                  <Circle
                    cx={w / 2}
                    cy={rise * 0.62 + 3.5}
                    r={3.5}
                    fill={isNow ? C.turquoise : 'none'}
                    stroke={stroke}
                    strokeWidth={0.9}
                  />
                  {isNow && <Circle cx={w / 2} cy={rise * 0.62 + 3.5} r={9} fill={C.turquoise} fillOpacity={0.18} />}
                </>
              )}
              {/* selection: a sill under the chosen arch */}
              {isSel && <Line x1={4} y1={h + 8} x2={w - 4} y2={h + 8} stroke={stroke} strokeWidth={2} strokeLinecap="round" />}
            </Svg>

            <View style={[styles.content, { paddingTop: rise * 0.62 + 10, height: h }]}>
              <Text style={[styles.ar, { color: isNow ? C.turquoise : C.gold }]} allowFontScaling={false}>
                {it.ar}
              </Text>
              <Text style={[styles.time, { color: C.bone }]} allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit>
                {it.time}
              </Text>
              {!!it.ampm && <Text style={[styles.ampm, { color: C.ash }]}>{it.ampm}</Text>}
              <View style={styles.glyph}>
                {it.alert !== 'off' && <ModeGlyph mode={it.alert} color={isNow ? C.turquoise : C.gold} size={9} />}
              </View>
              <Text style={[styles.en, { color: isNow ? C.turquoise : C.boneMuted }]} allowFontScaling={false}>
                {it.en.toUpperCase()}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'center' },
  content: { alignItems: 'center', justifyContent: 'flex-start', paddingHorizontal: 5 },
  ar: { fontFamily: F.arabicBold, fontSize: 18, lineHeight: 30 },
  time: { fontFamily: F.display, fontSize: 22, lineHeight: 27, marginTop: 1 },
  ampm: { fontFamily: F.monoMedium, fontSize: 10, letterSpacing: 1, lineHeight: 13 },
  glyph: { height: 10, marginTop: 'auto', marginBottom: 3 },
  en: { fontFamily: F.monoMedium, fontSize: 9.5, letterSpacing: 0.8, marginBottom: 10 },
});
