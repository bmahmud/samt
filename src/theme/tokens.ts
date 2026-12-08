/**
 * Samt visual language: a mihrab niche.
 *
 *  NIGHT — lapis-black wall, burnished-gold engraving, bone parchment type.
 *  DAWN  — limestone wall, lapis-ink engraving, carbon type. For daylight legibility.
 *
 * Both share one rule: turquoise is reserved for "now" — facing the Qibla,
 * or the prayer whose time it currently is.
 *
 * Key names are semantic across palettes: `gold` is "the engraving colour"
 * (gold at night, lapis at dawn); `bone` is "primary text".
 */
export type Palette = {
  name: 'night' | 'dawn';
  wall: string;
  wallHi: string;
  nicheTop: string;
  nicheBottom: string;
  face: string;
  faceHi: string;
  faceEdge: string;
  gold: string;
  goldBright: string;
  goldDim: string;
  bone: string;
  boneMuted: string;
  ash: string;
  vermilion: string;
  turquoise: string;
  turquoiseWash: string;
  kaaba: string;
  kiswah: string;
  sun: string;
  patternOpacity: number;
  vignette: number;
  statusBar: 'light' | 'dark';
};

export const NIGHT: Palette = {
  name: 'night',
  wall: '#071117',
  wallHi: '#0c1c24',
  nicheTop: '#123140',
  nicheBottom: '#081419',
  face: '#0c1d24',
  faceHi: '#163541',
  faceEdge: '#08151a',
  gold: '#c6a15a',
  goldBright: '#ebcd86',
  goldDim: 'rgba(198,161,90,0.32)',
  bone: '#efe6d2',
  boneMuted: '#a8a493',
  ash: '#7d8783',
  vermilion: '#d5683f',
  turquoise: '#4fd1bd',
  turquoiseWash: 'rgba(79,209,189,0.12)',
  kaaba: '#0a0a0a',
  kiswah: '#ebcd86',
  sun: '#f2c766',
  patternOpacity: 0.09,
  vignette: 0.55,
  statusBar: 'light',
};

export const DAWN: Palette = {
  name: 'dawn',
  wall: '#e9dfcb',
  wallHi: '#f4ede0',
  nicheTop: '#fbf7ef',
  nicheBottom: '#f0e7d6',
  face: '#f6efe1',
  faceHi: '#fffaf0',
  faceEdge: '#e4d8c1',
  gold: '#24507a',
  goldBright: '#163a5e',
  goldDim: 'rgba(36,80,122,0.26)',
  bone: '#1b2329',
  boneMuted: '#4c5659',
  ash: '#857f6f',
  vermilion: '#b4472a',
  turquoise: '#0e8574',
  turquoiseWash: 'rgba(14,133,116,0.10)',
  kaaba: '#111111',
  kiswah: '#c9a24e',
  sun: '#d9902b',
  patternOpacity: 0.1,
  vignette: 0.12,
  statusBar: 'dark',
};

export const F = {
  display: 'Marcellus_400Regular',
  arabic: 'Amiri_400Regular',
  arabicBold: 'Amiri_700Bold',
  mono: 'DMMono_400Regular',
  monoMedium: 'DMMono_500Medium',
} as const;

/** Point on a circle; `deg` is clockwise from 12 o'clock. */
export function polar(cx: number, cy: number, r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return { x: cx + r * Math.sin(a), y: cy - r * Math.cos(a) };
}

/**
 * A Persian-style pointed arch. Open at the bottom unless `closed`.
 * (x, y) is the apex bounding-box corner; `rise` is apex height above the springline.
 */
export function archPath(x: number, y: number, w: number, h: number, rise: number, closed = false) {
  const mid = x + w / 2;
  const spring = y + rise;
  const d = [
    `M ${x} ${y + h}`,
    `L ${x} ${spring}`,
    `C ${x} ${y + rise * 0.38} ${mid - w * 0.1} ${y + rise * 0.16} ${mid} ${y}`,
    `C ${mid + w * 0.1} ${y + rise * 0.16} ${x + w} ${y + rise * 0.38} ${x + w} ${spring}`,
    `L ${x + w} ${y + h}`,
  ];
  if (closed) d.push('Z');
  return d.join(' ');
}
