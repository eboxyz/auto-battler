/**
 * Local saves (docs/design.md §8): the profile and the active run are stored separately, each
 * versioned. Loading migrates old versions forward one step at a time; anything unreadable (bad
 * JSON, a version from a newer build, a failed migration) is set aside under a `.broken` key rather
 * than crashing the game or being silently overwritten.
 *
 * The store is injected so tests can use a plain object; the app passes `localStorage`.
 */
import { LEADERS } from '../content/leaders';
import type { RunState } from '../run/types';
import { newProfile, type Profile } from './profile';

export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const PROFILE_KEY = 'taipei-battler.profile';
export const RUN_KEY = 'taipei-battler.run';

export const PROFILE_VERSION = 1;
export const RUN_VERSION = 3;

type Migration = (old: Record<string, unknown>) => Record<string, unknown>;
/**
 * `MIGRATIONS[n]` turns version n into version n + 1. Add a step whenever a saved shape changes,
 * bump the version, and add a test that loads a save of the old shape.
 */
export const PROFILE_MIGRATIONS: Record<number, Migration> = {};
export const RUN_MIGRATIONS: Record<number, Migration> = {
  // v2 (endless mode): runs can keep going after Tian-dong and record their actions for replay.
  // Older runs have no history, so they can't be verified for the leaderboard.
  1: (d) => ({ ...d, endless: false, history: null }),
  // v3 (faction bonuses, team plans): fights already recorded were fought without the bonuses, so
  // their results would no longer match a replay. The run carries on; it just can't be verified.
  2: (d) => ({ ...d, plan: null, targets: [], history: null }),
};

export function migrate(raw: unknown, version: number, steps: Record<number, Migration>): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') throw new Error('Not a save.');
  let data = raw as Record<string, unknown>;
  let v = data.v;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) throw new Error('No version.');
  if (v > version) throw new Error(`Saved by a newer version (${v}).`);
  while (v < version) {
    const step = steps[v];
    if (!step) throw new Error(`No migration from version ${v}.`);
    data = { ...step(data), v: v + 1 };
    v++;
  }
  return data;
}

/** Light shape checks: enough to refuse something that would crash the screens. */
function looksLikeRun(d: Record<string, unknown>): d is Record<string, unknown> & RunState {
  return typeof d.id === 'string' && typeof d.seed === 'number' && typeof d.leader === 'string' && !!LEADERS[d.leader as string] && Array.isArray(d.recruits) && Array.isArray(d.map) && !!d.phase && typeof d.phase === 'object';
}
function looksLikeProfile(d: Record<string, unknown>): d is Record<string, unknown> & Profile {
  return typeof d.rep === 'number' && !!d.unlocked && !!d.journal && !!d.records && Array.isArray(d.recorded);
}

function setAside(store: Store, key: string, raw: string) {
  try {
    store.setItem(`${key}.broken`, raw);
    store.removeItem(key);
  } catch {
    /* storage full or unavailable: leave it */
  }
}

export interface Loaded<T> {
  value: T;
  /** Why a stored save couldn't be used, when one was set aside. */
  problem?: string;
}

export function loadProfile(store: Store | null): Loaded<Profile> {
  const raw = safeGet(store, PROFILE_KEY);
  if (raw === null) return { value: newProfile() };
  try {
    const d = migrate(JSON.parse(raw), PROFILE_VERSION, PROFILE_MIGRATIONS);
    if (!looksLikeProfile(d)) throw new Error('Damaged profile.');
    // Fields added within a version get defaults, so small additions don't need a migration.
    const base = newProfile();
    return { value: { ...base, ...d, records: { ...base.records, ...d.records }, journal: { ...base.journal, ...d.journal } } };
  } catch (e) {
    setAside(store!, PROFILE_KEY, raw);
    return { value: newProfile(), problem: e instanceof Error ? e.message : String(e) };
  }
}

export function loadRun(store: Store | null): Loaded<RunState | null> {
  const raw = safeGet(store, RUN_KEY);
  if (raw === null) return { value: null };
  try {
    const d = migrate(JSON.parse(raw), RUN_VERSION, RUN_MIGRATIONS);
    if (!looksLikeRun(d)) throw new Error('Damaged run.');
    return { value: d };
  } catch (e) {
    setAside(store!, RUN_KEY, raw);
    return { value: null, problem: e instanceof Error ? e.message : String(e) };
  }
}

/** Returns false when the store refused (private mode, quota): the game carries on in memory. */
export function saveProfile(store: Store | null, p: Profile): boolean {
  return safeSet(store, PROFILE_KEY, JSON.stringify(p));
}
export function saveRun(store: Store | null, run: RunState): boolean {
  return safeSet(store, RUN_KEY, JSON.stringify(run));
}
export function clearRun(store: Store | null) {
  try {
    store?.removeItem(RUN_KEY);
  } catch {
    /* unavailable */
  }
}

function safeGet(store: Store | null, key: string): string | null {
  try {
    return store?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function safeSet(store: Store | null, key: string, value: string): boolean {
  try {
    if (!store) return false;
    store.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** The browser's storage, or null where it's blocked. */
export function browserStore(): Store | null {
  try {
    const s = globalThis.localStorage;
    const probe = `${PROFILE_KEY}.probe`;
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}
