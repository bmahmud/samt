import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path, Polygon } from 'react-native-svg';
import { ALERT_MODES } from '../lib/alerts';
import type { AlertMode } from '../state/settings';
import { useTheme } from '../theme/ThemeProvider';
import { F } from '../theme/tokens';

/**
 * Each mode is drawn from the finial diamond that crowns the mihrab:
 * off — struck through; silent — the bare outline; vibrate — lit, with a
 * tremor either side; tone — lit, with sound rippling out.
 */
export function ModeGlyph({ mode, color, size = 12 }: { mode: AlertMode; color: string; size?: number }) {
  const h = size;
  const w = size * 2.2;
  const cx = w / 2;
  const cy = h / 2;
  const r = h * 0.38;
  const diamond = `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
  const lit = mode === 'vibrate' || mode === 'tone';
  const sw = Math.max(0.9, size / 12);

  return (
    <Svg width={w} height={h}>
      <Polygon points={diamond} fill={lit ? color : 'none'} stroke={color} strokeWidth={sw} />
      {mode === 'off' && <Line x1={cx - r * 1.5} y1={cy + r * 1.2} x2={cx + r * 1.5} y2={cy - r * 1.2} stroke={color} strokeWidth={sw} />}
      {mode === 'vibrate' &&
        [-1, 1].map((d) => {
          const x = cx + d * (r + h * 0.32);
          const a = h * 0.12;
          return (
            <Path
              key={d}
              d={`M ${x} ${cy - r * 1.2} L ${x + a} ${cy - r * 0.4} L ${x - a} ${cy + r * 0.4} L ${x} ${cy + r * 1.2}`}
              fill="none"
              stroke={color}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
          );
        })}
      {mode === 'tone' &&
        [-1, 1].flatMap((d) =>
          [0.32, 0.62].map((k, i) => {
            const x = cx + d * (r + h * k);
            const rr = r * (1 + i * 0.55);
            return (
              <Path
                key={`${d}${k}`}
                d={`M ${x - d * rr * 0.35} ${cy - rr} Q ${x + d * rr * 0.45} ${cy} ${x - d * rr * 0.35} ${cy + rr}`}
                fill="none"
                stroke={color}
                strokeOpacity={i ? 0.55 : 1}
                strokeWidth={sw}
                strokeLinecap="round"
              />
            );
          }),
        )}
    </Svg>
  );
}

/** Four engraved stops: off · silent · vibrate · tone. */
export function AlertPicker({ value, onChange, compact }: { value: AlertMode; onChange: (m: AlertMode) => void; compact?: boolean }) {
  const C = useTheme();
  return (
    <View style={[styles.row, { borderColor: C.goldDim }]} accessibilityRole="radiogroup">
      {ALERT_MODES.map((m, i) => {
        const on = m.key === value;
        const color = on ? (m.key === 'off' ? C.bone : C.turquoise) : C.ash;
        return (
          <Pressable
            key={m.key}
            onPress={() => onChange(m.key)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`Alert ${m.label.toLowerCase()}`}
            style={({ pressed }) => [
              styles.stop,
              compact && styles.compact,
              i > 0 && { borderLeftWidth: StyleSheet.hairlineWidth * 2, borderColor: C.goldDim },
              on && { backgroundColor: m.key === 'off' ? C.goldDim : C.turquoiseWash },
              pressed && { opacity: 0.6 },
            ]}
          >
            <ModeGlyph mode={m.key} color={color} size={compact ? 11 : 13} />
            {!compact && <Text style={[styles.label, { color: on ? C.bone : C.ash }]}>{m.label}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth * 2 },
  stop: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 52, paddingVertical: 8 },
  compact: { minHeight: 44, paddingVertical: 4 },
  label: { fontFamily: F.monoMedium, fontSize: 9.5, letterSpacing: 1.2 },
});
