import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path, Polygon } from 'react-native-svg';
import { ALERT_FLAGS, type AlertFlag } from '../lib/alerts';
import { type Alert, isOn } from '../state/settings';
import { useTheme } from '../theme/ThemeProvider';
import { F } from '../theme/tokens';

/**
 * An alert drawn from the finial diamond that crowns the mihrab:
 * struck through when off, a bare outline for a banner, lit when it makes
 * itself felt — a tremor either side for vibrate, ripples beyond for tone.
 */
export function AlertGlyph({ alert, color, size = 12 }: { alert: Alert; color: string; size?: number }) {
  const h = size;
  const r = h * 0.38;
  const zig = alert.vibrate ? h * 0.32 : 0;
  const waves = alert.tone ? h * 0.75 : 0;
  const half = r + Math.max(zig + h * 0.2, waves + (alert.vibrate ? h * 0.3 : 0), h * 0.5);
  const w = half * 2;
  const cx = w / 2;
  const cy = h / 2;
  const lit = alert.vibrate || alert.tone;
  const sw = Math.max(0.9, size / 12);
  const diamond = `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;

  return (
    <Svg width={w} height={h}>
      <Polygon points={diamond} fill={lit ? color : 'none'} stroke={color} strokeWidth={sw} />
      {!isOn(alert) && <Line x1={cx - r * 1.5} y1={cy + r * 1.2} x2={cx + r * 1.5} y2={cy - r * 1.2} stroke={color} strokeWidth={sw} />}
      {alert.vibrate &&
        [-1, 1].map((d) => {
          const x = cx + d * (r + h * 0.32);
          const a = h * 0.12;
          return (
            <Path
              key={`v${d}`}
              d={`M ${x} ${cy - r * 1.2} L ${x + a} ${cy - r * 0.4} L ${x - a} ${cy + r * 0.4} L ${x} ${cy + r * 1.2}`}
              fill="none"
              stroke={color}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
          );
        })}
      {alert.tone &&
        [-1, 1].flatMap((d) =>
          [0, 1].map((i) => {
            const x = cx + d * (r + (alert.vibrate ? h * 0.62 : h * 0.32) + i * h * 0.3);
            const rr = r * (1 + i * 0.55);
            return (
              <Path
                key={`t${d}${i}`}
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

const ONLY: Record<AlertFlag, Alert> = {
  banner: { banner: true, vibrate: false, tone: false },
  vibrate: { banner: false, vibrate: true, tone: false },
  tone: { banner: false, vibrate: false, tone: true },
};

export const describeAlert = (a: Alert) =>
  isOn(a) ? ALERT_FLAGS.filter((f) => a[f.key]).map((f) => f.label[0] + f.label.slice(1).toLowerCase()).join(' + ') : 'Off';

/**
 * Three switches that combine freely. Vibrate and Tone bring the banner with
 * them; switching the banner off silences the prayer.
 */
export function AlertToggles({
  value,
  onToggle,
  onTest,
  compact,
}: {
  value: Alert;
  onToggle: (f: AlertFlag) => void;
  onTest?: () => void;
  compact?: boolean;
}) {
  const C = useTheme();
  return (
    <View>
      <View style={[styles.row, { borderColor: C.goldDim }]}>
        {ALERT_FLAGS.map((f, i) => {
          const on = value[f.key];
          const color = on ? C.turquoise : C.ash;
          return (
            <Pressable
              key={f.key}
              onPress={() => onToggle(f.key)}
              accessibilityRole="switch"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${f.label.toLowerCase()} alert`}
              style={({ pressed }) => [
                styles.stop,
                compact && styles.compact,
                i > 0 && { borderLeftWidth: StyleSheet.hairlineWidth * 2, borderColor: C.goldDim },
                on && { backgroundColor: C.turquoiseWash },
                pressed && { opacity: 0.6 },
              ]}
            >
              <AlertGlyph alert={ONLY[f.key]} color={color} size={compact ? 11 : 13} />
              {!compact && <Text style={[styles.label, { color: on ? C.bone : C.ash }]}>{f.label}</Text>}
              {/* a small lamp marks each switch that is on */}
              <View style={[styles.pip, { backgroundColor: on ? C.turquoise : 'transparent', borderColor: on ? C.turquoise : C.goldDim }]} />
            </Pressable>
          );
        })}
      </View>
      {onTest && (
        <View style={styles.testRow}>
          <Text style={[styles.summary, { color: isOn(value) ? C.bone : C.ash }]}>{describeAlert(value).toUpperCase()}</Text>
          <Pressable
            onPress={onTest}
            disabled={!isOn(value)}
            accessibilityRole="button"
            accessibilityLabel="Send a test alert in five seconds"
            style={({ pressed }) => [styles.test, { borderColor: C.gold, opacity: isOn(value) ? (pressed ? 0.6 : 1) : 0.35 }]}
          >
            <Svg width={8} height={9}>
              <Polygon points="0,0 8,4.5 0,9" fill={C.goldBright} />
            </Svg>
            <Text style={[styles.testText, { color: C.goldBright }]}>TEST</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth * 2 },
  stop: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 60, paddingVertical: 8 },
  compact: { minHeight: 44, paddingVertical: 4, gap: 4 },
  label: { fontFamily: F.monoMedium, fontSize: 10, letterSpacing: 1.2 },
  pip: { width: 5, height: 5, borderWidth: 1, transform: [{ rotate: '45deg' }] },
  testRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  summary: { fontFamily: F.monoMedium, fontSize: 10.5, letterSpacing: 1.4 },
  test: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, paddingHorizontal: 14, minHeight: 40 },
  testText: { fontFamily: F.monoMedium, fontSize: 11, letterSpacing: 2 },
});
