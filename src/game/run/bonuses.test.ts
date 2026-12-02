import { describe, expect, it } from 'vitest';
import { createBattle } from '../battle/engine';
import { CHARACTERS } from '../content/characters';
import { FACTION_TIERS, factionCounts, factionMods, nextTier, tierAt } from '../content/factions';
import { PACKS, packMembers } from '../content/packs';
import { defaultPlan, PLANS, plansFor, targetable } from '../content/plans';
import type { PackId } from '../content/types';
import { loadRun, RUN_VERSION, type Store } from '../profile/save';
import { bonuses, fightBonuses, tierFrom } from './bonuses';
import { playTo } from './bot';
import { fightOutcome, recordOf, replay } from './replay';
import { act, battleFor, newRun } from './run';
import { addRecruit } from './squad';
import type { RunState } from './types';

const atPrep = (pack: PackId = 'miaokou') => playTo(5, pack, 'prep');
/** A run at prep with exactly these recruits, in their usual rows. */
function withCrew(ids: string[]): RunState {
  const run = { ...atPrep(), recruits: [], nextJoin: 0 } as RunState;
  ids.forEach((id) => addRecruit(run, id, 1, 0));
  return run;
}
const yourMods = (run: RunState) => battleFor(run).input.mods!.you!.filter((m) => m.id.startsWith('faction_')).map((m) => m.text);

describe('faction bonuses', () => {
  it('switches on at two and four different fighters, the higher tier replacing the lower', () => {
    expect(factionMods(['a_jie'])).toEqual([]);
    expect(factionMods(['a_jie', 'a_gan']).map((m) => m.mods)).toEqual([{ speedPct: 0.15 }]);
    expect(factionMods(['a_jie', 'a_gan', 'a_hao']).map((m) => m.mods)).toEqual([{ speedPct: 0.15 }]);
    expect(factionMods(['a_jie', 'a_gan', 'a_hao', 'xiao_zhen']).map((m) => m.mods)).toEqual([{ speedPct: 0.4 }]);
    expect(factionMods(['a_jie', 'a_gan', 'kun_bo', 'a_biao']).length).toBe(2);
  });

  it('ignores the core crew and repeated fighters', () => {
    expect(factionCounts(['hai_shu', 'a_di', 'a_jie', 'a_jie'])).toEqual({ molong: 1 });
    expect(tierAt('molong', 5)!.need).toBe(4);
    expect(nextTier('molong', 4)).toBeNull();
  });

  it('gives every faction a player can pick two tiers', () => {
    for (const pack of ['miaokou', 'molong', 'yuejian', 'jintangchi'] as PackId[]) {
      expect(FACTION_TIERS[pack]!.map((t) => t.need)).toEqual([2, 4]);
      expect(packMembers(pack).length).toBeGreaterThanOrEqual(4);
    }
  });

  it('counts only who will fight: not the reserve, and not someone sitting out', () => {
    const run = withCrew(['a_biao', 'kun_bo']);
    expect(yourMods(run)).toEqual([FACTION_TIERS.miaokou![0].text]);
    const benched = act(run, { type: 'move', from: run.recruits[1]!.slot, to: { zone: 'reserve', i: 0 } });
    expect(yourMods(benched)).toEqual([]);
    expect(yourMods({ ...run, pending: { label: '', sitOut: 'kun_bo' } as RunState['pending'] })).toEqual([]);
  });

  it('reaches the fighters themselves, and never the rivals', () => {
    const { input } = battleFor(withCrew(['a_biao', 'kun_bo']));
    const biao = createBattle(input).units.find((u) => u.side === 'you' && u.id === 'a_biao')!;
    expect(biao.shield).toBeGreaterThanOrEqual(Math.round(biao.maxHp * 0.08));
    expect(input.mods!.them!.some((m) => m.id.startsWith('faction_'))).toBe(false);
  });

  it('lists progress, and says who would switch a tier on', () => {
    const run = withCrew(['hai_shu', 'a_biao']);
    const miaokou = bonuses(run).find((b) => b.pack === 'miaokou')!;
    expect(miaokou).toMatchObject({ active: false, count: 1, need: 2 });
    expect(tierFrom(run, 'kun_bo')).toMatchObject({ pack: 'miaokou', tier: { need: 2 } });
    expect(tierFrom(run, 'a_biao')).toBeNull();
    expect(tierFrom(run, 'a_di')).toBeNull();
    expect(bonuses(withCrew(['a_biao', 'kun_bo', 'a_tai'])).find((b) => b.pack === 'miaokou')).toMatchObject({ active: true, count: 3, need: 4 });
  });
});

describe('the fight strip', () => {
  it('shows only what helps in the fight', () => {
    const run = { ...withCrew(['a_biao', 'kun_bo', 'lao_zhang']), mods: ['side_hustle', 'back_door'] };
    expect(bonuses(run).map((b) => b.id)).toEqual(['faction_miaokou', 'faction_yuejian', 'perk', 'side_hustle', 'back_door']);
    expect(fightBonuses(run).map((b) => b.id)).toEqual(['faction_miaokou', 'back_door']);
    expect(fightBonuses({ ...run, leader: 'lao_zhou' }).map((b) => b.id)).toContain('perk');
  });
});

describe('team plans', () => {
  it('are five fighters who can all be bought, fit the rows, and switch on their factions', () => {
    for (const p of Object.values(PLANS)) {
      expect(new Set(p.fighters).size, p.id).toBe(5);
      expect(p.fighters.every((id) => targetable(p.packs).includes(id)), p.id).toBe(true);
      const front = p.fighters.filter((id) => CHARACTERS[id]!.row === 'front').length;
      expect(front, p.id).toBeGreaterThanOrEqual(2);
      expect(front, p.id).toBeLessThanOrEqual(3);
      expect(factionMods(p.fighters).map((m) => m.id).sort(), p.id).toEqual(p.packs.map((x) => `faction_${x}`).sort());
    }
  });

  it('cover each faction twice and every pair of factions once', () => {
    const packs: PackId[] = ['miaokou', 'molong', 'yuejian', 'jintangchi'];
    for (const p of packs) expect(plansFor([p]).length).toBe(2);
    for (const [i, a] of packs.entries()) for (const b of packs.slice(i + 1)) expect(plansFor([a, b])[0]!.packs.length).toBe(2);
  });

  it('start a run on the plan that uses the opening crew', () => {
    for (const pack of ['miaokou', 'molong', 'yuejian'] as PackId[]) {
      const run = newRun({ seed: 1, leader: 'hai_shu', pack });
      expect(run.plan).toBe(`${pack}_basics`);
      expect(run.targets).toEqual(expect.arrayContaining(['hai_shu', 'a_di', PACKS[pack].starter]));
    }
    expect(defaultPlan(['core'], [])).toBeNull();
  });

  it('can be switched, dropped and edited by hand', () => {
    let run = playTo(5, 'miaokou', 'shop');
    run = act(run, { type: 'plan', id: 'miaokou_all_in' });
    expect(run.targets).toEqual(PLANS.miaokou_all_in!.fighters);
    run = act(run, { type: 'target', charId: 'jackpot' });
    run = act(run, { type: 'target', charId: 'hai_shu' });
    expect(run.targets).toContain('jackpot');
    expect(run.targets).not.toContain('hai_shu');
    expect(act(run, { type: 'plan', id: null })).toMatchObject({ plan: null, targets: [] });
    expect(() => act(run, { type: 'plan', id: 'molong_basics' })).toThrow(/faction you don't have/);
    expect(() => act(run, { type: 'target', charId: 'a_jie' })).toThrow(/can't appear/);
  });

  it("never change the game: the shop, the history and the replay don't notice them", () => {
    const run = playTo(5, 'miaokou', 'shop');
    const planned = act(act(run, { type: 'plan', id: 'miaokou_all_in' }), { type: 'target', charId: 'jackpot' });
    expect(planned.history).toEqual(run.history);
    expect(act(planned, { type: 'reroll' }).shop).toEqual(act(run, { type: 'reroll' }).shop);

    let real = newRun({ seed: 3, leader: 'hai_shu', pack: 'yuejian' });
    real = act(real, { type: 'plan', id: 'yuejian_all_in' });
    real = act(real, { type: 'start_mod', id: real.phase.kind === 'start_mod' ? real.phase.offer[0]! : '' });
    real = act(real, { type: 'fight_result', ...fightOutcome(real) });
    real = act(real, { type: 'target', charId: 'jackpot' });
    real = act(real, { type: 'abandon' });
    expect(replay(recordOf(real)!).score).toBe(1);
  });
});

describe('save migration to version 3', () => {
  it('loads a version 2 run without a plan or a replayable history, and it can carry on', () => {
    const { plan: _p, targets: _t, ...rest } = playTo(5, 'miaokou', 'shop');
    const store: Store = { getItem: () => JSON.stringify({ ...rest, v: 2 }), setItem: () => undefined, removeItem: () => undefined };
    const loaded = loadRun(store).value!;
    expect(loaded).toMatchObject({ v: RUN_VERSION, plan: null, targets: [], history: null });
    expect(act(loaded, { type: 'plan', id: 'miaokou_basics' }).targets.length).toBe(5);
    expect(act(loaded, { type: 'leave_shop' }).phase.kind).toBe('map');
  });
});
