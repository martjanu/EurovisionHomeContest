import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Results, Room } from '@/domain/types';

import { AUTO_QUALIFIERS, botFinalPrediction, createSeed, ME_ID } from './seed';
import {
  getState,
  isFinalReady,
  isLocked,
  setState,
  subscribe,
  update,
  type AppState,
  type Backend,
} from './state';

/**
 * Local demo backend, used when no Supabase project is configured.
 * Everything lives on the device and the other players are sample opponents.
 */
const STORAGE_KEY = 'demo-state-v2';

function freshState(): AppState {
  return {
    hydrated: true,
    backend: 'demo',
    me: null,
    language: null,
    error: null,
    ...createSeed(Date.now()),
  };
}

function newCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
}

function addMember(roomId: string, playerId: string) {
  update({
    rooms: getState().rooms.map((room) =>
      room.id === roomId && !room.memberIds.includes(playerId)
        ? { ...room, memberIds: [...room.memberIds, playerId] }
        : room,
    ),
  });
}

export const demoBackend: Backend = {
  async init() {
    let restored: AppState | null = null;
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) restored = { ...(JSON.parse(stored) as AppState), hydrated: true, error: null };
    } catch {
      // Unreadable storage falls back to fresh demo data.
    }
    setState(restored ?? freshState());
    subscribe(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(getState())).catch(() => {});
    });
  },

  async signIn(name) {
    update({ me: { id: ME_ID, name, isAdmin: false } });
  },

  async signInWithGoogle() {
    // The demo has no accounts.
  },

  async signOut() {
    update({ me: null });
  },

  async deleteAccount() {
    setState({ ...freshState(), language: getState().language });
  },

  async resetDemo() {
    const { me, language } = getState();
    setState({ ...freshState(), me, language });
  },

  async setName(name) {
    const { me } = getState();
    if (me) update({ me: { ...me, name } });
  },

  async setLanguage(language) {
    update({ language });
  },

  async setDemoAdmin(isAdmin) {
    const { me } = getState();
    if (me) update({ me: { ...me, isAdmin } });
  },

  async savePrediction(showId, prediction) {
    const state = getState();
    if (!state.me || isLocked(state.shows[showId], Date.now())) return;
    const mine = state.predictions[state.me.id] ?? {};
    update({ predictions: { ...state.predictions, [state.me.id]: { ...mine, [showId]: prediction } } });
  },

  async loadPlayer() {
    // Every demo player is already in memory.
  },

  async createRoom(name, isPublic) {
    const state = getState();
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
  },

  async joinRoomByCode(code) {
    const state = getState();
    const room = state.rooms.find((candidate) => candidate.code === code.trim().toUpperCase());
    if (!room || !state.me) return null;
    addMember(room.id, state.me.id);
    return room;
  },

  async joinPublicRoom(roomId) {
    const state = getState();
    const room = state.rooms.find((candidate) => candidate.id === roomId);
    if (room?.isPublic && state.me) addMember(roomId, state.me.id);
  },

  async removeMember(roomId, playerId) {
    const state = getState();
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
  },

  async deleteRoom(roomId) {
    const state = getState();
    const room = state.rooms.find((candidate) => candidate.id === roomId);
    if (room && room.hostId === state.me?.id) {
      update({ rooms: state.rooms.filter((candidate) => candidate.id !== roomId) });
    }
  },

  async setLockTime(showId, locksAt) {
    const state = getState();
    if (!state.me?.isAdmin) return;
    update({ shows: { ...state.shows, [showId]: { ...state.shows[showId], locksAt } } });
  },

  // The demo keeps one flat line-up per show; republishing a semi-final rebuilds the finalists from the seed.
  async toggleEntry(showId, country) {
    const state = getState();
    if (!state.me?.isAdmin) return;
    const show = state.shows[showId];
    const entries = show.entries.includes(country)
      ? show.entries.filter((code) => code !== country)
      : [...show.entries, country];
    update({ shows: { ...state.shows, [showId]: { ...show, entries } } });
  },

  async setEliminatedCount(showId, count) {
    const state = getState();
    if (!state.me?.isAdmin) return;
    update({ shows: { ...state.shows, [showId]: { ...state.shows[showId], eliminatedCount: count } } });
  },

  async saveDraftResult(showId, result) {
    const state = getState();
    if (!state.me?.isAdmin) return;
    update({ drafts: { ...state.drafts, [showId]: result } });
  },

  async publishResult(showId) {
    const state = getState();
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
      state.players.forEach((bot, index) => {
        predictions[bot.id] = {
          ...predictions[bot.id],
          final: botFinalPrediction(shows.final.entries, index),
        };
      });
    }
    update({ shows, results, predictions });
  },
};
