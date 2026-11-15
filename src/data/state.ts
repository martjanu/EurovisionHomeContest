import { useSyncExternalStore } from 'react';

import type { Language } from '@/domain/countries';
import { buildLeaderboard } from '@/domain/scoring';
import type {
  FinalPrediction,
  FinalResult,
  LeaderboardRow,
  PlayerScore,
  Predictions,
  Profile,
  Results,
  Room,
  SemiPrediction,
  SemiResult,
  Show,
  ShowId,
} from '@/domain/types';

/** Everything the screens render from. Both backends fill the same shape. */
export type AppState = {
  hydrated: boolean;
  backend: 'demo' | 'supabase';
  me: Profile | null;
  /** null follows the device language. */
  language: Language | null;
  /** Everybody except `me`. */
  players: Profile[];
  shows: Record<ShowId, Show>;
  /** Published results, the only ones players see and scores use. */
  results: Results;
  /** What the administrator is editing. Copied into `results` on publish. */
  drafts: Results;
  /** Always has the signed-in player's predictions; other players' are added as they are loaded. */
  predictions: Record<string, Predictions>;
  /** Scores computed by the server. When absent they are computed from `predictions` on the device. */
  scores?: Record<string, PlayerScore>;
  rooms: Room[];
  /** Last failed action, shown as a dismissible banner. */
  error: string | null;
};

/** The operations a backend has to provide. Screens only ever call these. */
export type Backend = {
  init(): Promise<void>;
  signIn(name: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
  setName(name: string): Promise<void>;
  setLanguage(language: Language): Promise<void>;
  savePrediction(showId: ShowId, prediction: SemiPrediction | FinalPrediction): Promise<void>;
  /** Makes sure another player's predictions are in the state (only locked shows are readable). */
  loadPlayer(playerId: string): Promise<void>;
  createRoom(name: string, isPublic: boolean): Promise<Room | null>;
  joinRoomByCode(code: string): Promise<Room | null>;
  joinPublicRoom(roomId: string): Promise<void>;
  /** Used both for leaving (own id) and for the host removing somebody. */
  removeMember(roomId: string, playerId: string): Promise<void>;
  deleteRoom(roomId: string): Promise<void>;
  setLockTime(showId: ShowId, locksAt: string): Promise<void>;
  /** Adds the country to the show's line-up, or removes it when it is already there. */
  toggleEntry(showId: ShowId, country: string): Promise<void>;
  setEliminatedCount(showId: 'sf1' | 'sf2', count: number): Promise<void>;
  saveDraftResult(showId: ShowId, result: SemiResult | FinalResult): Promise<void>;
  /** Makes the saved draft visible to everyone; scores and leaderboards follow from it. */
  publishResult(showId: ShowId): Promise<void>;
  /** Demo only. In production the flag is set by hand in the database. */
  setDemoAdmin(isAdmin: boolean): Promise<void>;
  resetDemo(): Promise<void>;
};

export const emptyShows: Record<ShowId, Show> = {
  sf1: { id: 'sf1', kind: 'semi', locksAt: null, entries: [], eliminatedCount: 5, resultsPublished: false },
  sf2: { id: 'sf2', kind: 'semi', locksAt: null, entries: [], eliminatedCount: 5, resultsPublished: false },
  final: { id: 'final', kind: 'final', locksAt: null, entries: [], resultsPublished: false },
};

let state: AppState = {
  hydrated: false,
  backend: 'demo',
  me: null,
  language: null,
  players: [],
  shows: emptyShows,
  results: {},
  drafts: {},
  predictions: {},
  rooms: [],
  error: null,
};

const listeners = new Set<() => void>();

export function getState(): AppState {
  return state;
}

export function setState(next: AppState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export function update(patch: Partial<AppState>) {
  setState({ ...state, ...patch });
}

/** Lets a backend persist or react to every change. */
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState, getState);
}

// --- Selectors

export function isLocked(show: Show, now: number): boolean {
  return show.locksAt !== null && now >= new Date(show.locksAt).getTime();
}

/** The final opens for predictions once both semi-finals have published results. */
export function isFinalReady(shows: AppState['shows']): boolean {
  return shows.sf1.resultsPublished && shows.sf2.resultsPublished;
}

export function latestPublishedShow(shows: AppState['shows']): ShowId | undefined {
  return (['final', 'sf2', 'sf1'] as const).find((id) => shows[id].resultsPublished);
}

export function allPlayers(current: AppState): Profile[] {
  return current.me ? [current.me, ...current.players] : current.players;
}

export function leaderboardFor(current: AppState, playerIds?: string[]): LeaderboardRow[] {
  const players = allPlayers(current).filter((player) => !playerIds || playerIds.includes(player.id));
  return buildLeaderboard(players, current.predictions, current.results, current.scores);
}

export function myRooms(current: AppState): Room[] {
  const myId = current.me?.id;
  return myId ? current.rooms.filter((room) => room.memberIds.includes(myId)) : [];
}
