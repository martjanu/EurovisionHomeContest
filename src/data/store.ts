import { demoBackend } from './demo';
import { update, type Backend } from './state';
import { isSupabaseConfigured, supabaseBackend } from './supabase';

export * from './state';

/** Supabase when the project is configured in `.env`, the local demo otherwise. */
const backend: Backend = isSupabaseConfigured ? supabaseBackend : demoBackend;

/**
 * Screens fire actions without awaiting most of them, so a failure is turned into
 * `state.error` (shown as a banner) instead of an unhandled rejection.
 */
function guarded<Args extends unknown[], Result>(
  action: (...args: Args) => Promise<Result>,
  fallback: Result,
): (...args: Args) => Promise<Result> {
  return async (...args) => {
    try {
      return await action(...args);
    } catch (error) {
      update({ error: error instanceof Error ? error.message : String(error) });
      return fallback;
    }
  };
}

export const hydrate = guarded(backend.init, undefined);
export const signIn = guarded(backend.signIn, undefined);
export const signInWithGoogle = guarded(backend.signInWithGoogle, undefined);
export const signOut = guarded(backend.signOut, undefined);
export const deleteAccount = guarded(backend.deleteAccount, undefined);
export const setName = guarded(backend.setName, undefined);
export const setLanguage = guarded(backend.setLanguage, undefined);
export const savePrediction = guarded(backend.savePrediction, undefined);
export const loadPlayer = guarded(backend.loadPlayer, undefined);
export const createRoom = guarded(backend.createRoom, null);
export const joinRoomByCode = guarded(backend.joinRoomByCode, null);
export const joinPublicRoom = guarded(backend.joinPublicRoom, undefined);
export const removeMember = guarded(backend.removeMember, undefined);
export const deleteRoom = guarded(backend.deleteRoom, undefined);
export const setLockTime = guarded(backend.setLockTime, undefined);
export const toggleEntry = guarded(backend.toggleEntry, undefined);
export const setEliminatedCount = guarded(backend.setEliminatedCount, undefined);
export const saveDraftResult = guarded(backend.saveDraftResult, undefined);
export const publishResult = guarded(backend.publishResult, undefined);
export const setDemoAdmin = guarded(backend.setDemoAdmin, undefined);
export const resetDemo = guarded(backend.resetDemo, undefined);

export function dismissError() {
  update({ error: null });
}
