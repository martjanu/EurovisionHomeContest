import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { Language } from '@/domain/countries';
import { buildLeaderboard } from '@/domain/scoring';
import type {
  FinalPrediction,
  FinalResult,
  LeaderboardRow,
  Predictions,
  Profile,
  Results,
  Room,
  SemiPrediction,
  SemiResult,
  Show,
  ShowId,
} from '@/domain/types';

import { AUTO_QUALIFIERS, botFinalPrediction, createSeed, ME_ID } from './seed';

/**
 * Local demo backend. Everything lives on the device so the app can be tried before Supabase is connected.
 * Actions are async on purpose: the Supabase backend will keep the same signatures.
 */
export type AppState = {
  hydrated: boolean;
  me: Profile | null;
  /** null follows the device language. */
  language: Language | null;
  bots: Profile[];
  shows: Record<ShowId, Show>;
  /** Published results, the only ones players see and scores use. */
  results: Results;
  /** What the administrator is editing. Copied into `results` on publish. */
  drafts: Results;
  predictions: Record<string, Predictions>;
  rooms: Room[];
};

const STORAGE_KEY = 'demo-state-v1';

function freshState(): AppState {
  return { hydrated: true, me: null, language: null, ...createSeed(Date.now()) };
}

let state: AppState = { ...freshState(), hydrated: false };
const listeners = new Set<() => void>();

function setState(next: AppState) {
  state = next;
  listeners.forEach((listener) => listener());
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}

function update(patch: Partial<AppState>) {
  setState({ ...state, ...patch });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}

export async function hydrate() {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    if (stored) {
      state = { ...(JSON.parse(stored) as AppState), hydrated: true };
      listeners.forEach((listener) => listener());
      return;
    }
  } catch {
    // Unreadable storage falls back to fresh demo data.
  }
  update({ hydrated: true });
}

// --- Selectors

export function isLocked(show: Show, now: number): boolean {
  return now >= new Date(show.locksAt).getTime();
}

/** The final opens for predictions once both semi-finals have published results. */
export function isFinalReady(shows: AppState['shows']): boolean {
  return shows.sf1.resultsPublished && shows.sf2.resultsPublished;
}

export function latestPublishedShow(shows: AppState['shows']): ShowId | undefined {
  return (['final', 'sf2', 'sf1'] as const).find((id) => shows[id].resultsPublished);
}

export function allPlayers(current: AppState): Profile[] {
  return current.me ? [current.me, ...current.bots] : current.bots;
}

export function leaderboardFor(current: AppState, playerIds?: string[]): LeaderboardRow[] {
  const players = allPlayers(current).filter((player) => !playerIds || playerIds.includes(player.id));
  return buildLeaderboard(players, current.predictions, current.results);
}

export function myRooms(current: AppState): Room[] {
  const myId = current.me?.id;
  return myId ? current.rooms.filter((room) => room.memberIds.includes(myId)) : [];
}

// --- Account

export async function signIn(name: string) {
  update({ me: { id: ME_ID, name, isAdmin: false } });
}

export async function signOut() {
  update({ me: null });
}

export async function deleteAccount() {
  setState({ ...freshState(), language: state.language });
}

export async function resetDemo() {
  setState({ ...freshState(), me: state.me, language: state.language });
}

export async function setName(name: string) {
  if (state.me) update({ me: { ...state.me, name } });
}

export async function setLanguage(language: Language) {
  update({ language });
}

/** Demo only. In production the flag is set by hand in the database. */
export async function setDemoAdmin(isAdmin: boolean) {
  if (state.me) update({ me: { ...state.me, isAdmin } });
}

// --- Predictions

export async function savePrediction(showId: 'sf1' | 'sf2', prediction: SemiPrediction): Promise<void>;
export async function savePrediction(showId: 'final', prediction: FinalPrediction): Promise<void>;
export async function savePrediction(showId: ShowId, prediction: SemiPrediction | FinalPrediction) {
  if (!state.me || isLocked(state.shows[showId], Date.now())) return;
  const mine = state.predictions[state.me.id] ?? {};
  update({ predictions: { ...state.predictions, [state.me.id]: { ...mine, [showId]: prediction } } });
}

// --- Rooms

function newCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
}

export async function createRoom(name: string, isPublic: boolean): Promise<Room | null> {
  if (!state.me) return null;
  const room: Room = {
    id: `room-${Date.now()}`,
    name,
    isPublic,
    code: newCode(),
    hostId: state.me.id,
    memberIds: [state.me.id],
  };
  update({ rooms: [...state.rooms, room] });
  return room;
}

function addMember(roomId: string, playerId: string) {
  update({
    rooms: state.rooms.map((room) =>
      room.id === roomId && !room.memberIds.includes(playerId)
        ? { ...room, memberIds: [...room.memberIds, playerId] }
        : room,
    ),
  });
}

export async function joinRoomByCode(code: string): Promise<Room | null> {
  const room = state.rooms.find((candidate) => candidate.code === code.trim().toUpperCase());
  if (!room || !state.me) return null;
  addMember(room.id, state.me.id);
  return room;
}

export async function joinPublicRoom(roomId: string) {
  const room = state.rooms.find((candidate) => candidate.id === roomId);
  if (room?.isPublic && state.me) addMember(roomId, state.me.id);
}

/** Used both for leaving (own id) and for the host removing somebody. */
export async function removeMember(roomId: string, playerId: string) {
  const room = state.rooms.find((candidate) => candidate.id === roomId);
  if (!room || !state.me) return;
  const allowed = playerId === state.me.id || room.hostId === state.me.id;
  if (!allowed || playerId === room.hostId) return;
  update({
    rooms: state.rooms.map((candidate) =>
      candidate.id === roomId
        ? { ...candidate, memberIds: candidate.memberIds.filter((id) => id !== playerId) }
        : candidate,
    ),
  });
}

export async function deleteRoom(roomId: string) {
  const room = state.rooms.find((candidate) => candidate.id === roomId);
  if (room && room.hostId === state.me?.id) {
    update({ rooms: state.rooms.filter((candidate) => candidate.id !== roomId) });
  }
}

// --- Administration

export async function setLockTime(showId: ShowId, locksAt: string) {
  if (!state.me?.isAdmin) return;
  update({ shows: { ...state.shows, [showId]: { ...state.shows[showId], locksAt } } });
}

export async function saveDraftResult(showId: 'sf1' | 'sf2', result: SemiResult): Promise<void>;
export async function saveDraftResult(showId: 'final', result: FinalResult): Promise<void>;
export async function saveDraftResult(showId: ShowId, result: SemiResult | FinalResult) {
  if (!state.me?.isAdmin) return;
  update({ drafts: { ...state.drafts, [showId]: result } });
}

/** Makes the saved draft visible to everyone; scores and leaderboards follow from it. */
export async function publishResult(showId: ShowId) {
  if (!state.me?.isAdmin || !state.drafts[showId]) return;
  const results: Results = { ...state.results, [showId]: state.drafts[showId] };
  const shows = { ...state.shows, [showId]: { ...state.shows[showId], resultsPublished: true } };

  const qualifiers = (['sf1', 'sf2'] as const).flatMap((id) =>
    shows[id].resultsPublished
      ? shows[id].entries.filter((code) => !results[id]?.eliminated.includes(code))
      : [],
  );
  shows.final = { ...shows.final, entries: [...AUTO_QUALIFIERS, ...qualifiers] };

  let predictions = state.predictions;
  if (showId !== 'final' && isFinalReady(shows)) {
    predictions = { ...predictions };
    state.bots.forEach((bot, index) => {
      predictions[bot.id] = {
        ...predictions[bot.id],
        final: botFinalPrediction(shows.final.entries, index),
      };
    });
  }
  update({ shows, results, predictions });
}
