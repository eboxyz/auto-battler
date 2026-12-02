import { describe, expect, it } from 'vitest';
import { RUN_KEY, RUN_VERSION, loadRun, type Store } from '../profile/save';
import { CAMPAIGN_CHAPTERS, ENDLESS_RAMP, floorOf, floorsCleared, makeEndlessChapter, scoreFor } from './endless';
import { fightOutcome, recordOf, replay } from './replay';
import { act, battleFor, newRun, options, type Action } from './run';
import type { RunState } from './types';

/**
 * Plays with real battles, hiring whoever is affordable, taking the first option and choice.
 * Stops when `until` holds, or when the run ends.
 */
function play(run: RunState, opts: { until?: (r: RunState) => boolean; keepGoing?: boolean; alwaysWin?: boolean } = {}): RunState {
  for (let guard = 0; guard < 2000 && run.phase.kind !== 'over' && !opts.until?.(run); guard++) {
    const p = run.phase;
    if (p.kind === 'victory') run = act(run, { type: opts.keepGoing ? 'endless' : 'finish' });
    else if (p.kind === 'start_mod' || p.kind === 'mod_pick') run = act(run, { type: p.kind, id: p.offer[0]! });
    else if (p.kind === 'pack_pick') run = act(run, { type: 'pack_pick', pack: p.offer[0]! });
    else if (p.kind === 'map') run = act(run, { type: 'choose_node', node: options(run)[0]!.id });
    else if (p.kind === 'prep') run = act(run, { type: 'fight' });
    else if (p.kind === 'fight') run = act(run, { type: 'fight_result', ...(opts.alwaysWin ? { won: true } : fightOutcome(run)) });
    else if (p.kind === 'event') run = act(run, { type: 'event_choice', choice: 'leave' });
    else if (p.kind === 'shop') {
      const i = run.shop!.offers.findIndex((o) => o?.kind === 'recruit' && o.price <= run.gold && run.recruits.length < 7);
      run = i >= 0 ? act(run, { type: 'buy', offer: i }) : act(run, { type: 'leave_shop' });
    }
  }
  return run;
}
const start = (seed = 3) => newRun({ seed, leader: 'hai_shu', pack: 'miaokou', id: `run-${seed}` });
const atVictory = (seed = 3) => play(start(seed), { alwaysWin: true, until: (r) => r.phase.kind === 'victory' });

describe('floors and score', () => {
  it('numbers floors through the chapters and scores each cleared floor by its number', () => {
    expect(floorOf({ chapter: 1, step: 0 })).toBe(1);
    expect(floorOf({ chapter: 2, step: 4 })).toBe(10);
    expect(floorOf({ chapter: 3, step: 0 })).toBe(11);
    const run = atVictory();
    expect(floorsCleared(run)).toBe(10);
    // Floors 1–10, elites (floors 4 and 9) doubled, bosses (5 and 10) tripled.
    expect(scoreFor(run)).toBe(1 + 2 + 3 + 4 * 2 + 5 * 3 + 6 + 7 + 8 + 9 * 2 + 10 * 3);
  });
});

describe('after Tian-dong', () => {
  it('offers the choice: start over ends the run as a win', () => {
    const run = atVictory();
    expect(run.phase.kind).toBe('victory');
    expect(act(run, { type: 'finish' }).phase).toEqual({ kind: 'over', won: true });
  });

  it('keeps going: a house rule, the shop, then generated endless chapters', () => {
    let run = act(atVictory(), { type: 'endless' });
    expect(run.endless).toBe(true);
    expect(run.phase.kind).toBe('mod_pick');
    run = play(run, { alwaysWin: true, until: (r) => r.chapter === 3 && r.phase.kind === 'map' });
    const ch3 = run.map[2]!;
    expect(ch3.map((s) => s.map((n) => n.kind))).toEqual([['fight'], ['fight', 'event'], ['fight'], ['elite', 'market'], ['boss']]);
    for (const n of ch3.flat().filter((x) => x.rival)) {
      expect(n.rival!.chapter).toBe(3);
      expect(n.rival!.squad.every((u) => u.level >= 2)).toBe(true);
      expect(n.rival!.ramp).toBeCloseTo(ENDLESS_RAMP);
    }
    expect(ch3[3]![0]!.rival!.extraMods).toHaveLength(1);
    expect(ch3[4]![0]!.encounter).toBe('c1_boss');
    // Battles use the generated squad.
    run = act(run, { type: 'choose_node', node: ch3[0]![0]!.id });
    expect(battleFor(run).encounter).toBe(run.map[2]![0]![0]!.rival);
    expect(battleFor(run).input.mods?.them?.some((m) => m.id === 'hardened')).toBe(true);
  });

  it('generates the same chapter from the same seed, and different rivals for different seeds', () => {
    const a = makeEndlessChapter(5, 4, ['miaokou', 'molong'], []);
    expect(makeEndlessChapter(5, 4, ['miaokou', 'molong'], [])).toEqual(a);
    expect(a[4]![0]!.encounter).toBe('c2_boss');
    expect(a.flat().filter((n) => n.rival).every((n) => n.rival!.squad.every((u) => u.level === 3))).toBe(true);
    const squads = (seed: number) => makeEndlessChapter(seed, 4, ['miaokou', 'molong'], []).flat().flatMap((n) => n.rival?.squad.map((u) => u.charId) ?? []).join();
    expect(new Set([1, 2, 3, 4, 5, 6].map(squads)).size).toBeGreaterThan(1);
  });

  it('ends an endless run at the first loss, still as a win; giving up does the same', () => {
    let run = play(act(atVictory(), { type: 'endless' }), { alwaysWin: true, until: (r) => r.phase.kind === 'fight' && r.chapter > CAMPAIGN_CHAPTERS });
    const lost = act(run, { type: 'fight_result', won: false, ms: 9000 });
    expect(lost.phase).toEqual({ kind: 'over', won: true, endless: true });
    expect(lost.log[lost.log.length - 1]).toMatchObject({ won: false, ms: 9000 });
    expect(act(run, { type: 'abandon' }).phase).toEqual({ kind: 'over', won: true, abandoned: true, endless: true });
    run = atVictory();
    expect(act(run, { type: 'abandon' }).phase).toEqual({ kind: 'over', won: true });
  });
});

describe('replay', () => {
  it('rebuilds a finished run from its record, with the same score', () => {
    const run = play(start(11), { keepGoing: true });
    expect(run.phase.kind).toBe('over');
    const rec = recordOf(run)!;
    const v = replay(JSON.parse(JSON.stringify(rec)));
    expect(v.run).toEqual(run);
    expect(v.score).toBe(scoreFor(run));
    expect(v.floor).toBe(floorsCleared(run));
    expect(v.ms).toBeGreaterThan(0);
  });

  it('rejects a faked fight result or length, and runs that are not over', () => {
    const run = play(start(12), { keepGoing: true });
    const rec = recordOf(run)!;
    const firstFight = rec.history.findIndex((a) => a.type === 'fight_result');
    const fake = (patch: { ms?: number; won?: boolean }) => ({ ...rec, history: rec.history.map((a, i): Action => (i === firstFight ? ({ ...a, ...patch } as Action) : a)) });
    expect(() => replay(fake({ ms: 1 }))).toThrow(/doesn't match/);
    const lastFight = rec.history.map((a) => a.type).lastIndexOf('fight_result');
    const cheat = { ...rec, history: rec.history.map((a, i): Action => (i === lastFight ? ({ ...a, won: true } as Action) : a)) };
    expect(() => replay(cheat)).toThrow();
    expect(() => replay({ ...rec, history: rec.history.slice(0, 5) })).toThrow(/isn't over/);
    expect(recordOf(play(start(13), { until: (r) => r.phase.kind === 'shop' }))).toBeNull();
  });
});

describe('save migration from version 1', () => {
  it('loads a version 1 run: not endless, no history, so it can finish but not be replayed', () => {
    const now = play(start(14), { until: (r) => r.phase.kind === 'shop' });
    const { endless: _e, history: _h, plan: _p, targets: _t, ...rest } = now;
    const store: Store = { getItem: () => JSON.stringify({ ...rest, v: 1 }), setItem: () => undefined, removeItem: () => undefined };
    void RUN_KEY;
    const loaded = loadRun(store).value!;
    expect(loaded.v).toBe(RUN_VERSION);
    expect(loaded.endless).toBe(false);
    expect(loaded.history).toBeNull();
    const done = act(loaded, { type: 'abandon' });
    expect(done.history).toBeNull();
    expect(recordOf(done)).toBeNull();
  });
});
