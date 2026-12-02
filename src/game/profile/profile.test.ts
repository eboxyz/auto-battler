import { describe, expect, it } from 'vitest';
import { act, battleFor, DEFAULT_UNLOCKS, newRun, options, packOffer } from '../run/run';
import type { RunState, Unlocks } from '../run/types';
import { buyPack, checkAchievements, newProfile, packProblem, recordRun, repFor, unlockSnapshot, type Profile } from './profile';
import { loadProfile, loadRun, migrate, PROFILE_KEY, RUN_KEY, saveProfile, saveRun, type Store } from './save';

/** Plays on, winning (or losing at `loseAt`) every fight and taking the first option, until `until`. */
function play(run: RunState, opts: { loseAt?: string; until?: (r: RunState) => boolean } = {}): RunState {
  for (let guard = 0; guard < 300 && run.phase.kind !== 'over' && !opts.until?.(run); guard++) {
    const p = run.phase;
    if (p.kind === 'victory') run = act(run, { type: 'finish' });
    else if (p.kind === 'start_mod' || p.kind === 'mod_pick') run = act(run, { type: p.kind, id: p.offer[0]! });
    else if (p.kind === 'pack_pick') run = act(run, { type: 'pack_pick', pack: p.offer[0]! });
    else if (p.kind === 'map') run = act(run, { type: 'choose_node', node: options(run)[0]!.id });
    else if (p.kind === 'prep') run = act(run, { type: 'fight' });
    else if (p.kind === 'fight') run = act(run, { type: 'fight_result', won: p.node !== opts.loseAt });
    else if (p.kind === 'event') run = act(run, { type: 'event_choice', choice: 'leave' });
    else if (p.kind === 'shop') {
      // Hire whoever is affordable so the squad fills up.
      const i = run.shop!.offers.findIndex((o) => o?.kind === 'recruit' && o.price <= run.gold && run.recruits.length < 7 && !run.recruits.some((r) => r.charId === o.charId));
      run = i >= 0 ? act(run, { type: 'buy', offer: i }) : act(run, { type: 'leave_shop' });
    }
  }
  return run;
}
const start = (unlocks?: Unlocks, leader = 'hai_shu', id = 'run-1') => newRun({ seed: 7, leader, pack: 'molong', id, unlocks });

function memoryStore(init: Record<string, string> = {}): Store & { data: Record<string, string> } {
  const data = { ...init };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v), removeItem: (k) => void delete data[k] };
}

describe('Rep and recording', () => {
  it('pays Rep for every cleared node, most for bosses, and only once per run', () => {
    const run = play(start());
    expect(run.phase).toEqual({ kind: 'over', won: true });
    // Ten nodes: two bosses (5 + 10), up to two elites (2 each), the rest 1 each.
    expect(repFor(run)).toBeGreaterThanOrEqual(23);
    const once = recordRun(newProfile(), run);
    expect(once.rep).toBe(repFor(run));
    expect(recordRun(once, run)).toBe(once);
    expect(once.records).toMatchObject({ runs: 1, wins: 1, mostCleared: 10 });
    expect(once.last).toMatchObject({ runId: 'run-1', won: true, cleared: 10 });
  });

  it('keeps Rep earned before a defeat, and records abandoned runs like defeats', () => {
    let run = play(start(), { until: (r) => r.chapter === 1 && r.step === 2 && r.phase.kind === 'fight' });
    run = act(run, { type: 'fight_result', won: false });
    const p = recordRun(newProfile(), run);
    expect(p.rep).toBe(2); // opening + one node
    expect(p.records).toMatchObject({ runs: 1, wins: 0 });

    const quit = act(play(start(undefined, 'hai_shu', 'run-2'), { until: (r) => r.phase.kind === 'shop' }), { type: 'abandon' });
    expect(quit.phase).toEqual({ kind: 'over', won: false, abandoned: true });
    expect(recordRun(p, quit).rep).toBe(3);
  });

  it('fills the journal: who fought and their best level, bosses beaten, pack pairings', () => {
    const run = play(start());
    const p = recordRun(newProfile(), run);
    expect(Object.keys(p.journal.recruits)).toEqual(expect.arrayContaining(['hai_shu', 'a_di']));
    expect(p.journal.recruits.hai_shu).toEqual({ runs: 1, wins: 1, best: 1 });
    expect(p.journal.bosses).toEqual({ c1_boss: 1, c2_boss: 1 });
    expect(Object.keys(p.journal.pairs)).toHaveLength(1);
  });
});

describe('unlocks', () => {
  it('beating Jin-shao unlocks Lao Zhou for the next run, not this one', () => {
    let p: Profile = newProfile();
    const run = play(start(unlockSnapshot(p)), { until: (r) => r.phase.kind === 'pack_pick' });
    const res = checkAchievements(p, run);
    expect(res.earned).toContain('east_district');
    p = res.profile;
    expect(unlockSnapshot(p).leaders).toEqual(['hai_shu', 'lao_zhou']);
    // The run in progress keeps its snapshot.
    expect(run.unlocks.leaders).toEqual(['hai_shu']);
    expect(() => start(run.unlocks, 'lao_zhou')).toThrow(/isn't unlocked/);
    expect(start(unlockSnapshot(p), 'lao_zhou').recruits.map((r) => r.charId)).toEqual(['lao_zhou', 'intern', 'a_jie']);
    // Earned once.
    expect(checkAchievements(p, run).earned).toEqual([]);
  });

  it('sells Jin Tangchi for Rep; it joins the next run\'s second-pack choice', () => {
    expect(packProblem(newProfile(), 'jintangchi')).toBe('Needs 20 Rep.');
    expect(packProblem(newProfile(), 'molong')).toMatch(/isn't for sale/);
    const p = buyPack({ ...newProfile(), rep: 25 }, 'jintangchi');
    expect(p.rep).toBe(5);
    expect(packProblem(p, 'jintangchi')).toBe('Already unlocked.');
    const before = play(start(), { until: (r) => r.phase.kind === 'pack_pick' });
    expect(packOffer(before)).not.toContain('jintangchi');
    const after = play(start(unlockSnapshot(p)), { until: (r) => r.phase.kind === 'pack_pick' });
    expect(packOffer(after)).toContain('jintangchi');
    expect(() => newRun({ seed: 1, leader: 'hai_shu', pack: 'jintangchi' })).toThrow(/isn't unlocked/);
    expect(newRun({ seed: 1, leader: 'hai_shu', pack: 'jintangchi', unlocks: unlockSnapshot(p) }).packs).toEqual(['jintangchi']);
  });

  it('gives Lao Zhou\'s perk to the squad in battle', () => {
    const run = play(start(unlockSnapshot({ ...newProfile(), unlocked: { packs: [], leaders: ['lao_zhou'] } }), 'lao_zhou'), { until: (r) => r.phase.kind === 'fight' });
    expect(battleFor(run).input.mods?.you?.find((m) => m.id === 'perk')?.mods).toEqual({ chargePct: 0.15 });
  });

  it('earns Full Crew when five recruits fight', () => {
    const run = play(start(), { until: (r) => r.phase.kind === 'fight' && r.recruits.filter((x) => x.slot.zone !== 'reserve').length >= 5 });
    expect(run.phase.kind).toBe('fight');
    expect(checkAchievements(newProfile(), run).earned).toContain('full_crew');
  });
});

describe('the fight lock', () => {
  it('locks the squad once a fight starts, so a reload replays the same battle', () => {
    let run = play(start(), { until: (r) => r.phase.kind === 'prep' });
    const prepared = battleFor(run).input;
    run = act(run, { type: 'fight' });
    expect(battleFor(run).input).toEqual(prepared);
    const back = run.recruits.find((r) => r.slot.zone === 'back')!;
    expect(() => act(run, { type: 'move', from: back.slot, to: { zone: 'reserve', i: 0 } })).toThrow(/during fight/);
    const reloaded = JSON.parse(JSON.stringify(run)) as RunState;
    expect(battleFor(reloaded).input).toEqual(prepared);
  });

  it('starts the opening without preparation', () => {
    const run = act(start(), { type: 'start_mod', id: (start().phase as { offer: string[] }).offer[0]! });
    expect(run.phase.kind).toBe('fight');
  });
});

describe('saves', () => {
  it('round-trips the profile and the run separately', () => {
    const store = memoryStore();
    const run = play(start(), { until: (r) => r.phase.kind === 'shop' });
    const p = { ...newProfile(), rep: 12 };
    expect(saveProfile(store, p) && saveRun(store, run)).toBe(true);
    expect(loadProfile(store).value).toEqual(p);
    expect(loadRun(store).value).toEqual(run);
    expect(Object.keys(store.data).sort()).toEqual([PROFILE_KEY, RUN_KEY]);
  });

  it('starts fresh when nothing is saved or storage is unavailable', () => {
    expect(loadProfile(memoryStore()).value).toEqual(newProfile());
    expect(loadRun(null).value).toBeNull();
    expect(saveRun(null, start())).toBe(false);
  });

  it('sets aside saves it cannot read instead of overwriting them', () => {
    const store = memoryStore({ [RUN_KEY]: '{oops', [PROFILE_KEY]: JSON.stringify({ ...newProfile(), v: 99 }) });
    const run = loadRun(store);
    expect(run.value).toBeNull();
    expect(run.problem).toBeTruthy();
    expect(store.data[`${RUN_KEY}.broken`]).toBe('{oops');
    const prof = loadProfile(store);
    expect(prof.problem).toMatch(/newer version/);
    expect(prof.value).toEqual(newProfile());
    expect(store.data[PROFILE_KEY]).toBeUndefined();
  });

  it('migrates old versions one step at a time', () => {
    const steps = { 1: (d: Record<string, unknown>) => ({ ...d, a: 1 }), 2: (d: Record<string, unknown>) => ({ ...d, b: (d.a as number) + 1 }) };
    expect(migrate({ v: 1 }, 3, steps)).toEqual({ v: 3, a: 1, b: 2 });
    expect(() => migrate({ v: 1 }, 3, { 1: steps[1] })).toThrow(/No migration from version 2/);
    expect(() => migrate({}, 1, {})).toThrow(/No version/);
  });

  it('fills in fields added to the profile within a version', () => {
    const old = newProfile() as Partial<Profile>;
    const { wonWith: _, ...records } = old.records!;
    const store = memoryStore({ [PROFILE_KEY]: JSON.stringify({ ...old, records }) });
    expect(loadProfile(store).value.records.wonWith).toEqual([]);
  });

  it('defaults runs created without a profile to the starting unlocks', () => {
    expect(start().unlocks).toEqual(DEFAULT_UNLOCKS);
  });
});
