/**
 * Replays a run from its seed and recorded actions, re-running every battle, so a leaderboard
 * server can verify a submitted score without trusting the browser (combat and every random draw
 * are deterministic). The same code runs in the game, the tests and the server.
 */
import { runBattle } from '../battle/engine';
import type { PackId } from '../content/types';
import { fightTime, floorsCleared, scoreFor } from './endless';
import { act, battleFor, newRun, type Action } from './run';
import type { RunState, Unlocks } from './types';

/** What a client submits: enough to rebuild the run from scratch. */
export interface RunRecord {
  id: string;
  seed: number;
  leader: string;
  pack: PackId;
  unlocks: Unlocks;
  history: Action[];
}

export interface Verified {
  run: RunState;
  score: number;
  floor: number;
  ms: number;
}

/** The record for a finished run, or null if it can't be replayed (no history, or not over). */
export function recordOf(run: RunState): RunRecord | null {
  if (!run.history || run.phase.kind !== 'over' || !run.packs[0]) return null;
  return { id: run.id, seed: run.seed, leader: run.leader, pack: run.packs[0], unlocks: run.unlocks, history: run.history };
}

/** Battle length of the fight about to be resolved, as the game computes it. */
export function fightOutcome(run: RunState): { won: boolean; ms: number } {
  const r = runBattle(battleFor(run).input);
  return { won: r.outcome === 'win', ms: r.t };
}

/**
 * Rebuilds the run action by action. Throws if any action is refused, if a claimed fight result or
 * length doesn't match the battle, or if the run doesn't end.
 */
export function replay(rec: RunRecord): Verified {
  let run = newRun({ seed: rec.seed, leader: rec.leader, pack: rec.pack, id: rec.id, unlocks: rec.unlocks });
  rec.history.forEach((a, i) => {
    if (a.type === 'fight_result') {
      const real = fightOutcome(run);
      if (a.won !== real.won || (a.ms !== undefined && a.ms !== real.ms)) throw new Error(`Action ${i}: the fight result doesn't match the battle.`);
    }
    run = act(run, a);
  });
  if (run.phase.kind !== 'over') throw new Error("The run isn't over.");
  return { run, score: scoreFor(run), floor: floorsCleared(run), ms: fightTime(run) };
}
