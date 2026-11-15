import type { CountryCode, FinalPrediction, Predictions, Profile, Results, Room, Show, ShowId } from '@/domain/types';

// Sample line-up for the demo mode only. The real line-up is entered by the administrator.
const SF1 = ['SE', 'EE', 'LT', 'SM', 'CY', 'NO', 'BE', 'HR', 'IS', 'PL', 'PT', 'SI', 'UA', 'NL', 'AL'];
const SF2 = ['AM', 'AU', 'AZ', 'CZ', 'DK', 'FI', 'GE', 'GR', 'IE', 'IL', 'LV', 'LU', 'MT', 'ME', 'RS'];
export const AUTO_QUALIFIERS: CountryCode[] = ['DE', 'ES', 'FR', 'GB', 'IT', 'AT'];
const SF1_ELIMINATED = ['SM', 'CY', 'BE', 'SI', 'IS'];

export const ME_ID = 'me';

const HOUR = 60 * 60 * 1000;

export type DemoData = {
  players: Profile[];
  shows: Record<ShowId, Show>;
  results: Results;
  drafts: Results;
  predictions: Record<string, Predictions>;
  rooms: Room[];
};

export function createSeed(now: number): DemoData {
  const bots: Profile[] = ['Rūta', 'Jonas', 'Eglė', 'Tomas', 'Ieva'].map((name, index) => ({
    id: `bot${index + 1}`,
    name,
    isAdmin: false,
  }));

  return {
    players: bots,
    shows: {
      sf1: {
        id: 'sf1',
        kind: 'semi',
        locksAt: new Date(now - 48 * HOUR).toISOString(),
        entries: SF1,
        eliminatedCount: 5,
        resultsPublished: true,
      },
      sf2: {
        id: 'sf2',
        kind: 'semi',
        locksAt: new Date(now + 2.25 * HOUR).toISOString(),
        entries: SF2,
        eliminatedCount: 5,
        resultsPublished: false,
      },
      final: {
        id: 'final',
        kind: 'final',
        locksAt: new Date(now + 96 * HOUR).toISOString(),
        entries: finalEntries(SF1, SF1_ELIMINATED),
        resultsPublished: false,
      },
    },
    results: { sf1: { eliminated: SF1_ELIMINATED } },
    drafts: { sf1: { eliminated: SF1_ELIMINATED } },
    predictions: {
      [ME_ID]: { sf1: { eliminated: ['SM', 'CY', 'BE', 'PL', 'AL'] } },
      bot1: { sf1: { eliminated: SF1_ELIMINATED }, sf2: { eliminated: ['AZ', 'CZ', 'GE', 'LV', 'ME'] } },
      bot2: { sf1: { eliminated: ['SM', 'CY', 'BE', 'SI', 'AL'] }, sf2: { eliminated: ['AZ', 'IE', 'GE', 'LU', 'MT'] } },
      bot3: { sf1: { eliminated: ['SM', 'IS', 'HR', 'PT', 'NL'] }, sf2: { eliminated: ['DK', 'CZ', 'RS', 'LV', 'ME'] } },
      bot4: { sf1: { eliminated: ['CY', 'BE', 'IS', 'LT', 'EE'] }, sf2: { eliminated: ['AM', 'IL', 'GE', 'LV', 'MT'] } },
      bot5: { sf1: { eliminated: ['SM', 'PL', 'UA', 'NO', 'SE'] } },
    },
    rooms: [
      {
        id: 'room1',
        name: 'Draugų kambarys',
        isPublic: false,
        code: 'DRAUGAI',
        hostId: ME_ID,
        memberIds: [ME_ID, ...bots.map((bot) => bot.id)],
      },
      {
        id: 'room2',
        name: 'Eurofanai',
        isPublic: true,
        code: 'FANAI',
        hostId: 'bot2',
        memberIds: ['bot2', 'bot3', 'bot5'],
      },
    ],
  };
}

export function finalEntries(semiEntries: CountryCode[], eliminated: CountryCode[]): CountryCode[] {
  return [...AUTO_QUALIFIERS, ...semiEntries.filter((code) => !eliminated.includes(code))];
}

/** Deterministic final prediction so demo opponents also score in the final. */
export function botFinalPrediction(entries: CountryCode[], botIndex: number): FinalPrediction {
  const step = [3, 5, 7, 11, 17][botIndex % 5];
  const order = entries.map((_, index) => entries[(index * step + botIndex) % entries.length]);
  const unique = [...new Set([...order, ...entries])];
  return { top10: unique.slice(0, 10), bottom3: unique.slice(-3) };
}
