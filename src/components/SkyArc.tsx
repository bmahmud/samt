import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, Polygon, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import type { DayTimes, PrayerKey } from '../lib/prayer';
import { useTheme } from '../theme/ThemeProvider';
import { F } from '../theme/tokens';
import { MoonGlyph } from './MoonGlyph';

const DAY_MS = 86_400_000;

type Props = {
  width: number;
  times: DayTimes | null;
  now: Date;
  current: PrayerKey | null;
  moonPhase: number;
  /** Rendered inside the dome (the countdown). */
  children?: React.ReactNode;
};

/**
 * The day drawn as an astrolabe horizon: daylight is the dome above the
 * horizon line (sunrise → Maghrib), night is the shallow bowl beneath it
 * (Maghrib → next sunrise). Each time sits where the sun actually is.
 */
export function SkyArc({ width, times, now, current, moonPhase, children }: Props) {
  const C = useTheme();
  const margin = 46;
  const cx = width / 2;
  const rx = cx - margin;
  const ry = Math.min(rx * 0.82, 150); // dome height
  const nry = 46; // night bowl depth
  const horizon = ry + 34;
  const height = horizon + nry + 34;

  const dayPoint = (f: number) => {
    const th = Math.PI * (1 - f);
    return { x: cx + rx * Math.cos(th), y: horizon - ry * Math.sin(th) };
  };
  const nightPoint = (f: number) => {
    const th = -Math.PI * f;
    return { x: cx + rx * Math.cos(th), y: horizon - nry * Math.sin(th) };
  };

  let marks: React.ReactNode = null;
  let body: React.ReactNode = null;
  let traversed: React.ReactNode = null;
  let moonAt: { x: number; y: number } | null = null;

  if (times) {
    const sr = times.sunrise.getTime();
    const ss = times.maghrib.getTime();
    const dayLen = ss - sr;
    const nightLen = DAY_MS - dayLen;
    const place = (t: number) => {
      if (t >= sr && t <= ss) return { ...dayPoint((t - sr) / dayLen), day: true };
      const rel = (((t - ss) % DAY_MS) + DAY_MS) % DAY_MS;
      return { ...nightPoint(Math.min(1, rel / nightLen)), day: false };
    };

    type Mark = { key: string; label: string; t: number; prayer?: PrayerKey; anchor?: 'start' | 'middle' | 'end' };
    const list: Mark[] = [
      { key: 'sunrise', label: 'SUNRISE', t: sr },
      { key: 'dhuhr', label: 'DHUHR', t: times.dhuhr.getTime(), prayer: 'dhuhr' },
      { key: 'asr', label: 'ASR', t: times.asr.getTime(), prayer: 'asr' },
      { key: 'maghrib', label: 'MAGHRIB', t: ss, prayer: 'maghrib' },
      { key: 'isha', label: 'ISHA', t: times.isha.getTime(), prayer: 'isha' },
      { key: 'midnight', label: 'MIDNIGHT', t: times.midnight.getTime() },
      { key: 'third', label: 'LAST ⅓', t: times.lastThird.getTime() },
      { key: 'fajr', label: 'FAJR', t: times.fajr.getTime(), prayer: 'fajr' },
    ];

    marks = list.map((m) => {
      const p = place(m.t);
      const isNow = m.prayer != null && m.prayer === current;
      const color = isNow ? C.turquoise : m.prayer ? C.goldBright : C.gold;
      const s = m.prayer ? 4.2 : 2.6;
      let lx = p.x;
      let ly: number;
      let anchor = m.anchor ?? 'middle';
      if (m.key === 'sunrise') {
        // horizon labels sit on the line, outside the orbit
        lx = 4;
        ly = horizon - 7;
        anchor = 'start';
      } else if (m.key === 'maghrib') {
        lx = width - 4;
        ly = horizon - 7;
        anchor = 'end';
      } else if (p.day) {
        // push the label outward from the dome
        const dx = p.x - cx;
        const dy = p.y - horizon;
        const len = Math.hypot(dx / rx, dy / ry) || 1;
        lx = p.x + (dx / rx / len) * 16;
        ly = p.y + (dy / ry / len) * 16 + 3;
        anchor = Math.abs(dx) < rx * 0.25 ? 'middle' : dx > 0 ? 'start' : 'end';
      } else {
        ly = p.y + 15;
      }
      return (
        <G key={m.key}>
          {m.prayer ? (
            <Polygon
              points={`${p.x},${p.y - s} ${p.x + s},${p.y} ${p.x},${p.y + s} ${p.x - s},${p.y}`}
              fill={isNow ? C.turquoise : C.wall}
              stroke={color}
              strokeWidth={1.2}
            />
          ) : (
            <Circle cx={p.x} cy={p.y} r={s} fill={C.wall} stroke={color} strokeWidth={1} />
          )}
          <SvgText
            x={lx}
            y={ly}
            fill={isNow ? C.turquoise : m.prayer ? C.boneMuted : C.ash}
            fontFamily={F.mono}
            fontSize={8.5}
            letterSpacing={1}
            textAnchor={anchor}
          >
            {m.label}
          </SvgText>
        </G>
      );
    });

    const n = place(now.getTime());
    traversed = n.day ? (
      <Path
        d={`M ${cx - rx} ${horizon} A ${rx} ${ry} 0 0 1 ${n.x} ${n.y}`}
        stroke={C.gold}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
      />
    ) : (
      <Path
        d={`M ${cx + rx} ${horizon} A ${rx} ${nry} 0 0 1 ${n.x} ${n.y}`}
        stroke={C.gold}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
      />
    );
    if (n.day) {
      body = (
        <G>
          <Circle cx={n.x} cy={n.y} r={26} fill="url(#sunGlow)" />
          <Circle cx={n.x} cy={n.y} r={8} fill={C.sun} />
        </G>
      );
    } else {
      // The moon itself is an RN overlay (below) so it can reuse MoonGlyph.
      body = <Circle cx={n.x} cy={n.y} r={20} fill="url(#moonGlow)" />;
      moonAt = n;
    }
  }

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={C.sun} stopOpacity={0.55} />
            <Stop offset="1" stopColor={C.sun} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={C.goldBright} stopOpacity={0.35} />
            <Stop offset="1" stopColor={C.goldBright} stopOpacity={0} />
          </RadialGradient>
        </Defs>

        {/* night bowl, lightly shaded */}
        <Path
          d={`M ${cx + rx} ${horizon} A ${rx} ${nry} 0 0 1 ${cx - rx} ${horizon} Z`}
          fill={C.gold}
          fillOpacity={0.06}
        />
        {/* the whole orbit, engraved faintly */}
        <Path
          d={`M ${cx - rx} ${horizon} A ${rx} ${ry} 0 0 1 ${cx + rx} ${horizon}`}
          stroke={C.gold}
          strokeOpacity={0.45}
          strokeWidth={1}
          strokeDasharray="2 4"
          fill="none"
        />
        <Path
          d={`M ${cx + rx} ${horizon} A ${rx} ${nry} 0 0 1 ${cx - rx} ${horizon}`}
          stroke={C.gold}
          strokeOpacity={0.45}
          strokeWidth={1}
          strokeDasharray="2 4"
          fill="none"
        />
        {/* almucantar rings: faint concentric altitude lines inside the dome */}
        {[0.33, 0.66].map((k) => (
          <Path
            key={k}
            d={`M ${cx - rx * k} ${horizon} A ${rx * k} ${ry * k} 0 0 1 ${cx + rx * k} ${horizon}`}
            stroke={C.gold}
            strokeOpacity={0.12}
            strokeWidth={0.8}
            fill="none"
          />
        ))}
        {/* horizon */}
        <Line x1={8} y1={horizon} x2={width - 8} y2={horizon} stroke={C.gold} strokeWidth={1} />
        <Line x1={cx} y1={horizon - ry - 6} x2={cx} y2={horizon + nry + 4} stroke={C.gold} strokeOpacity={0.12} strokeWidth={0.8} />
        {traversed}
        {marks}
        {body}
      </Svg>

      {times && moonAt && (
        <View pointerEvents="none" style={[styles.abs, { left: moonAt.x - 9, top: moonAt.y - 9 }]}>
          <MoonGlyph phase={moonPhase} size={18} />
        </View>
      )}

      <View pointerEvents="box-none" style={[styles.dome, { top: horizon - ry * 0.78, height: ry * 0.78 - 6 }]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  dome: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'flex-end' },
});
