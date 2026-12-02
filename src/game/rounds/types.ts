import type { PackId } from '../content/types';
import type { Cost } from './content';

export type Zone = 'front' | 'back' | 'reserve';
export interface Slot {
  zone: Zone;
  i: number;
}
export const ZONE_SIZE: Record<Zone, number> = { front: 3, back: 3, reserve: 3 };
export const ITEM_SLOTS = 3;

export interface Fighter {
  charId: string;
  copies: number;
  slot: Slot;
  items: string[];
  joined: number;
  /** Stacks earned from their own growth, and from items that grow their wearer. */
  grown: number;
  chained: number;
}

export interface Offer {
  charId: string;
  cost: Cost;
}

export type Phase =
  | { kind: 'shop' }
  /** Pick one of three house rules before the next shop. */
  | { kind: 'rule'; offer: string[] }
  /** The crew is locked; the fight plays, then `fight_done` settles it. */
  | { kind: 'fight' }
  | { kind: 'over'; won: boolean; abandoned?: boolean };

/** What the last fight did, shown when the shop opens. */
export interface Aftermath {
  round: number;
  won: boolean;
  /** Health lost. */
  lost: number;
  ms: number;
  income: { label: string; gold: number }[];
  /** Who grew, and by how many stacks. */
  grew: { charId: string; stacks: number }[];
}

export interface RoundsRun {
  v: 1;
  id: string;
  seed: number;
  /** Factions in the shop, from the profile when the run began. The core crew is always there. */
  packs: PackId[];
  /** The round being prepared or fought, 1–12. */
  round: number;
  /** Fights at this round so far: the final boss can be retried while health lasts. */
  tries: number;
  health: number;
  gold: number;
  /** How many fighters can take the field, 3–6, and progress to the next. */
  crew: number;
  xp: number;
  fighters: Fighter[];
  bag: string[];
  offers: (Offer | null)[];
  rerolls: number;
  /** Items to choose one of, free. */
  loot: string[] | null;
  rules: string[];
  /** Wins in a row, or losses as a negative number. */
  streak: number;
  nextJoin: number;
  build: string | null;
  /** Who the player is aiming for. */
  targets: string[];
  phase: Phase;
  last: Aftermath | null;
  log: { round: number; won: boolean; lost: number; ms: number }[];
}
