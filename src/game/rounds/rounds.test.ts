import { describe, expect, it } from 'vitest';
import manifest from '../../generated/art-manifest.json';
import { createBattle, runBattle } from '../battle/engine';
import { CHARACTERS } from '../content/characters';
import type { PackId } from '../content/types';
import { playRounds } from './bot';
import { BASICS, BIG_RULES, BUILDS, combine, COSTS, FINISHED, GROWTH, LEVEL_3, rosterFor, ROUNDS_FACTIONS, ROUNDS_ITEMS } from './content';
import { act, battleInput, buyProblem, COPIES, factions, fieldLimit, fight, giveResult, INTEREST_PER, interest, levelOf, MAX_CREW, newRounds, onField, resale, skillOf, sizeOf, starOf, START_HEALTH, type Action } from './rounds';
import { rivalFor, ROUNDS } from './rivals';
import { loadRounds, ROUNDS_KEY, saveRounds } from './save';
import type { Fighter, RoundsRun } from './types';

const PACKS: PackId[] = ['miaokou', 'molong', 'yuejian'];
const start = (seed = 1) => newRounds({ seed, packs: PACKS });
const fighter = (charId: string, i: number, p: Partial<Fighter> = {}): Fighter => ({ charId, copies: 1, slot: { zone: CHARACTERS[charId]!.row, i }, items: [], joined: i, grown: 0, chained: 0, ...p });
/** A shop-phase run with exactly these fighters on the field, in their usual rows. */
function crew(ids: string[], p: Partial<RoundsRun> = {}, each: Partial<Fighter> = {}): RoundsRun {
  const n = { front: 0, back: 0 };
  const fighters = ids.map((id, k) => ({ ...fighter(id, 0, each), joined: k, slot: { zone: CHARACTERS[id]!.row, i: n[CHARACTERS[id]!.row]++ } }));
  return { ...start(), fighters, crew: 6, nextJoin: ids.length, ...p };
}
const step = (run: RoundsRun, ...a: Action[]) => a.reduce(act, run);
const unit = (run: RoundsRun, id: string) => createBattle(battleInput(run)).units.find((u) => u.side === 'you' && u.id === id)!;

describe('content', () => {
  it('prices every recruit, one of each faction at every cost', () => {
    expect(Object.keys(COSTS).sort()).toEqual(Object.values(CHARACTERS).filter((c) => ['core', 'miaokou', 'molong', 'yuejian', 'jintangchi'].includes(c.pack)).map((c) => c.id).sort());
    for (const p of Object.keys(ROUNDS_FACTIONS)) expect(rosterFor([p as PackId]).filter((id) => CHARACTERS[id]!.pack === p).map((id) => COSTS[id]).sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it('makes a different finished item from every pair of basics, all with art', () => {
    const made = BASICS.flatMap((a, i) => BASICS.slice(i).map((b) => combine(a, b)));
    expect(made.every(Boolean)).toBe(true);
    expect(new Set(made).size).toBe(made.length);
    expect([...made].sort()).toEqual([...FINISHED].sort());
    for (const id of Object.keys(ROUNDS_ITEMS)) expect(manifest.items, id).toContain(id);
  });
  it('has builds of six hireable fighters, led by a star who grows and changes at level 3', () => {
    for (const b of Object.values(BUILDS)) {
      expect(new Set(b.fighters).size, b.id).toBe(6);
      expect(b.fighters.every((id) => rosterFor(b.packs).includes(id)), b.id).toBe(true);
      expect(b.fighters[0]).toBe(b.star);
      expect(GROWTH[b.star] && LEVEL_3[b.star], b.id).toBeTruthy();
      expect(b.items.every((id) => FINISHED.includes(id)), b.id).toBe(true);
      const front = b.fighters.filter((id) => CHARACTERS[id]!.row === 'front').length;
      expect(front, b.id).toBeLessThanOrEqual(3);
      expect(6 - front, b.id).toBeLessThanOrEqual(3);
    }
  });
});

describe('the shop', () => {
  it('opens with four different 1-gold recruits and a free choice of item', () => {
    for (let s = 0; s < 40; s++) {
      const run = start(s);
      expect(run.offers.map((o) => o!.cost)).toEqual([1, 1, 1, 1]);
      expect(new Set(run.offers.map((o) => o!.charId)).size).toBe(4);
      expect(run.loot!.length).toBe(3);
    }
  });
  it('puts the star you pick into the first shop, until you start spending', () => {
    for (const b of Object.values(BUILDS)) expect(act(start(3), { type: 'build', id: b.id }).offers[0]!.charId).toBe(b.star);
    const spent = act(act(start(3), { type: 'reroll' }), { type: 'build', id: 'giant' });
    expect(spent.offers).toEqual(act(start(3), { type: 'reroll' }).offers);
  });
  it('turns copies into levels, and level 3 changes a star’s skill', () => {
    expect([1, 2, 3, 5, 6].map(levelOf)).toEqual([1, 1, 2, 2, 3]);
    expect(skillOf({ charId: 'a_gan', copies: 5 }).name).toBe(CHARACTERS.a_gan!.skill.name);
    expect(skillOf({ charId: 'a_gan', copies: COPIES[2] })).toBe(LEVEL_3.a_gan);
  });
  it('fields only as many as the crew allows, then fills the reserve, then refuses', () => {
    let run: RoundsRun = { ...start(), gold: 99 };
    for (let k = 0; k < 60 && run.fighters.length < 6; k++) {
      const i = run.offers.findIndex((o) => o && !run.fighters.some((f) => f.charId === o.charId));
      run = i >= 0 ? act(run, { type: 'buy', offer: i }) : act(run, { type: 'reroll' });
    }
    expect(onField(run).length).toBe(3);
    const i = run.offers.findIndex((o) => o && !run.fighters.some((f) => f.charId === o.charId));
    const other = i >= 0 ? run : act(run, { type: 'reroll' });
    const j = other.offers.findIndex((o) => o && !other.fighters.some((f) => f.charId === o.charId));
    if (j >= 0) expect(buyProblem(other, j)).toMatch(/No room/);
    const bench = run.fighters.find((f) => f.slot.zone === 'reserve')!;
    expect(() => act(run, { type: 'move', from: bench.slot, to: { zone: 'back', i: 2 } })).toThrow(/Only 3 can fight|Nobody/);
  });
  it('grows the crew with experience, up to six', () => {
    let run: RoundsRun = { ...start(), gold: 200 };
    for (let k = 0; k < 40 && run.crew < MAX_CREW; k++) run = act(run, { type: 'study' });
    expect(run.crew).toBe(6);
    expect(() => act(run, { type: 'study' })).toThrow(/as big as it gets/);
  });
  it('leans toward starred fighters, the build’s star most of all', () => {
    const seen = (build: string | null) => {
      let n = 0;
      for (let s = 0; s < 150; s++) {
        let run = start(s);
        if (build) run = act(run, { type: 'build', id: build });
        run = act(run, { type: 'reroll' });
        if (run.offers.some((o) => o?.charId === 'hai_shu')) n++;
      }
      return n;
    };
    expect(seen('giant')).toBeGreaterThan(seen(null) * 1.2);
  });
  it('gives back what a fighter cost, and their items', () => {
    const run = { ...crew(['hai_shu', 'lao_zhou']), gold: 0 };
    run.fighters[1]!.items = ['pager'];
    const sold = act(run, { type: 'sell', charId: 'lao_zhou' });
    expect(sold.gold).toBe(3);
    expect(sold.bag).toEqual(['pager']);
    expect(resale(fighter('hai_shu', 0, { copies: 3 }))).toBe(2);
  });
});

describe('items', () => {
  it('combine two basics on the same fighter, and three is the most anyone carries', () => {
    let run = { ...crew(['hai_shu']), bag: ['hard_hat', 'hard_hat', 'pager', 'pager', 'gold_chain', 'jade_bangle'] };
    run = step(run, { type: 'give', bag: 0, charId: 'hai_shu' });
    expect(giveResult(run, 0, 'hai_shu')).toEqual({ makes: 'padded_jacket' });
    run = step(run, { type: 'give', bag: 0, charId: 'hai_shu' }, { type: 'give', bag: 0, charId: 'hai_shu' }, { type: 'give', bag: 0, charId: 'hai_shu' }, { type: 'give', bag: 0, charId: 'hai_shu' });
    expect(run.fighters[0]!.items).toEqual(['padded_jacket', 'red_envelope', 'gold_chain']);
    expect(() => act(run, { type: 'give', bag: 0, charId: 'hai_shu' })).toThrow(/three items/);
    expect(act(run, { type: 'take', charId: 'hai_shu', item: 0 }).bag).toEqual(['jade_bangle', 'padded_jacket']);
  });
  it('do what they say in a fight', () => {
    const base = unit(crew(['a_gan']), 'a_gan');
    const strong = unit(crew(['a_gan'], {}, { items: ['padded_jacket', 'bolt_cutters', 'red_envelope'] }), 'a_gan');
    expect(strong.maxHp).toBe(Math.round(base.maxHp * 1.6));
    expect(strong.mods).toMatchObject({ cleavePct: 0.6, stripShield: true, doubleSkill: true, hpAtkPct: 0.04 });
    // Herbal Tea heals its wearer; the Stool hurts whoever hits them.
    const healed = runBattle(battleInput(crew(['hai_shu', 'a_di'], { round: 2 }, { items: ['herbal_tea'] }))).battle.units.filter((u) => u.side === 'you');
    expect(healed.some((u) => u.tally.taken > u.maxHp - Math.max(0, u.hp))).toBe(true);
  });
});

describe('monsters', () => {
  it('grow for the rest of the run, in the way their text says', () => {
    const run = crew(['hai_shu', 'a_gan', 'kun_bo', 'lao_zhang'], { round: 1 }, { copies: 3 });
    const after = step(run, { type: 'fight' }, { type: 'fight_done' });
    const r = fight(act(run, { type: 'fight' }));
    const kos = r.battle.units.find((u) => u.side === 'you' && u.id === 'a_gan')!.tally.kos;
    const of = (id: string) => after.fighters.find((f) => f.charId === id)!;
    expect(r.outcome).toBe('win');
    expect(of('a_gan').grown).toBe(kos);
    expect(of('hai_shu').grown).toBe(1);
    expect(of('kun_bo').grown).toBe(1);
    expect(of('lao_zhang').grown).toBe(0);
    expect(unit(after, 'hai_shu').maxHp).toBeGreaterThan(unit(run, 'hai_shu').maxHp);
    expect(sizeOf(of('hai_shu'))).toBeGreaterThan(sizeOf(run.fighters[0]!));
  });
  it('grow at once during the fight when they grow from knockouts', () => {
    const { battle, log } = fight(crew(['a_gan', 'hai_shu'], { round: 2 }, { copies: 6 }));
    const gan = battle.units.find((u) => u.id === 'a_gan')!;
    expect(gan.tally.kos).toBeGreaterThan(0);
    expect(log.filter((x) => x.e.kind === 'grow' && x.e.uid === gan.uid).length).toBe(gan.tally.kos);
    expect(gan.mods.atkPct!).toBeGreaterThan(unit(crew(['a_gan', 'hai_shu'], { round: 2 }, { copies: 6 }), 'a_gan').mods.atkPct!);
  });
  it('picks the star by what they carry', () => {
    const run = crew(['lao_zhou', 'a_gan', 'hai_shu']);
    run.fighters[1]!.items = ['pager'];
    expect(starOf(run)!.charId).toBe('a_gan');
  });
});

describe('factions', () => {
  const names = (run: RoundsRun) => fight(run).log.flatMap((x) => (x.e.kind === 'rule' && x.e.side === 'you' ? [x.e.name] : []));
  it('do something you can see with four fighters', () => {
    const miaokou = crew(['a_biao', 'kun_bo', 'gui_yi', 'a_shun'], { round: 4 });
    expect(factions(miaokou)[0]).toMatchObject({ pack: 'miaokou', count: 4, on: 2 });
    const b = createBattle(battleInput(miaokou));
    expect(b.units.some((u) => u.side === 'you' && u.id === 'temple_guardian' && u.size! > 1)).toBe(true);
    expect(names(crew(['a_gan', 'a_hao', 'a_jie', 'xiao_zhen'], { round: 8 }))).toContain('Scooter Charge');
    expect(names(crew(['lao_zhang', 'a_jian', 'coco', 'chen_daishu'], { round: 8 }))).toContain('Moonlight');
    expect(names(crew(['a_gan', 'a_hao', 'a_jie'], { round: 8 }))).toEqual([]);
  });
  it('need three with Family Business', () => {
    expect(names(crew(['a_gan', 'a_hao', 'a_jie'], { round: 8, rules: ['family_business'] }, { copies: 3 }))).toContain('Scooter Charge');
  });
  it('never give the guardian a shared helper space', () => {
    const { battle } = fight(crew(['a_biao', 'kun_bo', 'gui_yi', 'a_tai'], { round: 5 }));
    expect(battle.units.filter((u) => u.side === 'you' && u.helper && u.id !== 'temple_guardian').length).toBeGreaterThan(0);
  });
});

describe('rounds', () => {
  it('cost health when lost, pay the same base income, and carry on', () => {
    const run = act(crew(['vivi'], { round: 5, gold: 0 }), { type: 'fight' });
    const after = act(run, { type: 'fight_done' });
    expect(after.last).toMatchObject({ won: false, round: 5 });
    expect(after.health).toBe(START_HEALTH - after.last!.lost);
    expect(after.last!.lost).toBeGreaterThan(2);
    expect(after).toMatchObject({ round: 6, phase: { kind: 'shop' }, streak: -1 });
    expect(after.gold).toBe(after.last!.income.reduce((s, x) => s + x.gold, 0));
    expect(after.gold).toBeGreaterThan(0);
  });
  it('end at zero health', () => {
    const after = step(crew(['vivi'], { round: 9, health: 3 }), { type: 'fight' }, { type: 'fight_done' });
    expect(after).toMatchObject({ health: 0, phase: { kind: 'over', won: false } });
  });
  it('make you beat the last boss, with another try while health lasts', () => {
    const after = step(crew(['vivi'], { round: ROUNDS }), { type: 'fight' }, { type: 'fight_done' });
    expect(after).toMatchObject({ round: ROUNDS, tries: 1, phase: { kind: 'shop' } });
    const strong = crew(['hai_shu', 'a_gan', 'lao_zhang', 'a_jie', 'xiao_zhen', 'a_xiong'], { round: ROUNDS }, { copies: 6, items: ['herbal_tea', 'gold_chain', 'padded_jacket'], grown: 25, chained: 25 });
    expect(step(strong, { type: 'fight' }, { type: 'fight_done' }).phase).toEqual({ kind: 'over', won: true });
  });
  it('pay interest on savings, unless the Loan Shark took it', () => {
    expect([0, INTEREST_PER - 1, INTEREST_PER, INTEREST_PER * 9].map((g) => interest(start(), g))).toEqual([0, 0, 1, 3]);
    expect(interest({ ...start(), rules: ['loan_shark'] }, 99)).toBe(0);
  });
  it('take an unpicked item for you rather than losing it', () => {
    const run = crew(['hai_shu', 'a_di', 'lao_zhang'], {}, { copies: 3 });
    const first = run.loot![0]!;
    expect(step(run, { type: 'fight' }, { type: 'fight_done' }).bag).toEqual([first]);
  });
  it('face the same rivals for the same seed, with bosses at 4, 8 and 12', () => {
    expect([4, 8, 12].every((r) => rivalFor(3, r).boss)).toBe(true);
    expect(Array.from({ length: ROUNDS }, (_, i) => rivalFor(3, i + 1))).toEqual(Array.from({ length: ROUNDS }, (_, i) => rivalFor(3, i + 1)));
    for (let s = 0; s < 30; s++) for (const [a, b] of [[5, 7], [9, 11]] as const) expect(new Set([a, a + 1, b].map((r) => rivalFor(s, r).name)).size).toBe(3);
  });
});

describe('house rules', () => {
  const pickRule = (run: RoundsRun, id: string) => act({ ...run, phase: { kind: 'rule', offer: [id] } }, { type: 'rule', id });
  it('change the game in the way they say', () => {
    const run = crew(['hai_shu', 'lao_zhou', 'a_di', 'lao_zhang', 'a_gan'], { gold: 5 });
    run.fighters[4]!.items = ['pager'];
    const skeleton = pickRule(run, 'skeleton_crew');
    expect(fieldLimit(skeleton)).toBe(3);
    expect(onField(skeleton).length).toBe(3);
    expect(onField(skeleton).some((f) => f.charId === 'a_gan')).toBe(true);
    expect(unit(skeleton, 'a_gan').maxHp).toBeGreaterThanOrEqual(unit(run, 'a_gan').maxHp * 1.9);
    expect(pickRule(run, 'loan_shark').gold).toBe(25);
    expect(pickRule(run, 'hand_me_downs').bag).toEqual(BASICS);
    expect(pickRule({ ...run, crew: 4 }, 'night_school').crew).toBe(5);
    const main = pickRule(run, 'main_character');
    expect(unit(main, 'a_gan').maxHp).toBeGreaterThan(unit(run, 'a_gan').maxHp);
    expect(unit(main, 'hai_shu').maxHp).toBeLessThan(unit(run, 'hai_shu').maxHp);
    expect(Object.keys(BIG_RULES).length).toBeGreaterThanOrEqual(9);
  });
});

describe('whole runs', () => {
  it('finish for every build, and replaying the same seed gives the same run', () => {
    for (const build of Object.keys(BUILDS)) {
      const a = playRounds(start(77), { kind: 'build', build });
      expect(a.phase.kind).toBe('over');
      expect(a.log.length).toBeLessThanOrEqual(ROUNDS + 6);
      expect(playRounds(start(77), { kind: 'build', build })).toEqual(a);
    }
  });
  it('save and load, setting damaged saves aside', () => {
    const data: Record<string, string> = {};
    const store = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v), removeItem: (k: string) => void delete data[k] };
    const run = playRounds(start(5), { kind: 'build', build: 'giant' }, (r) => r.round === 4);
    saveRounds(store, run);
    expect(loadRounds(store)).toEqual(run);
    data[ROUNDS_KEY] = '{oops';
    expect(loadRounds(store)).toBeNull();
    expect(data[`${ROUNDS_KEY}.broken`]).toBe('{oops');
    saveRounds(store, run);
    saveRounds(store, null);
    expect(data[ROUNDS_KEY]).toBeUndefined();
  });
});
