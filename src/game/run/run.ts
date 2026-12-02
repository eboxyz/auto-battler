/**
 * The run loop as a reducer: `act(run, action)` returns the next run state and never mutates its
 * input. Screens read the state, use the `*Problem` helpers to explain disabled buttons, and
 * dispatch actions; invalid actions throw.
 *
 * Flow (docs/design.md §2–§3): pick a starting modifier → opening fight → shop → map node → … →
 * chapter 1 boss → modifier → second pack → shop → chapter 2 → final boss → victory, where the run
 * ends or keeps going into endless chapters until the first loss → results.
 */
import type { BattleInput } from '../battle/engine';
import { CHARACTERS } from '../content/characters';
import { ENCOUNTERS, encounterInput, type EncounterDef } from '../content/encounters';
import { factionMods } from '../content/factions';
import { LEADERS, STARTING_LEADERS } from '../content/leaders';
import { modFits, TEAM_MODS } from '../content/modifiers';
import { PACKS, STARTING_PACKS } from '../content/packs';
import { defaultPlan, PLANS, plansFor, targetable } from '../content/plans';
import type { PackId, TeamModDef } from '../content/types';
import { EVENTS, eventCtx, type EventChoice, type PickArgs } from './events';
import { CAMPAIGN_CHAPTERS } from './endless';
import { makeChapter } from './map';
import { pick, pickDistinct, stream } from './rng';
import { buy, openShop, reroll } from './shop';
import { addRecruit, canCopy, deployed, equip, levelOf, move, owned, sellItem, sellRecruit, squadSpecs, unequip } from './squad';
import type { MapNode, NodeKind, RunState, Slot, Unlocks } from './types';

/* ---------- Economy (docs/design.md §6) ---------- */

/** Every completed node. */
export const NODE_GOLD = 6;
/** Extra gold for winning each kind of fight. The opening pays the leader's opening gold instead. */
export const FIGHT_GOLD: Record<NodeKind, number> = { opening: 0, fight: 1, event: 0, elite: 3, market: 0, boss: 5 };

const perNodeGold = (run: RunState) => run.mods.reduce((n, id) => n + (TEAM_MODS[id]?.gold?.perNode ?? 0), 0);

/** Gold for winning this fight, as shown on the map and paid on a win. */
export function fightGold(run: RunState, node: MapNode): number {
  if (node.kind === 'opening') return LEADERS[run.leader]!.openingGold + perNodeGold(run);
  return NODE_GOLD + FIGHT_GOLD[node.kind] + (LEADERS[run.leader]!.perk.fightGold ?? 0) + perNodeGold(run);
}
/** Gold for finishing an event or arriving at a market. */
export const visitGold = (run: RunState) => NODE_GOLD + perNodeGold(run);

/* ---------- Queries ---------- */

export function nodeById(run: RunState, id: string): MapNode | undefined {
  for (const ch of run.map) for (const step of ch) for (const n of step) if (n.id === id) return n;
  return undefined;
}
export const currentNode = (run: RunState) => (run.path.length ? nodeById(run, run.path[run.path.length - 1]!) : undefined);
/** The nodes the player can choose from now. */
export const options = (run: RunState): MapNode[] => run.map[run.chapter - 1]?.[run.step] ?? [];
/** Events already placed on a map this run, visited or not: none repeats. */
export const seenEvents = (run: RunState) => run.map.flat(2).flatMap((n) => (n.event ? [n.event] : []));

const squadChars = (run: RunState) => run.recruits.map((r) => CHARACTERS[r.charId]!);

/** Starting offer: one economy, one row, and one whole-team or rule-bender modifier. */
export function startOffer(run: RunState): string[] {
  const rng = stream(run.seed, 'mods:start');
  const fits = Object.values(TEAM_MODS).filter((m) => modFits(m, squadChars(run)));
  const groups: TeamModDef['group'][][] = [['economy'], ['front', 'back'], ['team', 'rule']];
  return groups.map((g) => pick(fits.filter((m) => g.includes(m.group)), rng)?.id).filter((id): id is string => !!id);
}

/** After elites and the chapter 1 boss: three modifiers you don't own that would help this squad. */
export function rewardOffer(run: RunState, key: string): string[] {
  const pool = Object.values(TEAM_MODS).filter((m) => m.group !== 'economy' && !run.mods.includes(m.id) && modFits(m, squadChars(run)));
  return pickDistinct(pool, 3, stream(run.seed, `mods:${key}`)).map((m) => m.id);
}

/** Second-pack choice: every pack the profile had unlocked when the run began, except the first. */
export const packOffer = (run: RunState): PackId[] => run.unlocks.packs.filter((p) => !run.packs.includes(p));

/** The pending event effect as a one-fight modifier. */
function pendingMod(run: RunState): TeamModDef | null {
  const p = run.pending;
  if (!p || (p.hpPct === undefined && p.startCharge === undefined)) return null;
  const mods: TeamModDef['mods'] = {};
  if (p.hpPct !== undefined) mods.hpPct = p.hpPct;
  if (p.startCharge !== undefined) mods.startCharge = p.startCharge;
  return { id: 'pending', name: 'Lined up', text: p.label, group: 'team', mods };
}

/** The leader's perk as a run-long modifier, when it changes battles. */
function perkMod(run: RunState): TeamModDef | null {
  const perk = LEADERS[run.leader]!.perk;
  return perk.mods ? { id: 'perk', name: perk.name, text: perk.text, group: 'team', mods: perk.mods } : null;
}

/** The battle for the fight being prepared or under way. */
export function battleFor(run: RunState): { input: BattleInput; encounter: EncounterDef; node: MapNode } {
  const node = currentNode(run);
  const encounter = node?.rival ?? (node?.encounter ? ENCOUNTERS[node.encounter] : undefined);
  if (!node || !encounter || (run.phase.kind !== 'prep' && run.phase.kind !== 'fight')) throw new Error('No fight to prepare.');
  const squad = squadSpecs(run);
  const mods = [...run.mods.map((id) => TEAM_MODS[id]!), ...factionMods(squad.map((s) => s.charId)), perkMod(run), pendingMod(run)].filter((m): m is TeamModDef => !!m);
  return { input: encounterInput(encounter, squad, mods), encounter, node };
}

export function fightProblem(run: RunState): string | null {
  return squadSpecs(run).length ? null : 'Deploy at least one recruit.';
}

export function eventChoices(run: RunState): EventChoice[] {
  const node = currentNode(run);
  if (run.phase.kind !== 'event' || !node?.event) return [];
  return EVENTS[node.event]!.choices(eventCtx(run, node));
}

/* ---------- Actions ---------- */

export type Action =
  | { type: 'start_mod'; id: string }
  | { type: 'choose_node'; node: string }
  /** Locks the squad and starts the fight being prepared. */
  | { type: 'fight' }
  /** `ms` is the battle's length, for the leaderboard's tie-break. */
  | { type: 'fight_result'; won: boolean; ms?: number }
  /** Gives up the run; it's recorded like a defeat (or, in endless mode, as the win it already is). */
  | { type: 'abandon' }
  /** After Tian-dong: end the run as a win. */
  | { type: 'finish' }
  /** After Tian-dong: keep going into endless mode. */
  | { type: 'endless' }
  | { type: 'event_choice'; choice: string; args?: PickArgs }
  | { type: 'mod_pick'; id: string }
  | { type: 'pack_pick'; pack: PackId }
  | { type: 'buy'; offer: number }
  | { type: 'reroll' }
  | { type: 'sell'; charId: string }
  | { type: 'sell_item'; bag: number }
  | { type: 'move'; from: Slot; to: Slot }
  | { type: 'equip'; bag: number; charId: string }
  | { type: 'unequip'; charId: string }
  | { type: 'leave_shop' }
  /** Follows a team plan (null to stop), or stars and unstars one recruit. Guidance only. */
  | { type: 'plan'; id: string | null }
  | { type: 'target'; charId: string };

/** Actions that only change guidance: allowed at any time, and left out of the replay history. */
const GUIDANCE: Action['type'][] = ['plan', 'target'];

/** What a new profile has: used for runs created without one (tests, the bot, dev links). */
export const DEFAULT_UNLOCKS: Unlocks = { packs: STARTING_PACKS, leaders: STARTING_LEADERS };

/**
 * A new run. `unlocks` is the profile's snapshot at creation (design §8); `id` must be unique per
 * run so results are recorded once.
 */
export function newRun(opts: { seed: number; leader: string; pack: PackId; id?: string; unlocks?: Unlocks }): RunState {
  const leader = LEADERS[opts.leader];
  if (!leader) throw new Error(`Unknown leader ${opts.leader}`);
  const unlocks = structuredClone(opts.unlocks ?? DEFAULT_UNLOCKS);
  if (!unlocks.leaders.includes(leader.id)) throw new Error(`${leader.id} isn't unlocked.`);
  if (!unlocks.packs.includes(opts.pack)) throw new Error(`${opts.pack} isn't unlocked.`);
  const run: RunState = {
    v: 3,
    id: opts.id ?? `seed-${opts.seed}`,
    seed: opts.seed,
    unlocks,
    leader: leader.id,
    packs: [opts.pack],
    map: [makeChapter(opts.seed, 1, [opts.pack], [])],
    chapter: 1,
    endless: false,
    step: 0,
    path: [],
    gold: 0,
    recruits: [],
    bag: [],
    mods: [],
    nextJoin: 0,
    phase: { kind: 'map' },
    shop: null,
    pending: null,
    shopBoost: null,
    log: [],
    plan: null,
    targets: [],
    used: {},
    history: [],
  };
  addRecruit(run, leader.leader, 1, 0);
  addRecruit(run, leader.partner, 1, 0);
  // The first pack brings its starter, free (it sells for nothing, like the leader's pair).
  const starter = PACKS[opts.pack].starter;
  if (starter && !owned(run, starter)) addRecruit(run, starter, 1, 0);
  const plan = defaultPlan(
    run.packs,
    run.recruits.map((r) => r.charId),
  );
  if (plan) Object.assign(run, { plan: plan.id, targets: [...plan.fighters] });
  run.phase = { kind: 'start_mod', offer: startOffer(run) };
  return run;
}

function expect(run: RunState, ...kinds: RunState['phase']['kind'][]) {
  if (!kinds.includes(run.phase.kind)) throw new Error(`Can't do that during ${run.phase.kind}.`);
}

function goShop(run: RunState, node: MapNode, first = false) {
  run.shop = openShop(run, node.id, { market: node.kind === 'market' ? node.pack : undefined, first });
  run.phase = { kind: 'shop' };
}

/** After a reward fight: offer modifiers (skipped if none fit), then the next phase. */
function offerMods(run: RunState, node: MapNode, then: 'pack_pick' | 'shop') {
  const offer = rewardOffer(run, node.id);
  if (offer.length) run.phase = { kind: 'mod_pick', offer, then };
  else afterMods(run, then, node);
}

function afterMods(run: RunState, then: 'pack_pick' | 'shop', node: MapNode) {
  if (then === 'pack_pick') run.phase = { kind: 'pack_pick', offer: packOffer(run) };
  else goShop(run, node);
}

/** Locks the squad for the fight at `node` and notes who fought, for the journal. */
function startFight(run: RunState, node: MapNode) {
  run.phase = { kind: 'fight', node: node.id };
  for (const r of deployed(run)) {
    if (r.charId === run.pending?.sitOut) continue;
    run.used[r.charId] = Math.max(run.used[r.charId] ?? 1, levelOf(r.copies)) as RunState['used'][string];
  }
}

function commit(run: RunState, node: MapNode) {
  run.path.push(node.id);
  // The opening needs no preparation (design §3): it starts at once.
  if (node.kind === 'opening') startFight(run, node);
  else if (node.kind === 'event') run.phase = { kind: 'event', node: node.id };
  else if (node.kind === 'market') {
    const gold = visitGold(run);
    run.gold += gold;
    run.log.push({ node: node.id, gold });
    goShop(run, node);
  } else run.phase = { kind: 'prep', node: node.id };
}

export function act(prev: RunState, a: Action): RunState {
  const run = structuredClone(prev);
  switch (a.type) {
    case 'start_mod': {
      if (run.phase.kind !== 'start_mod' || !run.phase.offer.includes(a.id)) throw new Error('Not on offer.');
      run.mods.push(a.id);
      // Begin in combat: the opening is the only first node.
      commit(run, options(run)[0]!);
      break;
    }
    case 'choose_node': {
      expect(run, 'map');
      const node = options(run).find((n) => n.id === a.node);
      if (!node) throw new Error('Not a choice right now.');
      commit(run, node);
      break;
    }
    case 'fight': {
      expect(run, 'prep');
      const problem = fightProblem(run);
      if (problem) throw new Error(problem);
      startFight(run, currentNode(run)!);
      break;
    }
    case 'fight_result': {
      // From `prep` too, so the bot and tests can skip the lock.
      expect(run, 'fight', 'prep');
      const node = currentNode(run)!;
      if (run.phase.kind === 'prep') startFight(run, node);
      const payout = a.won ? (run.pending?.payout ?? 0) : 0;
      const ms = a.ms !== undefined ? { ms: a.ms } : {};
      run.pending = null;
      if (!a.won) {
        run.log.push({ node: node.id, won: false, gold: 0, ...ms });
        // An endless run has already beaten Tian-dong, so it ends as a win.
        run.phase = run.endless ? { kind: 'over', won: true, endless: true } : { kind: 'over', won: false };
        break;
      }
      const gold = fightGold(run, node) + payout;
      run.gold += gold;
      run.log.push({ node: node.id, won: true, gold, ...ms });
      if (node.kind === 'boss' && node.chapter === 1) offerMods(run, node, 'pack_pick');
      else if (node.kind === 'boss' && node.chapter === CAMPAIGN_CHAPTERS && !run.endless) run.phase = { kind: 'victory' };
      else if (node.kind === 'boss' || node.kind === 'elite') offerMods(run, node, 'shop');
      else goShop(run, node, node.kind === 'opening');
      break;
    }
    case 'event_choice': {
      expect(run, 'event');
      const node = currentNode(run)!;
      const choice = eventChoices(run).find((c) => c.id === a.choice);
      if (!choice) throw new Error('Not a choice.');
      if (choice.blocked) throw new Error(choice.blocked);
      checkPick(run, choice, a.args ?? {});
      EVENTS[node.event!]!.apply(eventCtx(run, node), choice.id, a.args ?? {});
      const gold = visitGold(run);
      run.gold += gold;
      run.log.push({ node: node.id, gold });
      goShop(run, node);
      break;
    }
    case 'mod_pick': {
      if (run.phase.kind !== 'mod_pick' || !run.phase.offer.includes(a.id)) throw new Error('Not on offer.');
      run.mods.push(a.id);
      afterMods(run, run.phase.then, currentNode(run)!);
      break;
    }
    case 'pack_pick': {
      if (run.phase.kind !== 'pack_pick' || !run.phase.offer.includes(a.pack)) throw new Error('Not on offer.');
      run.packs.push(a.pack);
      run.map[1] = makeChapter(run.seed, 2, run.packs, seenEvents(run));
      goShop(run, currentNode(run)!);
      break;
    }
    case 'buy':
      expect(run, 'shop');
      buy(run, a.offer);
      break;
    case 'reroll':
      expect(run, 'shop');
      reroll(run);
      break;
    case 'sell':
      expect(run, 'shop');
      sellRecruit(run, a.charId);
      break;
    case 'sell_item':
      expect(run, 'shop');
      sellItem(run, a.bag);
      break;
    case 'move':
      expect(run, 'shop', 'prep');
      move(run, a.from, a.to);
      break;
    case 'equip':
      expect(run, 'shop', 'prep');
      equip(run, a.bag, a.charId);
      break;
    case 'unequip':
      expect(run, 'shop', 'prep');
      unequip(run, a.charId);
      break;
    case 'abandon': {
      if (run.phase.kind === 'over') throw new Error('The run is already over.');
      if (run.phase.kind === 'victory') run.phase = { kind: 'over', won: true };
      else run.phase = run.endless ? { kind: 'over', won: true, abandoned: true, endless: true } : { kind: 'over', won: false, abandoned: true };
      run.shop = null;
      break;
    }
    case 'finish':
      expect(run, 'victory');
      run.phase = { kind: 'over', won: true };
      break;
    case 'endless':
      expect(run, 'victory');
      run.endless = true;
      // A house rule for the road, then the shop, then chapter 3.
      offerMods(run, currentNode(run)!, 'shop');
      break;
    case 'leave_shop': {
      expect(run, 'shop');
      run.shop = null;
      if (run.step < 4) run.step++;
      else {
        run.chapter++;
        run.step = 0;
        // Endless chapters are generated as the run reaches them.
        if (!run.map[run.chapter - 1]) run.map[run.chapter - 1] = makeChapter(run.seed, run.chapter, run.packs, seenEvents(run));
      }
      run.phase = { kind: 'map' };
      break;
    }
    case 'plan': {
      const plan = a.id === null ? null : PLANS[a.id];
      if (a.id !== null && (!plan || !plansFor(run.packs).includes(plan))) throw new Error("That plan needs a faction you don't have.");
      run.plan = plan?.id ?? null;
      run.targets = [...(plan?.fighters ?? [])];
      break;
    }
    case 'target':
      if (run.targets.includes(a.charId)) run.targets = run.targets.filter((id) => id !== a.charId);
      else if (owned(run, a.charId) || targetable(run.packs).includes(a.charId)) run.targets.push(a.charId);
      else throw new Error("They can't appear in this run's shops.");
      break;
  }
  // Accepted: record it so the run can be replayed and verified.
  if (!GUIDANCE.includes(a.type)) run.history?.push(structuredClone(a));
  return run;
}

/** Validates an event choice's pick against what the choice asked for. */
function checkPick(run: RunState, choice: EventChoice, args: PickArgs) {
  const p = choice.pick;
  if (!p) return;
  if (p.kind === 'recruit' && (!args.charId || !p.ok(args.charId))) throw new Error('Pick a recruit.');
  if (p.kind === 'option' && (!args.option || !p.options.includes(args.option))) throw new Error('Pick one of the options.');
  if (p.kind === 'item') {
    const ok = args.bag !== undefined ? args.bag >= 0 && args.bag < run.bag.length : !!(args.charId && owned(run, args.charId)?.item);
    if (!ok) throw new Error('Pick an item.');
  }
  if (p.kind === 'transfer') {
    const from = owned(run, args.from ?? '');
    const to = owned(run, args.to ?? '');
    if (!from || !to || from === to || !canCopy(to)) throw new Error('Pick who leaves and who gains their copies.');
  }
}

