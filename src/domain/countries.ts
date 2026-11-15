import type { CountryCode } from './types';

export type Language = 'lt' | 'en';

// ISO 3166-1 alpha-2 codes of countries that take part in the contest.
const names: Record<CountryCode, Record<Language, string>> = {
  AL: { lt: 'Albanija', en: 'Albania' },
  AM: { lt: 'Armėnija', en: 'Armenia' },
  AT: { lt: 'Austrija', en: 'Austria' },
  AU: { lt: 'Australija', en: 'Australia' },
  AZ: { lt: 'Azerbaidžanas', en: 'Azerbaijan' },
  BE: { lt: 'Belgija', en: 'Belgium' },
  BG: { lt: 'Bulgarija', en: 'Bulgaria' },
  CH: { lt: 'Šveicarija', en: 'Switzerland' },
  CY: { lt: 'Kipras', en: 'Cyprus' },
  CZ: { lt: 'Čekija', en: 'Czechia' },
  DE: { lt: 'Vokietija', en: 'Germany' },
  DK: { lt: 'Danija', en: 'Denmark' },
  EE: { lt: 'Estija', en: 'Estonia' },
  ES: { lt: 'Ispanija', en: 'Spain' },
  FI: { lt: 'Suomija', en: 'Finland' },
  FR: { lt: 'Prancūzija', en: 'France' },
  GB: { lt: 'Jungtinė Karalystė', en: 'United Kingdom' },
  GE: { lt: 'Sakartvelas', en: 'Georgia' },
  GR: { lt: 'Graikija', en: 'Greece' },
  HR: { lt: 'Kroatija', en: 'Croatia' },
  IE: { lt: 'Airija', en: 'Ireland' },
  IL: { lt: 'Izraelis', en: 'Israel' },
  IS: { lt: 'Islandija', en: 'Iceland' },
  IT: { lt: 'Italija', en: 'Italy' },
  LT: { lt: 'Lietuva', en: 'Lithuania' },
  LU: { lt: 'Liuksemburgas', en: 'Luxembourg' },
  LV: { lt: 'Latvija', en: 'Latvia' },
  MD: { lt: 'Moldova', en: 'Moldova' },
  ME: { lt: 'Juodkalnija', en: 'Montenegro' },
  MT: { lt: 'Malta', en: 'Malta' },
  NL: { lt: 'Nyderlandai', en: 'Netherlands' },
  NO: { lt: 'Norvegija', en: 'Norway' },
  PL: { lt: 'Lenkija', en: 'Poland' },
  PT: { lt: 'Portugalija', en: 'Portugal' },
  RO: { lt: 'Rumunija', en: 'Romania' },
  RS: { lt: 'Serbija', en: 'Serbia' },
  SE: { lt: 'Švedija', en: 'Sweden' },
  SI: { lt: 'Slovėnija', en: 'Slovenia' },
  SM: { lt: 'San Marinas', en: 'San Marino' },
  UA: { lt: 'Ukraina', en: 'Ukraine' },
};

export const countryCodes: CountryCode[] = Object.keys(names);

export function countryName(code: CountryCode, language: Language): string {
  return names[code]?.[language] ?? code;
}

/** Flag emoji built from the two regional indicator letters of the country code. */
export function countryFlag(code: CountryCode): string {
  return [...code.toUpperCase()]
    .map((letter) => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65))
    .join('');
}
