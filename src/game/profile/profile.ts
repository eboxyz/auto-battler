/**
 * The persistent profile (docs/design.md §8), kept apart from the active run: Rep (the permanent
 * currency), unlocked leaders and packs, achievements, the collection journal and records.
 *
 * Everything here is pure: functions take a profile and return a new one. Saving lives in save.ts.
 * Rep is paid once per run, when it ends (`recordRun`); achievements are checked after every action
 * (`checkAchievements`) so they can be announced as they happen, and each is earned only once.
 */
import { ENCOUNTERS } from '../content/encounters';
import { LEADERS, STARTING_LEADERS } from '../content/leaders';
import { PACK_PRICES, STARTING_PACKS } from '../content/packs';
import type { Level, PackId } from '../content/types';
import { floorsCleared, scoreFor } from '../run/endless';
import { nodeById } from '../run/run';
import { levelOf } from '../run/squad';
import type { NodeKind, RunState, Unlocks } from '../run/types';

export interface JournalEntry {
  /** Runs this character fought in. */
  runs: number;
  /** Of those, runs won. */
  wins: number;
  best: Level;
}

export interface RunReport {
  runId: string;
  won: boolean;
  abandoned: boolean;
  endless: boolean;
  rep: number;
  /** Nodes cleared. */
  cleared: number;
  /** Highest floor cleared, and the leaderboard score. */
  floor: number;
  score: number;
}

export interface Profile {
  v: 1;
  rep: number;
  /** Bought or earned, on top of the starting set. */
  unlocked: Unlocks;
  /** Achievement id → the run that earned it and when. */
  achievements: Record<string, { run: string; at: string }>;
  journal: {
    recruits: Record<string, JournalEntry>;
    /** Boss encounter id → times beaten. */
    bosses: Record<string, number>;
    /** Pack pairings played, keyed `a+b` in a fixed order. */
    pairs: Record<string, { runs: number; wins: number }>;
  };
  records: {
    runs: number;
    wins: number;
    mostCleared: number;
    mostRep: number;
    /** First packs of winning runs. */
    wonWith: PackId[];
    bestFloor: number;
    bestScore: number;
  };
  /** Recent runs already recorded, so a reload never pays twice. */
  recorded: string[];
  /** The last recorded run, for the results screen after a reload. */
  last: RunReport | null;
}

export function newProfile(): Profile {
  return {
    v: 1,
    rep: 0,
    unlocked: { packs: [], leaders: [] },
    achievements: {},
    journal: { recruits: {}, bosses: {}, pairs: {} },
    records: { runs: 0, wins: 0, mostCleared: 0, mostRep: 0, wonWith: [], bestFloor: 0, bestScore: 0 },
    recorded: [],
    last: null,
  };
}

/** What a run created now may use. */
export function unlockSnapshot(p: Profile): Unlocks {
  return {
    packs: [...STARTING_PACKS, ...p.unlocked.packs.filter((x) => !STARTING_PACKS.includes(x))],
    leaders: [...STARTING_LEADERS, ...p.unlocked.leaders.filter((x) => !STARTING_LEADERS.includes(x) && LEADERS[x])],
  };
}

/* ---------- Rep ---------- */

/** Rep for each node cleared. Bosses pay the most; the final boss most of all. */
export const REP: Record<NodeKind, number> = { opening: 1, fight: 1, event: 1, market: 1, elite: 2, boss: 5 };
export const FINAL_BOSS_REP = 10;

/** Rep earned so far in this run: every cleared node, kept on defeat. */
export function repFor(run: RunState): number {
  return run.log.reduce((sum, l) => {
    if (l.won === false) return sum;
    const n = nodeById(run, l.node);
    if (!n) return sum;
    return sum + (n.kind === 'boss' && n.chapter === 2 ? FINAL_BOSS_REP : REP[n.kind]);
  }, 0);
}

export const cleared = (run: RunState) => run.log.filter((l) => l.won !== false).length;

/* ---------- Achievements ---------- */

export interface AchievementDef {
  id: string;
  name: string;
  text: string;
  /** A leader this unlocks, usable from the next run. */
  leader?: string;
  done: (run: RunState, p: Profile) => boolean;
}

const beat = (run: RunState, encounter: string) => run.log.some((l) => l.won && nodeById(run, l.node)?.encounter === encounter);
const won = (run: RunState) => run.phase.kind === 'over' && run.phase.won;

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'full_crew', name: 'Full Crew', text: 'Fight with five recruits', done: (run) => run.phase.kind === 'fight' && run.recruits.filter((r) => r.slot.zone !== 'reserve').length >= 5 },
  { id: 'east_district', name: 'East District', text: 'Beat Jin-shao', leader: 'lao_zhou', done: (run) => beat(run, 'c1_boss') },
  { id: 'headliner', name: 'Headliner', text: 'Get a recruit to level 3', done: (run) => run.recruits.some((r) => levelOf(r.copies) === 3) },
  { id: 'the_city', name: 'The City Is Yours', text: 'Beat Tian-dong', done: (run) => beat(run, 'c2_boss') },
  { id: 'deep_end', name: 'Deep End', text: 'Clear floor 20 in endless mode', done: (run) => floorsCleared(run) >= 20 },
  {
    id: 'every_street',
    name: 'Every Street',
    text: 'Win a run starting with each of Miaokou, Molong and Yuejian',
    done: (run, p) => won(run) && STARTING_PACKS.every((pack) => pack === run.packs[0] || p.records.wonWith.includes(pack)),
  },
];
export const ACHIEVEMENT_BY_ID: Record<string, AchievementDef> = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

/**
 * Earns any achievements the run has just met. Returns the new profile and the ids earned now
 * (empty when nothing changed, so callers can skip saving).
 */
export function checkAchievements(p: Profile, run: RunState, now = new Date()): { profile: Profile; earned: string[] } {
  const earned = ACHIEVEMENTS.filter((a) => !p.achievements[a.id] && a.done(run, p)).map((a) => a.id);
  if (!earned.length) return { profile: p, earned };
  const next = structuredClone(p);
  for (const id of earned) {
    next.achievements[id] = { run: run.id, at: now.toISOString() };
    const leader = ACHIEVEMENT_BY_ID[id]!.leader;
    if (leader && !next.unlocked.leaders.includes(leader)) next.unlocked.leaders.push(leader);
  }
  return { profile: next, earned };
}

/* ---------- Recording a finished run ---------- */

const RECORDED_KEEP = 30;
export const pairKey = (a: PackId, b: PackId) => [a, b].sort().join('+');

/**
 * Pays Rep and updates the journal and records for a finished run, exactly once per run id.
 * Achievements are checked too, in case the run ended before they were.
 */
export function recordRun(p: Profile, run: RunState, now = new Date()): Profile {
  if (run.phase.kind !== 'over') throw new Error('The run is still going.');
  if (p.recorded.includes(run.id)) return p;
  const { won, abandoned = false } = run.phase;
  const next = structuredClone(p);
  const rep = repFor(run);

  next.rep += rep;
  next.records.runs++;
  if (won) next.records.wins++;
  next.records.mostCleared = Math.max(next.records.mostCleared, cleared(run));
  next.records.mostRep = Math.max(next.records.mostRep, rep);
  next.records.bestFloor = Math.max(next.records.bestFloor, floorsCleared(run));
  next.records.bestScore = Math.max(next.records.bestScore, scoreFor(run));
  if (won && run.packs[0] && !next.records.wonWith.includes(run.packs[0])) next.records.wonWith.push(run.packs[0]);

  for (const [charId, level] of Object.entries(run.used)) {
    const e = next.journal.recruits[charId] ?? { runs: 0, wins: 0, best: 1 };
    e.runs++;
    if (won) e.wins++;
    e.best = Math.max(e.best, level) as Level;
    next.journal.recruits[charId] = e;
  }
  for (const l of run.log) {
    const enc = l.won ? nodeById(run, l.node)?.encounter : undefined;
    if (enc && ENCOUNTERS[enc]?.kind === 'boss') next.journal.bosses[enc] = (next.journal.bosses[enc] ?? 0) + 1;
  }
  if (run.packs.length === 2) {
    const k = pairKey(run.packs[0]!, run.packs[1]!);
    const e = next.journal.pairs[k] ?? { runs: 0, wins: 0 };
    e.runs++;
    if (won) e.wins++;
    next.journal.pairs[k] = e;
  }

  next.recorded = [...next.recorded, run.id].slice(-RECORDED_KEEP);
  next.last = { runId: run.id, won, abandoned, endless: !!run.phase.endless, rep, cleared: cleared(run), floor: floorsCleared(run), score: scoreFor(run) };
  return checkAchievements(next, run, now).profile;
}

/* ---------- Spending Rep ---------- */

export function packProblem(p: Profile, pack: PackId): string | null {
  const price = PACK_PRICES[pack];
  if (price === undefined) return "That pack isn't for sale.";
  if (p.unlocked.packs.includes(pack)) return 'Already unlocked.';
  if (p.rep < price) return `Needs ${price} Rep.`;
  return null;
}

export function buyPack(p: Profile, pack: PackId): Profile {
  const problem = packProblem(p, pack);
  if (problem) throw new Error(problem);
  const next = structuredClone(p);
  next.rep -= PACK_PRICES[pack]!;
  next.unlocked.packs.push(pack);
  return next;
}
