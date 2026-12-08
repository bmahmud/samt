/**
 * Gregorian → Hijri.
 * Prefers the Umm al-Qura calendar from Intl (when the JS engine ships it),
 * falling back to the arithmetic (tabular / "Kuwaiti") calendar.
 * A user offset of ±N days accounts for local moon-sighting.
 */

export type HijriDate = { day: number; month: number; year: number }; // month 1..12

export const HIJRI_MONTHS_EN = [
  'Muharram',
  'Safar',
  'Rabiʿ al-Awwal',
  'Rabiʿ al-Akhir',
  'Jumada al-Ula',
  'Jumada al-Akhirah',
  'Rajab',
  'Shaʿban',
  'Ramadan',
  'Shawwal',
  'Dhu al-Qaʿdah',
  'Dhu al-Hijjah',
];

export const HIJRI_MONTHS_AR = [
  'محرّم',
  'صفر',
  'ربيع الأول',
  'ربيع الآخر',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوّال',
  'ذو القعدة',
  'ذو الحجة',
];

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const toArabicDigits = (n: number | string) =>
  String(n).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]);

let intlFormatter: Intl.DateTimeFormat | null | undefined;
function getIntl(): Intl.DateTimeFormat | null {
  if (intlFormatter !== undefined) return intlFormatter;
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const probe = parseIntl(f, new Date(2026, 11, 7, 12));
    // Engines without the calendar silently fall back to Gregorian; reject that.
    intlFormatter = probe && probe.year > 1400 && probe.year < 1600 ? f : null;
  } catch {
    intlFormatter = null;
  }
  return intlFormatter;
}

function parseIntl(f: Intl.DateTimeFormat, d: Date): HijriDate | null {
  if (typeof f.formatToParts !== 'function') return null;
  const parts = f.formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const h = { day: get('day'), month: get('month'), year: get('year') };
  return Number.isFinite(h.day) && Number.isFinite(h.month) && Number.isFinite(h.year) ? h : null;
}

/** Arithmetic Islamic calendar (civil epoch). Accurate to ±1 day vs. observation. */
export function tabularHijri(date: Date): HijriDate {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const int = Math.trunc;
  const jd =
    int((1461 * (y + 4800 + int((m - 14) / 12))) / 4) +
    int((367 * (m - 2 - 12 * int((m - 14) / 12))) / 12) -
    int((3 * int((y + 4900 + int((m - 14) / 12)) / 100)) / 4) +
    d -
    32075;
  let l = jd - 1948440 + 10632;
  const n = int((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = int((10985 - l) / 5316) * int((50 * l) / 17719) + int(l / 5670) * int((43 * l) / 15238);
  l = l - int((30 - j) / 15) * int((17719 * j) / 50) - int(j / 16) * int((15238 * j) / 43) + 29;
  const month = int((24 * l) / 709);
  const day = l - int((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { day, month, year };
}

/**
 * Hijri date for a civil date. `afterMaghrib` advances one day, since the
 * Islamic day begins at sunset.
 */
export function toHijri(date: Date, offsetDays = 0, afterMaghrib = false): HijriDate {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  d.setDate(d.getDate() + offsetDays + (afterMaghrib ? 1 : 0));
  const f = getIntl();
  return (f && parseIntl(f, d)) || tabularHijri(d);
}

/** Moon phase in [0, 1): 0 = new, 0.5 = full — approximated from the Hijri day. */
export const moonPhase = (h: HijriDate) => ((h.day - 1) % 29.53) / 29.53;
