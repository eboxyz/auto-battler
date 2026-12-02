/**
 * Squad rules (docs/design.md §4): one instance per character, copies feed levels, five deployed
 * across two rows of three, two reserve slots, one item each. Functions that change the squad
 * mutate the run they're given; run.ts clones before calling them.
 */
import type { UnitSpec } from '../battle/engine';
import { CHARACTERS } from '../content/characters';
import { ITEMS, itemResale } from '../content/items';
import type { Level, Row } from '../content/types';
import { MAX_DEPLOYED, ZONE_SIZE, type Recruit, type RunState, type Slot, type Zone } from './types';

export const COPIES_FOR_LEVEL = [1, 3, 6] as const;
export const MAX_COPIES = 6;

export const levelOf = (copies: number): Level => (copies >= 6 ? 3 : copies >= 3 ? 2 : 1);
/** Copies still needed for the next level, or null at level 3. */
export const copiesToNext = (copies: number): number | null => (copies >= 6 ? null : (copies >= 3 ? 6 : 3) - copies);
/** Half the gold invested, rounded up. Free recruits (the leader and partner) sell for nothing. */
export const resale = (r: Recruit) => Math.ceil(r.invested / 2);

export const isDeployed = (r: Recruit) => r.slot.zone !== 'reserve';
export const deployed = (run: RunState) => run.recruits.filter(isDeployed);
export const sameSlot = (a: Slot, b: Slot) => a.zone === b.zone && a.i === b.i;
export const at = (run: RunState, s: Slot) => run.recruits.find((r) => sameSlot(r.slot, s));
export const owned = (run: RunState, charId: string) => run.recruits.find((r) => r.charId === charId);

/** Whether this recruit can gain a copy: not maxed, and not a Drop-In. */
export const canCopy = (r: Recruit) => !r.dropIn && r.copies < MAX_COPIES;

function freeSlot(run: RunState, zone: Zone): Slot | null {
  for (let i = 0; i < ZONE_SIZE[zone]; i++) if (!at(run, { zone, i })) return { zone, i };
  return null;
}

/** Where a new recruit goes: its suggested row, else the other row, else reserve. Null when full. */
export function placeFor(run: RunState, row: Row): Slot | null {
  if (deployed(run).length < MAX_DEPLOYED) {
    const s = freeSlot(run, row) ?? freeSlot(run, row === 'front' ? 'back' : 'front');
    if (s) return s;
  }
  return freeSlot(run, 'reserve');
}

export function addRecruit(run: RunState, charId: string, copies: number, invested: number, extra: Partial<Recruit> = {}): Recruit {
  const def = CHARACTERS[charId];
  if (!def) throw new Error(`Unknown character ${charId}`);
  const slot = placeFor(run, def.row);
  if (!slot) throw new Error('No room for a new recruit');
  const r: Recruit = { charId, copies, invested, joined: run.nextJoin++, slot, ...extra };
  run.recruits.push(r);
  return r;
}

/** Why a move is impossible, or null. Moving onto someone swaps the two. */
export function moveProblem(run: RunState, from: Slot, to: Slot): string | null {
  if (to.i < 0 || to.i >= ZONE_SIZE[to.zone]) return 'No such slot.';
  const a = at(run, from);
  if (!a) return 'Nobody there.';
  if (sameSlot(from, to)) return 'Already there.';
  const b = at(run, to);
  const n = deployed(run).length;
  const delta = (to.zone !== 'reserve' ? 1 : 0) - (from.zone !== 'reserve' ? 1 : 0);
  // A swap moves the other recruit the opposite way, cancelling the change.
  if (!b && n + delta > MAX_DEPLOYED) return `At most ${MAX_DEPLOYED} recruits can fight; one slot stays empty.`;
  return null;
}

export function move(run: RunState, from: Slot, to: Slot) {
  const problem = moveProblem(run, from, to);
  if (problem) throw new Error(problem);
  const a = at(run, from)!;
  const b = at(run, to);
  if (b) b.slot = { ...from };
  a.slot = { ...to };
}

export function sellRecruit(run: RunState, charId: string): number {
  const r = owned(run, charId);
  if (!r) throw new Error(`Not in the squad: ${charId}`);
  if (run.recruits.length <= 1) throw new Error("Can't sell your last recruit.");
  const gold = resale(r);
  if (r.item) run.bag.push(r.item);
  run.recruits = run.recruits.filter((x) => x !== r);
  run.gold += gold;
  return gold;
}

export function equip(run: RunState, bagIndex: number, charId: string) {
  const r = owned(run, charId);
  const item = run.bag[bagIndex];
  if (!r || !item) throw new Error('Nothing to equip.');
  run.bag.splice(bagIndex, 1);
  if (r.item) run.bag.push(r.item);
  r.item = item;
}

export function unequip(run: RunState, charId: string) {
  const r = owned(run, charId);
  if (!r?.item) throw new Error('Nothing equipped.');
  run.bag.push(r.item);
  delete r.item;
}

export function sellItem(run: RunState, bagIndex: number): number {
  const item = run.bag[bagIndex];
  if (!item) throw new Error('No such item.');
  const gold = itemResale(ITEMS[item]!);
  run.bag.splice(bagIndex, 1);
  run.gold += gold;
  return gold;
}

/** Your side of a battle: deployed recruits in stable order, minus anyone sitting out. */
export function squadSpecs(run: RunState): UnitSpec[] {
  return deployed(run)
    .filter((r) => r.charId !== run.pending?.sitOut)
    .sort((a, b) => a.joined - b.joined)
    .map((r) => ({ charId: r.charId, row: r.slot.zone as Row, level: levelOf(r.copies), order: r.joined, item: r.item }));
}
