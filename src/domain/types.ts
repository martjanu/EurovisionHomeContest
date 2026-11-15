export type ShowId = 'sf1' | 'sf2' | 'final';
export type CountryCode = string;

export type SemiShow = {
  id: 'sf1' | 'sf2';
  kind: 'semi';
  /** ISO timestamp after which predictions are closed; null while it is not scheduled. */
  locksAt: string | null;
  entries: CountryCode[];
  /** How many countries are eliminated, which is also how many a player must pick. */
  eliminatedCount: number;
  resultsPublished: boolean;
};

export type FinalShow = {
  id: 'final';
  kind: 'final';
  locksAt: string | null;
  /** Auto-qualifiers plus semi-final qualifiers, filled in as semi-final results are published. */
  entries: CountryCode[];
  resultsPublished: boolean;
};

export type Show = SemiShow | FinalShow;

export type SemiPrediction = { eliminated: CountryCode[] };
export type FinalPrediction = { top10: CountryCode[]; bottom3: CountryCode[] };

export type SemiResult = { eliminated: CountryCode[] };
/** Full final ranking, first place first. */
export type FinalResult = { ranking: CountryCode[] };

export type Predictions = {
  sf1?: SemiPrediction;
  sf2?: SemiPrediction;
  final?: FinalPrediction;
};

export type Results = {
  sf1?: SemiResult;
  sf2?: SemiResult;
  final?: FinalResult;
};

export type Profile = {
  id: string;
  name: string;
  isAdmin: boolean;
};

export type Room = {
  id: string;
  name: string;
  isPublic: boolean;
  /** Invite code used to join a private room. */
  code: string;
  hostId: string;
  memberIds: string[];
};

export type ShowScore = {
  points: number;
  /** True when every eliminated country of a semi-final was guessed. */
  golden: boolean;
};

export type PlayerScore = {
  total: number;
  goldenCount: number;
  byShow: Partial<Record<ShowId, ShowScore>>;
};

export type LeaderboardRow = {
  profile: Profile;
  score: PlayerScore;
  /** Players with equal totals share a rank. */
  rank: number;
};
