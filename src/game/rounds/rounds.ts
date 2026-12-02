/**
 * The rounds mode as a reducer (docs/rounds.md): `act(run, action)` returns the next state and never
 * changes its input; refused actions throw a reason the screens can show. Fights are resolved here,
 * from the same deterministic battle the screen plays, so nothing depends on the animation.
 *
 * Loop: shop → fight → (house rule) → shop … for twelve rounds. Losing costs health, not the run.
 */
import { runBattle, type Battle, type BattleInput, type Outcome, type UnitSpec } from '../battle/engine';
import { CHARACTERS } from '../content/characters';
import type { Level, PackId, Row, StatMods, TeamModDef, TimedRule } from '../content/types';
import { pick, pickDistinct, pickWeighted, stream } from '../run/rng';
import { BASICS, BIG_RULES, BUILDS, buildsFor, combine, COST_POWER, COSTS, FINISHED, GROWTH, isBasic, KO_GOLD, LEVEL_3, LEVEL_POWER, rosterFor, ROUNDS_FACTIONS, ROUNDS_ITEMS, type Cost, type RoundsTier } from './content';
import { isBoss, rivalFor, ROUNDS, stageOf, type RoundRival } from './rivals';
import { ITEM_SLOTS, ZONE_SIZE, type Fighter, type RoundsRun, type Slot, type Zone } from './types';

/* ---------- Numbers ---------- */

export const START_HEALTH = 20;
export const START_GOLD = 7;
export const OFFERS = 4;
export const REROLL_COST = 1;
export const BASE_INCOME = 6;
export const WIN_GOLD = 1;
/** One gold per this much saved, up to a cap. */
export const INTEREST_PER = 8;
export const INTEREST_CAP = 3;
export const MAX_CREW = 6;
/** Experience to go from this crew size to the next. */
export const XP_TO_NEXT: Record<number, number> = { 3: 6, 4: 14, 5: 26 };
export const STUDY_COST = 4;
export const STUDY_XP = 4;
export const ROUND_XP = 2;
/** Total copies for each level. */
export const COPIES = [1, 3, 6] as const;
/** Chance that the first shop slot is someone you've starred: aiming for a build helps you find it. */
export const TARGET_LEAN = 0.6;
/** Chance of each cost in a shop slot, by crew size. */
export const ODDS: Record<number, [number, number, number, number, number]> = {
  3: [70, 26, 4, 0, 0],
  4: [45, 33, 18, 4, 0],
  5: [28, 30, 27, 12, 3],
  6: [16, 24, 30, 20, 10],
};
/** House rules are offered after these rounds. */
export const RULE_AFTER = [2, 4, 8];

/* ---------- Queries ---------- */

export const levelOf = (copies: number): Level => (copies >= COPIES[2] ? 3 : copies >= COPIES[1] ? 2 : 1);
export const maxed = (f: Fighter) => f.copies >= COPIES[2];
/** Copies still needed for the next level, or null at the top. */
export const toNext = (copies: number): number | null => (copies >= COPIES[2] ? null : (copies >= COPIES[1] ? COPIES[2] : COPIES[1]) - copies);
export const owned = (run: RoundsRun, charId: string) => run.fighters.find((f) => f.charId === charId);
export const onField = (run: RoundsRun) => run.fighters.filter((f) => f.slot.zone !== 'reserve');
export const at = (run: RoundsRun, s: Slot) => run.fighters.find((f) => f.slot.zone === s.zone && f.slot.i === s.i);
export const hasRule = (run: RoundsRun, id: string) => run.rules.includes(id);
export const fieldLimit = (run: RoundsRun) => (hasRule(run, 'skeleton_crew') ? 3 : run.crew);
/** What selling gives back: every copy's price, less 1 once they've levelled. */
export const resale = (f: Fighter) => COSTS[f.charId]! * f.copies - (levelOf(f.copies) > 1 ? 1 : 0);
export const freeRerolls = (run: RoundsRun) => (hasRule(run, 'window_shopping') ? Math.max(0, 3 - run.rerolls) : 0);
export const rerollCost = (run: RoundsRun) => (freeRerolls(run) > 0 ? 0 : REROLL_COST);
export const interest = (run: RoundsRun, gold = run.gold) => (hasRule(run, 'loan_shark') ? 0 : Math.min(INTEREST_CAP, Math.floor(gold / INTEREST_PER)));
const streakGold = (streak: number) => (Math.abs(streak) >= 4 ? 2 : Math.abs(streak) >= 2 ? 1 : 0);

/** Your star: whoever on the field carries the most, then the highest level, then the most expensive. */
export function starOf(run: RoundsRun): Fighter | null {
  const rank = (f: Fighter) => f.items.length * 1e6 + levelOf(f.copies) * 1e4 + (f.grown + f.chained) * 10 + COSTS[f.charId]!;
  return onField(run).reduce<Fighter | null>((best, f) => (!best || rank(f) > rank(best) ? f : best), null);
}

export interface FactionState {
  pack: PackId;
  count: number;
  /** Fighters needed for each tier, after house rules. */
  needs: [number, number];
  tiers: [RoundsTier, RoundsTier];
  /** How many tiers are on. */
  on: 0 | 1 | 2;
}
/** Faction progress for everyone on the field, the run's factions first. */
export function factions(run: RoundsRun, ids = onField(run).map((f) => f.charId)): FactionState[] {
  return run.packs.flatMap((pack) => {
    const tiers = ROUNDS_FACTIONS[pack];
    if (!tiers) return [];
    const count = new Set(ids.filter((id) => CHARACTERS[id]!.pack === pack)).size;
    const needs: [number, number] = [tiers[0].need, hasRule(run, 'family_business') ? 3 : tiers[1].need];
    return [{ pack, count, needs, tiers, on: count >= needs[1] ? 2 : count >= needs[0] ? 1 : 0 }];
  });
}

export const statSum = (...list: (StatMods | undefined)[]): StatMods => {
  const out: Record<string, number | boolean> = {};
  for (const m of list) for (const [k, v] of Object.entries(m ?? {})) if (v !== undefined) out[k] = typeof v === 'boolean' ? v || !!out[k] : ((out[k] as number) ?? 0) + (v as number);
  return out as StatMods;
};
export const times = (m: StatMods, n: number): StatMods => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === 'number' ? v * n : v])) as StatMods;
const power = (n: number): StatMods => ({ hpPct: n, atkPct: n, skillPct: n, healPct: n });

/** The skill a fighter uses at their level: some become something else at level 3. */
export const skillOf = (f: Pick<Fighter, 'charId' | 'copies'>) => (levelOf(f.copies) === 3 && LEVEL_3[f.charId]) || CHARACTERS[f.charId]!.skill;
/** Stacks a knockout, survival or fight is worth. */
const growthRate = (run: RoundsRun) => (hasRule(run, 'growth_spurt') ? 2 : 1);

/** Everything a fighter has of their own: cost, level, items, growth, and rules about them. */
export function ownMods(run: RoundsRun, f: Fighter): StatMods {
  const cost = COSTS[f.charId]!;
  const star = starOf(run);
  const rules: StatMods[] = [];
  if (hasRule(run, 'main_character')) rules.push(star === f ? { hpPct: 0.7, atkPct: 0.7, skillPct: 0.7 } : { hpPct: -0.2, atkPct: -0.2, skillPct: -0.2 });
  if (hasRule(run, 'understudies') && cost <= 2) rules.push({ hpPct: 0.45, atkPct: 0.45, skillPct: 0.45 });
  const chain = f.items.map((id) => ROUNDS_ITEMS[id]!.perKo).find(Boolean) ?? ROUNDS_ITEMS.gold_chain!.perKo!;
  const m = statSum(power(COST_POWER[cost] + LEVEL_POWER[levelOf(f.copies)]), ...f.items.map((id) => ROUNDS_ITEMS[id]!.mods), GROWTH[f.charId] && times(GROWTH[f.charId]!.per, f.grown), times(chain, f.chained), ...rules);
  // Helpers share whatever has been built into the one who calls them.
  return statSum(m, { helperHpPct: m.hpPct ?? 0, helperAtkPct: m.atkPct ?? 0 });
}

/** How much larger to draw a fighter: levels, items and growth all show. */
export const sizeOf = (f: Fighter) => Math.min(1.9, 1 + (levelOf(f.copies) - 1) * 0.14 + f.items.length * 0.05 + Math.min(0.4, (f.grown + f.chained) * 0.02));

export function squad(run: RoundsRun): UnitSpec[] {
  return onField(run)
    .sort((a, b) => a.joined - b.joined)
    .map((f) => {
      const g = GROWTH[f.charId];
      const perKo = statSum(g?.on === 'ko' ? g.per : undefined, ...f.items.map((id) => ROUNDS_ITEMS[id]!.perKo));
      return {
        charId: f.charId,
        row: f.slot.zone as Row,
        level: levelOf(f.copies),
        order: f.joined,
        mods: ownMods(run, f),
        skill: skillOf(f),
        items: f.items,
        size: sizeOf(f),
        ...(Object.keys(perKo).length > 0 && { onKo: times(perKo, growthRate(run)) }),
      };
    });
}

/** Faction bonuses and house rules that apply to the whole crew. */
function crewMods(run: RoundsRun): TeamModDef[] {
  const out: TeamModDef[] = [];
  const team = (id: string, mods: StatMods, timed?: TimedRule[]) => out.push({ id, name: id, text: '', group: 'team', mods, ...(timed && { rules: { timed } }) });
  for (const f of factions(run)) f.tiers.slice(0, f.on).forEach((t, i) => team(`faction_${f.pack}_${i}`, t.mods ?? {}, t.timed && [t.timed(stageOf(run.round))]));
  if (hasRule(run, 'skeleton_crew')) team('skeleton_crew', { hpPct: 1, atkPct: 1, skillPct: 1 });
  if (hasRule(run, 'glass_jaw')) team('glass_jaw', { hpPct: -0.25, atkPct: 0.6, skillPct: 0.6 });
  return out;
}

export const rival = (run: RoundsRun): RoundRival => rivalFor(run.seed, run.round);

export function battleInput(run: RoundsRun): BattleInput {
  const r = rival(run);
  return {
    you: squad(run),
    them: r.squad.map((u, order) => ({ ...u, order, mods: { ...power(r.power), helperHpPct: r.power, helperAtkPct: r.power }, size: r.boss && order === bossIndex(r) ? 1.5 : 1 })),
    mods: { you: crewMods(run), them: r.rules },
  };
}
/** Which of a boss round's rivals is the boss. */
function bossIndex(r: RoundRival): number {
  const named = r.squad.findIndex((u) => CHARACTERS[u.charId]!.name === r.name);
  return named >= 0 ? named : 0;
}

/** Why the fight can't start, or null. */
export const fightProblem = (run: RoundsRun) => (onField(run).length ? null : 'Put at least one fighter on the field.');

/* ---------- Actions ---------- */

export type Action =
  | { type: 'buy'; offer: number }
  | { type: 'sell'; charId: string }
  | { type: 'reroll' }
  /** Pays for experience toward a bigger crew. */
  | { type: 'study' }
  | { type: 'move'; from: Slot; to: Slot }
  /** Gives a bag item to a fighter. Two basics combine on the spot. */
  | { type: 'give'; bag: number; charId: string }
  | { type: 'take'; charId: string; item: number }
  | { type: 'loot'; i: number }
  | { type: 'rule'; id: string }
  | { type: 'fight' }
  | { type: 'fight_done' }
  | { type: 'build'; id: string | null }
  | { type: 'target'; charId: string }
  | { type: 'abandon' };

export function newRounds(opts: { seed: number; packs: PackId[]; id?: string }): RoundsRun {
  const run: RoundsRun = {
    v: 1,
    id: opts.id ?? `rounds-${opts.seed}`,
    seed: opts.seed,
    packs: opts.packs.filter((p) => ROUNDS_FACTIONS[p]),
    round: 1,
    tries: 0,
    health: START_HEALTH,
    gold: START_GOLD,
    crew: 3,
    xp: 0,
    fighters: [],
    bag: [],
    offers: [],
    rerolls: 0,
    loot: null,
    rules: [],
    streak: 0,
    nextJoin: 0,
    build: null,
    targets: [],
    phase: { kind: 'shop' },
    last: null,
    log: [],
  };
  run.offers = drawOffers(run);
  run.loot = pickDistinct(BASICS, 3, stream(run.seed, 'loot:0'));
  return run;
}

function drawOffers(run: RoundsRun): RoundsRun['offers'] {
  const rng = stream(run.seed, `shop:${run.round}:${run.tries}:${run.rerolls}`);
  const roster = rosterFor(run.packs).filter((id) => !(owned(run, id) && maxed(owned(run, id)!)));
  const chosen: string[] = [];
  return Array.from({ length: OFFERS }, (_, slot) => {
    // The very first shop shows four different 1-gold recruits, so everyone starts with a real choice.
    const first = run.round === 1 && run.tries === 0 && run.rerolls === 0;
    const odds = first ? [100, 0, 0, 0, 0] : ODDS[run.crew]!;
    let r = rng() * 100;
    let cost = odds.findIndex((o) => (r -= o) < 0) + 1 || 1;
    let pool: string[] = [];
    // A cost with nobody left falls back to a cheaper one, then to anyone.
    for (; cost >= 1 && !pool.length; cost--) pool = roster.filter((id) => COSTS[id] === cost && !chosen.includes(id));
    // The star you've picked is there from the start.
    if (first && slot === 0 && run.build) {
      const id = BUILDS[run.build]!.star;
      chosen.push(id);
      return { charId: id, cost: COSTS[id]! };
    }
    const lean = slot === 0 && !first && rng() < TARGET_LEAN ? roster.filter((id) => run.targets.includes(id) && odds[COSTS[id]! - 1]! > 0) : [];
    // The build's star counts for as much as the rest of the plan together.
    const star = run.build && BUILDS[run.build]!.star;
    const id = lean.length ? pickWeighted(lean, (x) => (x === star ? Math.max(1, lean.length - 1) : 1), rng) : pick(pool.length ? pool : roster.filter((x) => !chosen.includes(x)), rng);
    if (!id) return null;
    chosen.push(id);
    return { charId: id, cost: COSTS[id]! as Cost };
  });
}

const freeSlot = (run: RoundsRun, zone: Zone): Slot | null => {
  for (let i = 0; i < ZONE_SIZE[zone]; i++) if (!at(run, { zone, i })) return { zone, i };
  return null;
};
/** Nothing bought or rerolled yet in round 1. */
const untouched = (run: RoundsRun) => run.round === 1 && run.tries === 0 && run.rerolls === 0 && !run.fighters.length && run.offers.every(Boolean);

/** Where a new fighter goes: their usual row, the other row, then the reserve. Null when there's no room. */
export function placeFor(run: RoundsRun, charId: string): Slot | null {
  const row = CHARACTERS[charId]!.row;
  if (onField(run).length < fieldLimit(run)) {
    const s = freeSlot(run, row) ?? freeSlot(run, row === 'front' ? 'back' : 'front');
    if (s) return s;
  }
  return freeSlot(run, 'reserve');
}

export function buyProblem(run: RoundsRun, i: number): string | null {
  const o = run.offers[i];
  if (!o) return 'Already hired.';
  if (run.gold < o.cost) return `Costs ${o.cost} gold; you have ${run.gold}.`;
  if (!owned(run, o.charId) && !placeFor(run, o.charId)) return 'No room: sell someone first.';
  return null;
}

export function moveProblem(run: RoundsRun, from: Slot, to: Slot): string | null {
  const a = at(run, from);
  if (!a || to.i < 0 || to.i >= ZONE_SIZE[to.zone]) return 'Nobody there.';
  const delta = (to.zone !== 'reserve' ? 1 : 0) - (from.zone !== 'reserve' ? 1 : 0);
  if (!at(run, to) && onField(run).length + delta > fieldLimit(run)) return `Only ${fieldLimit(run)} can fight. Grow your crew to field more.`;
  return null;
}

/** What giving this item to this fighter does, or why it can't be done. */
export function giveResult(run: RoundsRun, bag: number, charId: string): { makes?: string; problem?: string } {
  const f = owned(run, charId);
  const item = run.bag[bag];
  if (!f || !item) return { problem: 'Nothing to give.' };
  if (isBasic(item)) {
    const mate = f.items.find(isBasic);
    if (mate) return { makes: combine(mate, item)! };
  }
  if (f.items.length >= ITEM_SLOTS) return { problem: `${CHARACTERS[charId]!.name} already carries three items.` };
  return {};
}

function addXp(run: RoundsRun, n: number) {
  run.xp += n;
  while (run.crew < MAX_CREW && run.xp >= XP_TO_NEXT[run.crew]!) {
    run.xp -= XP_TO_NEXT[run.crew]!;
    run.crew++;
  }
  if (run.crew >= MAX_CREW) run.xp = 0;
}

/** Health lost for this result: how far in you are, plus every rival left standing. */
function damageTaken(run: RoundsRun, b: Battle): number {
  return stageOf(run.round) + b.units.filter((u) => u.side === 'them' && u.alive && !u.helper).length;
}

/** Settles a fight: health, growth, money, and what comes next. */
function settle(run: RoundsRun, outcome: Outcome, b: Battle) {
  const won = outcome === 'win';
  const lost = won ? 0 : Math.min(run.health, damageTaken(run, b));
  const grew: { charId: string; stacks: number }[] = [];
  const rate = growthRate(run);
  let koGold = 0;
  const yours = b.units.filter((u) => u.side === 'you' && !u.helper);
  for (const u of yours) {
    const f = owned(run, u.id)!;
    const g = GROWTH[u.id];
    const own = !g ? 0 : (g.on === 'ko' ? u.tally.kos : g.on === 'fight' ? 1 : u.alive ? 1 : 0) * rate;
    const chain = f.items.some((id) => ROUNDS_ITEMS[id]!.perKo) ? u.tally.kos * rate : 0;
    f.grown += own;
    f.chained += chain;
    if (own + chain > 0) grew.push({ charId: u.id, stacks: own + chain });
    if (KO_GOLD[u.id]) koGold += Math.min(KO_GOLD[u.id]!, u.tally.kos);
  }
  const pays = factions(run).find((f) => f.on === 2 && f.tiers[1].koGold);
  if (pays) koGold += Math.min(pays.tiers[1].koGold!, yours.reduce((s, u) => s + u.tally.kos, 0));

  run.streak = won ? Math.max(1, run.streak + 1) : Math.min(-1, run.streak - 1);
  const income = [
    { label: 'Round', gold: BASE_INCOME },
    { label: 'Win', gold: won ? WIN_GOLD : 0 },
    { label: won ? 'Win streak' : 'Losing streak', gold: streakGold(run.streak) },
    { label: 'Interest', gold: interest(run) },
    { label: 'Knockouts', gold: koGold },
  ].filter((x) => x.gold > 0);
  run.health -= lost;
  run.log.push({ round: run.round, won, lost, ms: b.t });
  run.last = { round: run.round, won, lost, ms: b.t, income, grew };
  if (run.health <= 0) {
    run.phase = { kind: 'over', won: false };
    return;
  }
  if (won && run.round === ROUNDS) {
    run.phase = { kind: 'over', won: true };
    return;
  }
  run.gold += income.reduce((s, x) => s + x.gold, 0);
  addXp(run, ROUND_XP);
  const finished = run.round;
  // The final boss has to be beaten: a loss there costs health and you try again.
  if (finished === ROUNDS) run.tries++;
  else {
    run.round++;
    run.tries = 0;
  }
  run.rerolls = 0;
  const rng = stream(run.seed, `loot:${finished}:${run.tries}`);
  // An unclaimed choice is taken for you rather than lost.
  if (run.loot) run.bag.push(run.loot[0]!);
  run.loot = pickDistinct(isBoss(finished) ? FINISHED : BASICS, 3, rng);
  run.offers = drawOffers(run);
  const pool = Object.keys(BIG_RULES).filter((id) => !run.rules.includes(id) && !(id === 'night_school' && run.crew >= MAX_CREW));
  if (RULE_AFTER.includes(finished) && run.tries === 0) run.phase = { kind: 'rule', offer: pickDistinct(pool, 3, stream(run.seed, `rules:${finished}`)) };
  else run.phase = { kind: 'shop' };
}

/** The fight about to be played or being played. The screen and `fight_done` both use it. */
export const fight = (run: RoundsRun) => runBattle(battleInput(run));

function need(run: RoundsRun, kind: RoundsRun['phase']['kind']) {
  if (run.phase.kind !== kind) throw new Error(`Can't do that during ${run.phase.kind}.`);
}

export function act(prev: RoundsRun, a: Action): RoundsRun {
  const run = structuredClone(prev);
  switch (a.type) {
    case 'buy': {
      need(run, 'shop');
      const problem = buyProblem(run, a.offer);
      if (problem) throw new Error(problem);
      const o = run.offers[a.offer]!;
      const slot = placeFor(run, o.charId);
      run.gold -= o.cost;
      run.offers[a.offer] = null;
      const f = owned(run, o.charId);
      if (f) f.copies++;
      else run.fighters.push({ charId: o.charId, copies: 1, slot: slot!, items: [], joined: run.nextJoin++, grown: 0, chained: 0 });
      break;
    }
    case 'sell': {
      need(run, 'shop');
      const f = owned(run, a.charId);
      if (!f) throw new Error('Not in your crew.');
      run.gold += resale(f);
      run.bag.push(...f.items);
      run.fighters = run.fighters.filter((x) => x !== f);
      break;
    }
    case 'reroll': {
      need(run, 'shop');
      const cost = rerollCost(run);
      if (run.gold < cost) throw new Error('Not enough gold to reroll.');
      run.gold -= cost;
      run.rerolls++;
      run.offers = drawOffers(run);
      break;
    }
    case 'study':
      need(run, 'shop');
      if (run.crew >= MAX_CREW) throw new Error('Your crew is as big as it gets.');
      if (run.gold < STUDY_COST) throw new Error(`Costs ${STUDY_COST} gold; you have ${run.gold}.`);
      run.gold -= STUDY_COST;
      addXp(run, STUDY_XP);
      break;
    case 'move': {
      need(run, 'shop');
      const problem = moveProblem(run, a.from, a.to);
      if (problem) throw new Error(problem);
      const x = at(run, a.from)!;
      const y = at(run, a.to);
      if (y) y.slot = { ...a.from };
      x.slot = { ...a.to };
      break;
    }
    case 'give': {
      need(run, 'shop');
      const r = giveResult(run, a.bag, a.charId);
      if (r.problem) throw new Error(r.problem);
      const f = owned(run, a.charId)!;
      const [item] = run.bag.splice(a.bag, 1);
      if (r.makes) f.items[f.items.findIndex(isBasic)] = r.makes;
      else f.items.push(item!);
      break;
    }
    case 'take': {
      need(run, 'shop');
      const f = owned(run, a.charId);
      if (!f?.items[a.item]) throw new Error('Nothing there.');
      run.bag.push(...f.items.splice(a.item, 1));
      break;
    }
    case 'loot':
      need(run, 'shop');
      if (!run.loot?.[a.i]) throw new Error('Nothing to pick.');
      run.bag.push(run.loot[a.i]!);
      run.loot = null;
      break;
    case 'rule': {
      if (run.phase.kind !== 'rule' || !run.phase.offer.includes(a.id)) throw new Error('Not on offer.');
      run.rules.push(a.id);
      if (a.id === 'loan_shark') run.gold += 20;
      if (a.id === 'hand_me_downs') run.bag.push(...BASICS);
      if (a.id === 'night_school') run.crew = Math.min(MAX_CREW, run.crew + 1);
      // Fewer can take the field: the rest wait in reserve, or are sold when it's full.
      for (const f of [...onField(run)].sort((p, q) => q.items.length - p.items.length || q.copies - p.copies || p.joined - q.joined).slice(fieldLimit(run))) {
        const s = freeSlot(run, 'reserve');
        if (s) f.slot = s;
        else {
          run.gold += resale(f);
          run.bag.push(...f.items);
          run.fighters = run.fighters.filter((x) => x !== f);
        }
      }
      run.phase = { kind: 'shop' };
      break;
    }
    case 'fight': {
      need(run, 'shop');
      const problem = fightProblem(run);
      if (problem) throw new Error(problem);
      run.phase = { kind: 'fight' };
      break;
    }
    case 'fight_done': {
      need(run, 'fight');
      const r = fight(run);
      settle(run, r.outcome, r.battle);
      break;
    }
    case 'build': {
      const build = a.id === null ? null : BUILDS[a.id];
      if (a.id !== null && (!build || !buildsFor(run.packs).includes(build))) throw new Error("That build needs a faction you don't have.");
      run.build = build?.id ?? null;
      run.targets = [...(build?.fighters ?? [])];
      // Before anything is bought, the first shop is laid out again with the new star in it.
      if (untouched(run)) run.offers = drawOffers(run);
      break;
    }
    case 'target':
      run.targets = run.targets.includes(a.charId) ? run.targets.filter((id) => id !== a.charId) : [...run.targets, a.charId];
      break;
    case 'abandon':
      if (run.phase.kind === 'over') throw new Error('The run is already over.');
      run.phase = { kind: 'over', won: false, abandoned: true };
      break;
  }
  return run;
}
