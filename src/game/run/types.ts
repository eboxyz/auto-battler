/**
 * The active run (docs/design.md §2, §4, §6). Plain JSON so it can be saved and migrated; every
 * random draw is re-derived from `seed` (see rng.ts), so no generator state is stored.
 */
import type { EncounterDef } from '../content/encounters';
import type { Level, PackId } from '../content/types';
import type { Action } from './run';

export type Zone = 'front' | 'back' | 'reserve';
export interface Slot {
  zone: Zone;
  i: number;
}
/** Three front and three back slots, at most five filled; two reserve slots. */
export const ZONE_SIZE: Record<Zone, number> = { front: 3, back: 3, reserve: 2 };
export const MAX_DEPLOYED = 5;

export interface Recruit {
  charId: string;
  /** Total copies owned: level 2 at three, level 3 at six. */
  copies: number;
  /** Gold spent on this recruit, for resale. */
  invested: number;
  /** Stable order: when the recruit joined. */
  joined: number;
  slot: Slot;
  item?: string;
  /** Joined through Drop-In: shops never offer more copies. */
  dropIn?: boolean;
}

export type NodeKind = 'opening' | 'fight' | 'event' | 'elite' | 'market' | 'boss';

export interface MapNode {
  /** e.g. `c1s1b`: chapter, step, option. */
  id: string;
  /** 1–2 for the campaign, 3+ in endless mode. */
  chapter: number;
  step: number;
  kind: NodeKind;
  /** A fixed encounter, or for endless fights the template that `rival` was generated from. */
  encounter?: string;
  /** Endless fights: the generated rival squad, which replaces `encounter`'s. */
  rival?: EncounterDef;
  event?: string;
  /** Revealed only on arrival. */
  lucky?: boolean;
  /** A market's pack street. */
  pack?: PackId;
}

/** A recruit offer; `copies` > 1 is a pair sold together (later shops). */
export type Offer = { kind: 'recruit'; charId: string; price: number; copies?: number } | { kind: 'item'; itemId: string; price: number };

export interface ShopState {
  /** The node this shop follows; with `rerolls`, it names the stream offers are drawn from. */
  node: string;
  /** A pack street instead of the regular shop. */
  market?: PackId;
  /** Recruit offers first, then items. Bought offers become null until the next reroll. */
  offers: (Offer | null)[];
  rerolls: number;
  freeRerolls: number;
  extraOffers: number;
  /** The run's first shop guarantees a recruit from the chosen pack. */
  first: boolean;
}

/** Something lined up by an event. At most one at a time. */
export interface Pending {
  label: string;
  /** Next fight only. */
  hpPct?: number;
  startCharge?: number;
  sitOut?: string;
  /** Paid after the next fight is won. */
  payout?: number;
}

export type Phase =
  | { kind: 'start_mod'; offer: string[] }
  | { kind: 'map' }
  /** Before a fight: inspect the rivals, change formation and equipment, then fight. */
  | { kind: 'prep'; node: string }
  /** The fight is under way and the squad is locked; reloading replays the same battle. */
  | { kind: 'fight'; node: string }
  | { kind: 'event'; node: string }
  | { kind: 'mod_pick'; offer: string[]; then: 'pack_pick' | 'shop' }
  | { kind: 'pack_pick'; offer: PackId[] }
  | { kind: 'shop' }
  /** Tian-dong is beaten: start over, or keep going into endless mode. */
  | { kind: 'victory' }
  /** `won` means Tian-dong was beaten, so an endless run that ends is still a win. */
  | { kind: 'over'; won: boolean; abandoned?: boolean; endless?: boolean };

export interface LogEntry {
  node: string;
  won?: boolean;
  gold: number;
  /** Battle length, for the leaderboard's tie-break. */
  ms?: number;
}

/** What the profile had unlocked when the run began; later unlocks wait for the next run (design §8). */
export interface Unlocks {
  packs: PackId[];
  leaders: string[];
}

export interface RunState {
  v: 3;
  /** Unique per run, so its results are recorded once however often it's reloaded. */
  id: string;
  seed: number;
  unlocks: Unlocks;
  leader: string;
  /** Selected packs: the first, then the second after the chapter 1 boss. */
  packs: PackId[];
  /** [chapter − 1][step] → the options at that step. Chapter 2 is generated at the second-pack choice. */
  map: MapNode[][][];
  chapter: number;
  /** Kept going after Tian-dong. */
  endless: boolean;
  /** The step the player is choosing or playing, 0–4. */
  step: number;
  path: string[];
  gold: number;
  recruits: Recruit[];
  bag: string[];
  mods: string[];
  nextJoin: number;
  phase: Phase;
  shop: ShopState | null;
  pending: Pending | null;
  /** Shop boosts from the event just played, used by the shop that follows it. */
  shopBoost: { freeRerolls: number; extraOffers: number } | null;
  log: LogEntry[];
  /** The team plan last chosen (content/plans.ts), or null. Guidance only: it never affects the game. */
  plan: string | null;
  /** Who the player is aiming for: the plan's fighters, plus or minus any starred by hand. */
  targets: string[];
  /** Everyone who fought in this run, at the highest level they fought at: for the journal. */
  used: Record<string, Level>;
  /**
   * Every accepted action since `newRun`, so the run can be replayed and verified (replay.ts).
   * Null for runs saved before recording began: those can't go on the leaderboard.
   */
  history: Action[] | null;
}
