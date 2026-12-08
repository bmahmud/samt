import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

/**
 * The moon as it stands on this Hijri day. `phase` ∈ [0,1): 0 new, 0.5 full.
 * Lit limb on the right while waxing (northern-hemisphere view).
 */
export function MoonGlyph({ phase, size = 28 }: { phase: number; size?: number }) {
  const C = useTheme();
  const r = size / 2 - 1.5;
  const c = size / 2;
  const p = ((phase % 1) + 1) % 1;
  const rx = Math.abs(Math.cos(2 * Math.PI * p)) * r;
  const waxing = p < 0.5;
  const top = `${c} ${c - r}`;
  const bottom = `${c} ${c + r}`;

  // Outer limb: right half when waxing, left half when waning.
  const limb = waxing ? `M ${top} A ${r} ${r} 0 0 1 ${bottom}` : `M ${top} A ${r} ${r} 0 0 0 ${bottom}`;
  // Terminator, travelling bottom → top. sweep 0 bulges right, 1 bulges left.
  const crescent = waxing ? p < 0.25 : p > 0.75;
  const sweep = waxing ? (crescent ? 0 : 1) : crescent ? 1 : 0;
  const terminator = `A ${rx} ${r} 0 0 ${sweep} ${top}`;

  return (
    <Svg width={size} height={size} accessibilityLabel="Moon phase">
      <Circle cx={c} cy={c} r={r} fill={C.goldDim} fillOpacity={0.35} stroke={C.gold} strokeOpacity={0.5} strokeWidth={0.8} />
      {p > 0.015 && p < 0.985 && <Path d={`${limb} ${terminator} Z`} fill={C.goldBright} />}
    </Svg>
  );
}
