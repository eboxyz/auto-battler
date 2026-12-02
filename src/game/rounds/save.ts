/** The rounds run's own save, versioned and migrated like the others (profile/save.ts). */
import { migrate, type Store } from '../profile/save';
import type { RoundsRun } from './types';

export const ROUNDS_KEY = 'taipei-battler.rounds';
export const ROUNDS_VERSION = 1;
/** `[n]` turns version n into n + 1. Add a step, and a test, whenever the saved shape changes. */
export const ROUNDS_MIGRATIONS: Parameters<typeof migrate>[2] = {};

export function loadRounds(store: Store | null): RoundsRun | null {
  let raw: string | null = null;
  try {
    raw = store?.getItem(ROUNDS_KEY) ?? null;
    if (!raw) return null;
    const d = migrate(JSON.parse(raw), ROUNDS_VERSION, ROUNDS_MIGRATIONS);
    if (!Array.isArray(d.fighters) || !Array.isArray(d.offers) || typeof d.round !== 'number' || !d.phase) throw new Error('Damaged run.');
    return d as unknown as RoundsRun;
  } catch {
    // Unreadable: kept aside rather than overwritten.
    try {
      if (raw) store!.setItem(`${ROUNDS_KEY}.broken`, raw);
      store?.removeItem(ROUNDS_KEY);
    } catch {
      /* storage unavailable */
    }
    return null;
  }
}

export function saveRounds(store: Store | null, run: RoundsRun | null) {
  try {
    if (run) store?.setItem(ROUNDS_KEY, JSON.stringify(run));
    else store?.removeItem(ROUNDS_KEY);
  } catch {
    /* storage full or unavailable: the run carries on in memory */
  }
}
