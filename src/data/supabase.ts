import 'expo-sqlite/localStorage/install';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { AppState as NativeAppState, Platform } from 'react-native';

import type { Language } from '@/domain/countries';
import type { PlayerScore, Predictions, Profile, Results, Room, Show, ShowId } from '@/domain/types';

import { emptyShows, getState, update, type Backend } from './state';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(url && key);

const LANGUAGE_KEY = 'language';

let client: SupabaseClient | undefined;

function db(): SupabaseClient {
  if (!client) {
    client = createClient(url!, key!, {
      auth: {
        storage: localStorage,
        autoRefreshToken: true,
        persistSession: true,
        // On web the provider redirects back to the page with the session in the URL.
        detectSessionInUrl: Platform.OS === 'web',
      },
    });
  }
  return client;
}

/** Throws the Supabase error so the caller's banner can show it. */
function unwrap<T>(result: { data?: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

type ShowRow = {
  id: ShowId;
  kind: 'semi' | 'final';
  locks_at: string | null;
  eliminated_count: number | null;
  results_published: boolean;
};
type ResultRow = { show_id: ShowId; eliminated: string[] | null; ranking: string[] | null };
type PredictionRow = {
  user_id: string;
  show_id: ShowId;
  eliminated: string[] | null;
  top10: string[] | null;
  bottom3: string[] | null;
};
type RoomRow = { id: string; name: string; is_public: boolean; code: string; host_id: string };

function toResults(rows: ResultRow[]): Results {
  const results: Results = {};
  for (const row of rows) {
    if (row.show_id === 'final') {
      if (row.ranking) results.final = { ranking: row.ranking };
    } else if (row.eliminated) {
      results[row.show_id] = { eliminated: row.eliminated };
    }
  }
  return results;
}

function toPredictions(rows: PredictionRow[]): Record<string, Predictions> {
  const byPlayer: Record<string, Predictions> = {};
  for (const row of rows) {
    const mine = (byPlayer[row.user_id] ??= {});
    if (row.show_id === 'final') {
      if (row.top10 && row.bottom3) mine.final = { top10: row.top10, bottom3: row.bottom3 };
    } else if (row.eliminated) {
      mine[row.show_id] = { eliminated: row.eliminated };
    }
  }
  return byPlayer;
}

function toRoom(row: RoomRow, memberIds: string[]): Room {
  return {
    id: row.id,
    name: row.name,
    isPublic: row.is_public,
    code: row.code,
    hostId: row.host_id,
    memberIds,
  };
}

/** Loads everything the signed-in player may see. Row-level security decides what comes back. */
async function refresh() {
  const { data } = await db().auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) {
    update({ hydrated: true, me: null, players: [], predictions: {}, scores: {}, rooms: [], drafts: {} });
    return;
  }

  const [profiles, shows, entries, results, drafts, predictions, scores, rooms, members] = await Promise.all([
    db().from('profiles').select('id, name, is_admin').then(unwrap),
    db().from('shows').select('*').then(unwrap),
    db().from('entries').select('show_id, country').order('country').then(unwrap),
    db().from('results').select('show_id, eliminated, ranking').then(unwrap),
    db().from('draft_results').select('show_id, eliminated, ranking').then(unwrap),
    db().from('predictions').select('*').eq('user_id', userId).then(unwrap),
    db().from('scores').select('user_id, show_id, points, golden').then(unwrap),
    db().from('rooms').select('id, name, is_public, code, host_id').then(unwrap),
    db().from('room_members').select('room_id, user_id').then(unwrap),
  ]);

  const everyone: Profile[] = (profiles ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    isAdmin: row.is_admin,
  }));

  const showMap = { ...emptyShows };
  for (const row of (shows ?? []) as ShowRow[]) {
    const showEntries = (entries ?? []).filter((entry) => entry.show_id === row.id).map((entry) => entry.country);
    const base = { locksAt: row.locks_at, entries: showEntries, resultsPublished: row.results_published };
    const show: Show =
      row.id === 'final'
        ? { id: 'final', kind: 'final', ...base }
        : { id: row.id, kind: 'semi', eliminatedCount: row.eliminated_count ?? 0, ...base };
    showMap[row.id] = show;
  }

  const scoreMap: Record<string, PlayerScore> = {};
  for (const row of scores ?? []) {
    const score = (scoreMap[row.user_id] ??= { total: 0, goldenCount: 0, byShow: {} });
    score.byShow[row.show_id as ShowId] = { points: row.points, golden: row.golden };
    score.total += row.points;
    if (row.golden) score.goldenCount += 1;
  }

  update({
    hydrated: true,
    me: everyone.find((profile) => profile.id === userId) ?? null,
    players: everyone.filter((profile) => profile.id !== userId),
    shows: showMap,
    results: toResults((results ?? []) as ResultRow[]),
    drafts: toResults((drafts ?? []) as ResultRow[]),
    // Other players' predictions already loaded stay; the player's own are replaced.
    predictions: { ...getState().predictions, ...toPredictions((predictions ?? []) as PredictionRow[]) },
    scores: scoreMap,
    rooms: ((rooms ?? []) as RoomRow[]).map((row) =>
      toRoom(
        row,
        (members ?? []).filter((member) => member.room_id === row.id).map((member) => member.user_id),
      ),
    ),
  });
}

let refreshTimer: ReturnType<typeof setTimeout> | undefined;

/** Several realtime events usually arrive together; one reload covers them. */
function refreshSoon() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refresh().catch(() => {});
  }, 300);
}

function watchChanges() {
  const channel = db().channel('game');
  for (const table of ['shows', 'entries', 'results', 'scores', 'room_members']) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, refreshSoon);
  }
  channel.subscribe();
}

export const supabaseBackend: Backend = {
  async init() {
    const stored = await AsyncStorage.getItem(LANGUAGE_KEY).catch(() => null);
    update({ backend: 'supabase', language: stored === 'lt' || stored === 'en' ? stored : null });

    NativeAppState.addEventListener('change', (status) => {
      if (status === 'active') {
        db().auth.startAutoRefresh();
        refreshSoon();
      } else {
        db().auth.stopAutoRefresh();
      }
    });
    watchChanges();
    // Covers the return from a provider redirect on web and sign-outs from elsewhere.
    db().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') refreshSoon();
    });
    try {
      await refresh();
    } finally {
      // Even when offline the app has to leave the splash screen.
      update({ hydrated: true });
    }
  },

  // Guest sign-in: a real account with no email or password. Other providers can be linked to it later.
  async signIn(name) {
    unwrap(await db().auth.signInAnonymously({ options: { data: { name } } }));
    await refresh();
  },

  async signInWithGoogle() {
    if (Platform.OS === 'web') {
      // Full-page redirect; the session is picked up from the URL when the page loads again.
      const { error } = await db().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error) throw new Error(error.message);
      return;
    }

    const redirectTo = Linking.createURL('auth');
    const { data, error } = await db().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error) throw new Error(error.message);
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') return;

    // The provider returns the tokens in the URL fragment.
    const params = new URLSearchParams(result.url.split('#')[1] ?? '');
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    if (!accessToken || !refreshToken) {
      throw new Error(params.get('error_description') ?? 'Sign-in did not complete');
    }
    unwrap(await db().auth.setSession({ access_token: accessToken, refresh_token: refreshToken }));
    await refresh();
  },

  async signOut() {
    unwrap(await db().auth.signOut());
    await refresh();
  },

  async deleteAccount() {
    unwrap(await db().rpc('delete_my_account'));
    // The session is already invalid on the server; only the local copy needs clearing.
    await db().auth.signOut({ scope: 'local' });
    await refresh();
  },

  async setName(name) {
    const { me } = getState();
    if (!me) return;
    unwrap(await db().from('profiles').update({ name }).eq('id', me.id));
    update({ me: { ...me, name } });
  },

  async setLanguage(language: Language) {
    update({ language });
    await AsyncStorage.setItem(LANGUAGE_KEY, language);
  },

  async savePrediction(showId, prediction) {
    if ('eliminated' in prediction) {
      unwrap(await db().rpc('save_semi_prediction', { show: showId, picks: prediction.eliminated }));
    } else {
      unwrap(
        await db().rpc('save_final_prediction', { top: prediction.top10, bottom: prediction.bottom3 }),
      );
    }
    const { me, predictions } = getState();
    if (me) {
      update({ predictions: { ...predictions, [me.id]: { ...predictions[me.id], [showId]: prediction } } });
    }
  },

  async loadPlayer(playerId) {
    const rows = unwrap(await db().from('predictions').select('*').eq('user_id', playerId));
    const loaded = toPredictions((rows ?? []) as PredictionRow[])[playerId] ?? {};
    update({ predictions: { ...getState().predictions, [playerId]: loaded } });
  },

  async createRoom(name, isPublic) {
    const row = unwrap(await db().rpc('create_room', { room_name: name, public_room: isPublic }));
    await refresh();
    return getState().rooms.find((room) => room.id === (row as RoomRow).id) ?? null;
  },

  async joinRoomByCode(code) {
    const row = unwrap(await db().rpc('join_room_by_code', { invite_code: code })) as RoomRow | null;
    if (!row?.id) return null;
    await refresh();
    return getState().rooms.find((room) => room.id === row.id) ?? null;
  },

  async joinPublicRoom(roomId) {
    unwrap(await db().rpc('join_public_room', { room: roomId }));
    await refresh();
  },

  async removeMember(roomId, playerId) {
    unwrap(await db().from('room_members').delete().eq('room_id', roomId).eq('user_id', playerId));
    await refresh();
  },

  async deleteRoom(roomId) {
    unwrap(await db().from('rooms').delete().eq('id', roomId));
    await refresh();
  },

  async setLockTime(showId, locksAt) {
    unwrap(await db().rpc('set_lock_time', { show: showId, new_time: locksAt }));
    await refresh();
  },

  async toggleEntry(showId, country) {
    if (getState().shows[showId].entries.includes(country)) {
      unwrap(await db().from('entries').delete().eq('show_id', showId).eq('country', country));
    } else {
      // Countries added to the final by hand are the ones that skip the semi-finals.
      unwrap(
        await db()
          .from('entries')
          .insert({ show_id: showId, country, auto_qualifier: showId === 'final' }),
      );
    }
    await refresh();
  },

  async setEliminatedCount(showId, count) {
    unwrap(await db().from('shows').update({ eliminated_count: count }).eq('id', showId));
    await refresh();
  },

  async saveDraftResult(showId, result) {
    unwrap(
      await db().rpc('save_draft_result', {
        show: showId,
        new_eliminated: 'eliminated' in result ? result.eliminated : null,
        new_ranking: 'ranking' in result ? result.ranking : null,
      }),
    );
    update({ drafts: { ...getState().drafts, [showId]: result } });
  },

  async publishResult(showId) {
    unwrap(await db().rpc('publish_results', { show: showId }));
    await refresh();
  },

  async setDemoAdmin() {
    // Administrator rights come from the database, never from the app.
  },

  async resetDemo() {},
};
