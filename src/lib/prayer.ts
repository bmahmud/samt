import {
  CalculationMethod,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PrayerTimes,
  SunnahTimes,
} from 'adhan';

export type MethodKey = Exclude<keyof typeof CalculationMethod, 'Other'>;
export type MethodSetting = 'auto' | MethodKey;
export type MadhabSetting = 'shafi' | 'hanafi';

export const METHODS: { key: MethodKey; short: string; long: string }[] = [
  { key: 'NorthAmerica', short: 'ISNA', long: 'Islamic Society of North America' },
  { key: 'MuslimWorldLeague', short: 'MWL', long: 'Muslim World League' },
  { key: 'UmmAlQura', short: 'Umm al-Qura', long: 'Umm al-Qura University, Makkah' },
  { key: 'Egyptian', short: 'Egypt', long: 'Egyptian General Authority of Survey' },
  { key: 'Karachi', short: 'Karachi', long: 'University of Islamic Sciences, Karachi' },
  { key: 'MoonsightingCommittee', short: 'Moonsighting', long: 'Moonsighting Committee Worldwide' },
  { key: 'Dubai', short: 'Dubai', long: 'Dubai (UAE)' },
  { key: 'Kuwait', short: 'Kuwait', long: 'Kuwait' },
  { key: 'Qatar', short: 'Qatar', long: 'Qatar' },
  { key: 'Singapore', short: 'Singapore', long: 'Majlis Ugama Islam Singapura' },
  { key: 'Tehran', short: 'Tehran', long: 'Institute of Geophysics, Tehran' },
  { key: 'Turkey', short: 'Diyanet', long: 'Diyanet İşleri Başkanlığı, Turkey' },
];

/** Best-guess regional convention, used when the method is "auto". */
export function autoMethod(lat: number, lon: number): MethodKey {
  const inBox = (la0: number, la1: number, lo0: number, lo1: number) =>
    lat >= la0 && lat <= la1 && lon >= lo0 && lon <= lo1;
  if (inBox(14, 75, -170, -50)) return 'NorthAmerica';
  if (inBox(16, 33, 34, 56)) return 'UmmAlQura';
  if (inBox(22, 27, 51, 57)) return 'Dubai';
  if (inBox(22, 32, 24, 36)) return 'Egyptian';
  if (inBox(35, 43, 25, 45)) return 'Turkey';
  if (inBox(25, 40, 44, 63)) return 'Tehran';
  if (inBox(5, 37, 60, 93)) return 'Karachi';
  if (inBox(-11, 7, 95, 141)) return 'Singapore';
  return 'MuslimWorldLeague';
}

export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export const PRAYERS: { key: PrayerKey; en: string; ar: string }[] = [
  { key: 'fajr', en: 'Fajr', ar: 'الفجر' },
  { key: 'dhuhr', en: 'Dhuhr', ar: 'الظهر' },
  { key: 'asr', en: 'Asr', ar: 'العصر' },
  { key: 'maghrib', en: 'Maghrib', ar: 'المغرب' },
  { key: 'isha', en: 'Isha', ar: 'العشاء' },
];

export type DayTimes = {
  date: Date;
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
  midnight: Date;
  lastThird: Date;
};

export type PrayerConfig = { method: MethodSetting; madhab: MadhabSetting };

export function resolveMethod(cfg: PrayerConfig, lat: number, lon: number): MethodKey {
  return cfg.method === 'auto' ? autoMethod(lat, lon) : cfg.method;
}

export function dayTimes(date: Date, lat: number, lon: number, cfg: PrayerConfig): DayTimes {
  const coords = new Coordinates(lat, lon);
  const params = CalculationMethod[resolveMethod(cfg, lat, lon)]();
  params.madhab = cfg.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = HighLatitudeRule.recommended(coords);
  const pt = new PrayerTimes(coords, date, params);
  const st = new SunnahTimes(pt);
  return {
    date,
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
    midnight: st.middleOfTheNight,
    lastThird: st.lastThirdOfTheNight,
  };
}

export type Moment = {
  /** The prayer whose time we are in (null between sunrise and Dhuhr). */
  current: PrayerKey | null;
  next: PrayerKey;
  nextAt: Date;
  /** Whether `next` refers to tomorrow's Fajr. */
  nextIsTomorrow: boolean;
};

/** Where `now` sits among today's times. */
export function moment(now: Date, today: DayTimes, tomorrowFajr: Date): Moment {
  const t = now.getTime();
  if (t < today.fajr.getTime()) return { current: 'isha', next: 'fajr', nextAt: today.fajr, nextIsTomorrow: false };
  if (t < today.sunrise.getTime()) return { current: 'fajr', next: 'dhuhr', nextAt: today.dhuhr, nextIsTomorrow: false };
  if (t < today.dhuhr.getTime()) return { current: null, next: 'dhuhr', nextAt: today.dhuhr, nextIsTomorrow: false };
  if (t < today.asr.getTime()) return { current: 'dhuhr', next: 'asr', nextAt: today.asr, nextIsTomorrow: false };
  if (t < today.maghrib.getTime()) return { current: 'asr', next: 'maghrib', nextAt: today.maghrib, nextIsTomorrow: false };
  if (t < today.isha.getTime()) return { current: 'maghrib', next: 'isha', nextAt: today.isha, nextIsTomorrow: false };
  return { current: 'isha', next: 'fajr', nextAt: tomorrowFajr, nextIsTomorrow: true };
}

/** When a prayer's window closes (by the common convention). */
export function windowEnd(key: PrayerKey, d: DayTimes, tomorrowFajr: Date): Date {
  switch (key) {
    case 'fajr':
      return d.sunrise;
    case 'dhuhr':
      return d.asr;
    case 'asr':
      return d.maghrib;
    case 'maghrib':
      return d.isha;
    case 'isha':
      return d.midnight.getTime() > d.isha.getTime() ? d.midnight : tomorrowFajr;
  }
}

export function formatClock(d: Date, h24: boolean) {
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  if (h24) return { time: `${String(h).padStart(2, '0')}:${m}`, ampm: '' };
  return { time: `${h % 12 === 0 ? 12 : h % 12}:${m}`, ampm: h < 12 ? 'AM' : 'PM' };
}

export function formatCountdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${hh}:${p(mm)}:${p(ss)}`;
}
