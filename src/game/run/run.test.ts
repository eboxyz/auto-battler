import { describe, expect, it } from 'vitest';
import { createBattle } from '../battle/engine';
import { CHARACTERS } from '../content/characters';
import { ITEMS } from '../content/items';
import { TEAM_MODS } from '../content/modifiers';
import { packMembers } from '../content/packs';
import { dropInChar, EVENTS, expenseOptions } from './events';
import { act, battleFor, currentNode, eventChoices, fightGold, newRun, options, type Action } from './run';
import { offerProblem, roomToHire, shopPool } from './shop';
import { levelOf, owned, resale } from './squad';
import type { MapNode, RunState } from './types';

const SEED = 12345;
const start = (pack: 'miaokou' | 'molong' | 'yuejian' = 'miaokou', seed = SEED) => newRun({ seed, leader: 'hai_shu', pack });
const step = (run: RunState, ...actions: Action[]) => actions.reduce(act, run);
/** Picks the given starting modifier (or the first on offer) and wins the opening. */
function afterOpening(mod = 'regulars_discount', pack: 'miaokou' | 'molong' | 'yuejian' = 'miaokou'): RunState {
  const run = withStartOffer(start(pack), mod);
  return step(run, { type: 'start_mod', id: mod }, { type: 'fight_result', won: true });
}
/** Each run offers one of the two gold modifiers; tests pick the one they need. */
const withStartOffer = (run: RunState, mod: string): RunState => ({ ...run, phase: { kind: 'start_mod', offer: [mod] } });
/** Leaves the shop and walks to the first node of `kind` at the next step. */
function goTo(run: RunState, kind: MapNode['kind']): RunState {
  const r = run.phase.kind === 'shop' ? act(run, { type: 'leave_shop' }) : run;
  const node = options(r).find((n) => n.kind === kind);
  if (!node) throw new Error(`No ${kind} at chapter ${r.chapter} step ${r.step}`);
  return act(r, { type: 'choose_node', node: node.id });
}
/** Forces this run's next event node to be a particular event. */
function withEvent(run: RunState, id: string, lucky = false): RunState {
  const r = structuredClone(run);
  const node = r.map[r.chapter - 1]![r.step + (r.phase.kind === 'shop' ? 1 : 0)]!.find((n) => n.kind === 'event')!;
  node.event = id;
  node.lucky = lucky;
  return r;
}
const recruit = (run: RunState, id: string) => run.recruits.find((r) => r.charId === id);

describe('starting a run', () => {
  it("starts with the leader and partner, the pack's starter, and three starting modifiers", () => {
    const run = start();
    expect(run.recruits.map((r) => [r.charId, r.slot.zone])).toEqual([
      ['hai_shu', 'front'],
      ['a_di', 'back'],
      ['a_biao', 'front'],
    ]);
    expect(start('molong').recruits[2]!.charId).toBe('a_jie');
    expect(start('yuejian').recruits[2]!.charId).toBe('lao_zhang');
    expect(run.recruits.every((r) => r.invested === 0)).toBe(true);
    expect(run.phase.kind).toBe('start_mod');
    const offer = run.phase.kind === 'start_mod' ? run.phase.offer.map((id) => TEAM_MODS[id]!.group) : [];
    expect(offer[0]).toBe('economy');
    expect(['front', 'back']).toContain(offer[1]);
    expect(['team', 'rule']).toContain(offer[2]);
  });

  it('never offers Temple Fair without a summoner', () => {
    for (let seed = 0; seed < 60; seed++) {
      const run = start('molong', seed);
      expect(run.phase.kind === 'start_mod' && run.phase.offer).not.toContain('temple_fair');
    }
  });

  it('builds the fixed chapter shape', () => {
    const ch = start().map[0]!;
    expect(ch.map((s) => s.map((n) => n.kind))).toEqual([['opening'], ['fight', 'event'], ['fight'], ['elite', 'market'], ['boss']]);
    expect(ch[1]![0]!.encounter).not.toBe(ch[2]![0]!.encounter);
    expect(ch[3]![1]!.pack).toBe('miaokou');
  });

  it('draws the same run from the same seed', () => {
    expect(JSON.stringify(start('yuejian', 7))).toBe(JSON.stringify(start('yuejian', 7)));
    expect(JSON.stringify(afterOpening())).toBe(JSON.stringify(afterOpening()));
  });

  it('goes straight into the opening fight, then pays the opening gold', () => {
    const run = act(withStartOffer(start(), 'regulars_discount'), { type: 'start_mod', id: 'regulars_discount' });
    expect(run.phase).toEqual({ kind: 'fight', node: 'c1s0a' });
    const won = act(run, { type: 'fight_result', won: true });
    expect(won.gold).toBe(9);
    expect(afterOpening('side_hustle').gold).toBe(10);
  });
});

describe('the shop', () => {
  it('guarantees a recruit from your pack in the first shop and never repeats a character', () => {
    for (let seed = 0; seed < 40; seed++) {
      const run = step(withStartOffer(newRun({ seed, leader: 'hai_shu', pack: 'yuejian' }), 'side_hustle'), { type: 'start_mod', id: 'side_hustle' }, { type: 'fight_result', won: true });
      const ids = run.shop!.offers.flatMap((o) => (o?.kind === 'recruit' ? [o.charId] : []));
      expect(ids).toHaveLength(3);
      expect(new Set(ids).size).toBe(3);
      expect(ids.some((id) => CHARACTERS[id]!.pack === 'yuejian')).toBe(true);
      expect(ids.some((id) => owned(run, id))).toBe(false);
      expect(run.shop!.offers.filter((o) => o?.kind === 'item')).toHaveLength(1);
    }
  });

  it('leans the first offer toward someone you own, after the first shop', () => {
    let run = goTo(afterOpening(), 'fight');
    run = step(run, { type: 'fight_result', won: true });
    for (let i = 0; i < 6; i++) {
      run = { ...run, gold: 1 };
      run = act(run, { type: 'reroll' });
      const first = run.shop!.offers[0];
      expect(first?.kind === 'recruit' && ['hai_shu', 'a_di', 'a_biao'].includes(first.charId)).toBe(true);
    }
  });

  it('counts open fighting slots only while a new recruit is on offer and affordable', () => {
    const run = afterOpening();
    expect(roomToHire(run)).toBe(2);
    expect(roomToHire({ ...run, gold: 2 })).toBe(0);
    const bought = act(run, { type: 'buy', offer: 0 });
    expect(roomToHire(bought)).toBe(1);
  });

  it('sells pairs and sometimes a special once the second pack has joined, never before', () => {
    let early = afterOpening();
    let late = start();
    for (let guard = 0; guard < 200 && !(late.phase.kind === 'shop' && late.packs.length === 2); guard++) {
      const p = late.phase;
      if (p.kind === 'start_mod' || p.kind === 'mod_pick') late = act(late, { type: p.kind, id: p.offer[0]! });
      else if (p.kind === 'pack_pick') late = act(late, { type: 'pack_pick', pack: p.offer[0]! });
      else if (p.kind === 'map') late = act(late, { type: 'choose_node', node: options(late)[0]!.id });
      else if (p.kind === 'prep' || p.kind === 'fight') late = act(late, { type: 'fight_result', won: true });
      else if (p.kind === 'shop') late = act(late, { type: 'leave_shop' });
    }
    const pair = late.shop!.offers[0];
    expect(pair).toMatchObject({ kind: 'recruit', copies: 2, price: 5 });
    const id = pair!.kind === 'recruit' ? pair!.charId : '';
    const before = recruit(late, id)!;
    const bought = act({ ...late, gold: 5 }, { type: 'buy', offer: 0 });
    expect(recruit(bought, id)).toMatchObject({ copies: before.copies + 2, invested: before.invested + 5 });
    // A pair never overfills: with five copies, only one more fits.
    const nearlyMax = { ...late, gold: 9, recruits: late.recruits.map((r) => (r.charId === id ? { ...r, copies: 5 } : r)) };
    expect(offerProblem(nearlyMax, 0)).toBe('Only one more copy fits.');

    let specials = 0;
    for (let i = 0; i < 30; i++) {
      early = act({ ...early, gold: 1 }, { type: 'reroll' });
      expect(early.shop!.offers.some((o) => (o?.kind === 'recruit' && (o.copies ?? 1) > 1) || (o?.kind === 'item' && ITEMS[o.itemId]!.special))).toBe(false);
      late = act({ ...late, gold: 1 }, { type: 'reroll' });
      if (late.shop!.offers.some((o) => o?.kind === 'item' && ITEMS[o.itemId]!.special)) specials++;
    }
    expect(specials).toBeGreaterThan(3);
    expect(specials).toBeLessThan(20);
  });

  it('levels recruits from copies and drops level-3 recruits from the pool', () => {
    expect([1, 2, 3, 5, 6].map(levelOf)).toEqual([1, 1, 2, 2, 3]);
    const run = afterOpening();
    recruit(run, 'hai_shu')!.copies = 6;
    expect(shopPool(run)).not.toContain('hai_shu');
    expect(shopPool(run)).toContain('a_di');
  });

  it('buys copies into levels and new recruits into their suggested row', () => {
    let run = afterOpening();
    run = { ...run, gold: 99, shop: { ...run.shop!, offers: [{ kind: 'recruit', charId: 'a_di', price: 3 }, { kind: 'recruit', charId: 'a_biao', price: 3 }, { kind: 'recruit', charId: 'gui_yi', price: 3 }, null] } };
    run = step(run, { type: 'buy', offer: 0 }, { type: 'buy', offer: 1 }, { type: 'buy', offer: 2 });
    expect(recruit(run, 'a_di')!.copies).toBe(2);
    expect(recruit(run, 'a_biao')!.slot.zone).toBe('front');
    expect(recruit(run, 'gui_yi')!.slot.zone).toBe('back');
    expect(run.gold).toBe(99 - 9);
    expect(run.shop!.offers.slice(0, 3)).toEqual([null, null, null]);
  });

  it('blocks new recruits when squad and reserve are full, but not copies', () => {
    let run = afterOpening('regulars_discount', 'miaokou');
    const extra = ['a_biao', 'kun_bo', 'gui_yi', 'a_shun', 'a_tai'];
    run = { ...run, gold: 99, shop: { ...run.shop!, offers: extra.map((charId) => ({ kind: 'recruit' as const, charId, price: 3 })) } };
    run = step(run, ...extra.map((_, i) => ({ type: 'buy' as const, offer: i })));
    expect(run.recruits.filter((r) => r.slot.zone !== 'reserve')).toHaveLength(5);
    expect(run.recruits.filter((r) => r.slot.zone === 'reserve')).toHaveLength(2);
    run = { ...run, shop: { ...run.shop!, offers: [{ kind: 'recruit', charId: 'jackpot', price: 3 }, { kind: 'recruit', charId: 'a_biao', price: 3 }] } };
    expect(offerProblem(run, 0)).toMatch(/full/);
    expect(offerProblem(run, 1)).toBeNull();
  });

  it('sells for half the investment and returns equipment to the bag', () => {
    let run = afterOpening();
    run = { ...run, gold: 99, shop: { ...run.shop!, offers: [{ kind: 'recruit', charId: 'a_biao', price: 3 }, { kind: 'recruit', charId: 'a_biao', price: 3 }, { kind: 'item', itemId: 'hard_hat', price: 3 }] } };
    run = step(run, { type: 'buy', offer: 0 }, { type: 'buy', offer: 1 }, { type: 'buy', offer: 2 }, { type: 'equip', bag: 0, charId: 'a_biao' });
    expect(resale(recruit(run, 'a_biao')!)).toBe(3);
    const gold = run.gold;
    run = act(run, { type: 'sell', charId: 'a_biao' });
    expect(run.gold).toBe(gold + 3);
    expect(run.bag).toEqual(['hard_hat']);
    expect(resale(recruit(run, 'hai_shu')!)).toBe(0);
  });

  it('keeps one slot empty: at most five deployed', () => {
    let run = afterOpening();
    const ids = ['a_biao', 'kun_bo', 'gui_yi', 'a_shun', 'a_tai'];
    run = { ...run, gold: 99, shop: { ...run.shop!, offers: ids.map((charId) => ({ kind: 'recruit' as const, charId, price: 3 })) } };
    run = step(run, ...ids.map((_, i) => ({ type: 'buy' as const, offer: i })));
    const reserve = run.recruits.find((r) => r.slot.zone === 'reserve')!;
    const emptyFront = [0, 1, 2].find((i) => !run.recruits.some((r) => r.slot.zone === 'front' && r.slot.i === i));
    const emptyBack = [0, 1, 2].find((i) => !run.recruits.some((r) => r.slot.zone === 'back' && r.slot.i === i));
    const empty = emptyFront !== undefined ? { zone: 'front' as const, i: emptyFront } : { zone: 'back' as const, i: emptyBack! };
    expect(() => act(run, { type: 'move', from: reserve.slot, to: empty })).toThrow(/At most 5/);
    // Swapping a reserve recruit with a deployed one is fine.
    const swapped = act(run, { type: 'move', from: reserve.slot, to: recruit(run, 'hai_shu')!.slot });
    expect(recruit(swapped, 'hai_shu')!.slot.zone).toBe('reserve');
  });

  it("charges for rerolls, except Regulars' Discount's first one each shop", () => {
    const plain = afterOpening('side_hustle');
    expect(act(plain, { type: 'reroll' }).gold).toBe(plain.gold - 1);
    const disc = afterOpening('regulars_discount');
    const once = act(disc, { type: 'reroll' });
    expect(once.gold).toBe(disc.gold);
    expect(act(once, { type: 'reroll' }).gold).toBe(disc.gold - 1);
  });

  it('runs a pack street at markets', () => {
    let run = afterOpening();
    run = goTo(run, 'fight');
    run = act(run, { type: 'fight_result', won: true });
    run = goTo(run, 'fight');
    run = act(run, { type: 'fight_result', won: true });
    const gold = run.gold;
    run = goTo(run, 'market');
    expect(run.gold).toBe(gold + 6);
    const offers = run.shop!.offers;
    const recruits = offers.flatMap((o) => (o?.kind === 'recruit' ? [o] : []));
    const items = offers.flatMap((o) => (o?.kind === 'item' ? [o] : []));
    expect(recruits).toHaveLength(4);
    for (const o of recruits) {
      expect(packMembers('miaokou')).toContain(o.charId);
      expect(o.price).toBe(2);
    }
    expect(items.map((i) => !!ITEMS[i.itemId]!.special)).toEqual([false, true, true]);
  });
});

describe('the route', () => {
  it('pays for fights by kind and offers modifiers after elites', () => {
    let run = afterOpening('side_hustle');
    run = goTo(run, 'fight');
    expect(fightGold(run, currentNode(run)!)).toBe(6 + 1 + 1 + 1);
    run = act(run, { type: 'fight_result', won: true });
    run = goTo(run, 'fight');
    run = act(run, { type: 'fight_result', won: true });
    run = goTo(run, 'elite');
    const before = run.gold;
    run = act(run, { type: 'fight_result', won: true });
    expect(run.gold).toBe(before + 6 + 3 + 1 + 1);
    expect(run.phase.kind).toBe('mod_pick');
    const offer = run.phase.kind === 'mod_pick' ? run.phase.offer : [];
    expect(offer).toHaveLength(3);
    expect(offer).not.toContain('side_hustle');
    run = act(run, { type: 'mod_pick', id: offer[0]! });
    expect(run.phase.kind).toBe('shop');
  });

  it('follows the chapter 1 boss with a modifier, the second pack and chapter 2', () => {
    let run = afterOpening();
    for (const kind of ['fight', 'fight', 'market'] as const) {
      run = goTo(run, kind);
      if (run.phase.kind === 'prep') run = act(run, { type: 'fight_result', won: true });
    }
    run = goTo(run, 'boss');
    run = act(run, { type: 'fight_result', won: true });
    expect(run.phase.kind).toBe('mod_pick');
    run = act(run, { type: 'mod_pick', id: run.phase.kind === 'mod_pick' ? run.phase.offer[0]! : '' });
    expect(run.phase).toEqual({ kind: 'pack_pick', offer: ['molong', 'yuejian'] });
    run = act(run, { type: 'pack_pick', pack: 'yuejian' });
    expect(run.packs).toEqual(['miaokou', 'yuejian']);
    expect(run.map[1]!.map((s) => s.map((n) => n.kind))).toEqual([['fight'], ['fight', 'event'], ['fight'], ['elite', 'market'], ['boss']]);
    expect(['miaokou', 'yuejian']).toContain(run.map[1]![3]![1]!.pack);
    expect(shopPool(run).some((id) => CHARACTERS[id]!.pack === 'yuejian')).toBe(true);
    run = act(run, { type: 'leave_shop' });
    expect([run.chapter, run.step]).toEqual([2, 0]);
    // No event repeats across chapters.
    expect(run.map[1]![1]![1]!.event).not.toBe(run.map[0]![1]![1]!.event);
  });

  it('ends the run on a loss, and in victory after the final boss', () => {
    const lost = act(goTo(afterOpening(), 'fight'), { type: 'fight_result', won: false });
    expect(lost.phase).toEqual({ kind: 'over', won: false });
    const run = playThrough(SEED, 'molong');
    expect(run.phase).toEqual({ kind: 'over', won: true });
    expect(run.log.filter((l) => l.won).length).toBeGreaterThanOrEqual(6);
  });

  it('gives elites their modifier in the battle, and your modifiers to your side', () => {
    let run = afterOpening('side_hustle');
    for (const kind of ['fight', 'fight', 'elite'] as const) {
      run = goTo(run, kind);
      if (kind !== 'elite') run = act(run, { type: 'fight_result', won: true });
    }
    const { input } = battleFor(run);
    expect(input.mods?.them?.map((m) => m.id)).toEqual(['back_door']);
    expect(input.mods?.you?.map((m) => m.id)).toEqual(['side_hustle']);
  });
});

/** Plays a whole run, winning every fight, always taking the first option and choice. */
function playThrough(seed: number, pack: 'miaokou' | 'molong' | 'yuejian'): RunState {
  let run = newRun({ seed, leader: 'hai_shu', pack });
  for (let guard = 0; guard < 200 && run.phase.kind !== 'over'; guard++) {
    const p = run.phase;
    if (p.kind === 'victory') run = act(run, { type: 'finish' });
    else if (p.kind === 'start_mod' || p.kind === 'mod_pick') run = act(run, { type: p.kind, id: p.offer[0]! });
    else if (p.kind === 'pack_pick') run = act(run, { type: 'pack_pick', pack: p.offer[0]! });
    else if (p.kind === 'map') run = act(run, { type: 'choose_node', node: options(run)[run.step % 2 ? options(run).length - 1 : 0]!.id });
    else if (p.kind === 'prep' || p.kind === 'fight') run = act(run, { type: 'fight_result', won: true });
    else if (p.kind === 'event') run = act(run, { type: 'event_choice', choice: 'leave' });
    else if (p.kind === 'shop') run = act(run, { type: 'leave_shop' });
  }
  return run;
}

describe('events', () => {
  /** A run standing at an event, with gold to spend. */
  function at(id: string, lucky = false, gold = 20): RunState {
    let run = withEvent(afterOpening('side_hustle'), id, lucky);
    run = goTo(run, 'event');
    return { ...run, gold };
  }
  const choose = (run: RunState, choice: string, args = {}) => act(run, { type: 'event_choice', choice, args });

  it('every event has a way out and pays the node gold, then opens the shop', () => {
    for (const id of Object.keys(EVENTS)) {
      const run = at(id);
      expect(eventChoices(run).some((c) => !c.blocked)).toBe(true);
      const after = choose(run, 'leave');
      expect(after.gold).toBe(20 + 6 + 1);
      expect(after.phase.kind).toBe('shop');
    }
  });

  it('Temple Sweep adds copies', () => {
    expect(recruit(choose(at('temple_sweep'), 'help', { charId: 'a_di' }), 'a_di')!.copies).toBe(2);
    expect(recruit(choose(at('temple_sweep', true), 'blessing', { charId: 'a_di' }), 'a_di')!.copies).toBe(4);
    const offering = choose(at('temple_sweep'), 'offering');
    expect(offering.recruits.map((r) => r.copies)).toEqual([2, 2, 2]);
  });

  it('Night Market lines up a health bonus for the next fight only', () => {
    let run = choose(at('night_market'), 'bowl');
    expect(run.pending?.hpPct).toBe(0.1);
    run = goTo(run, 'fight');
    expect(battleFor(run).input.mods?.you?.some((m) => m.mods?.hpPct === 0.1)).toBe(true);
    // Skills still charge normally in that fight.
    const b = createBattle(battleFor(run).input);
    for (const u of b.units) expect(Number.isFinite(u.charge) && Number.isFinite(u.maxHp)).toBe(true);
    run = act(run, { type: 'fight_result', won: true });
    expect(run.pending).toBeNull();
  });

  it('Night Market can sit a recruit out of the next fight', () => {
    let run = choose(at('night_market'), 'shift', { charId: 'a_di' });
    run = goTo(run, 'fight');
    expect(battleFor(run).input.you.map((u) => u.charId)).toEqual(['hai_shu', 'a_biao']);
  });

  it("Gui-yi's investment pays out after the next won fight", () => {
    let run = choose(at('gui_yi_books'), 'invest');
    expect(run.gold).toBe(20 - 4 + 7);
    run = goTo(run, 'fight');
    const before = run.gold;
    run = act(run, { type: 'fight_result', won: true });
    expect(run.gold).toBe(before + fightGold(run, currentNode(run)!) + 7);
    expect(eventChoices(at('gui_yi_books')).find((c) => c.id === 'sell')!.blocked).toBeTruthy();
  });

  it('Expense Report hands over one of the offered items', () => {
    const run = at('expense_report');
    const [a] = expenseOptions(run, currentNode(run)!, true);
    const after = choose(run, 'special', { option: a });
    expect(after.bag).toEqual([a]);
    expect(after.gold).toBe(20 - 4 + 7);
    expect(() => choose(run, 'regular', { option: 'not_an_item' })).toThrow();
  });

  it('Paperwork transfers copies and investment', () => {
    const run = choose(at('paperwork'), 'transfer', { from: 'a_di', to: 'hai_shu' });
    expect(run.recruits.map((r) => [r.charId, r.copies])).toEqual([
      ['hai_shu', 2],
      ['a_biao', 1],
    ]);
  });

  it('Delivery Run boosts the shop that follows', () => {
    const run = choose(at('delivery_run', true), 'favour');
    expect(run.shop!.offers.filter((o) => o?.kind === 'recruit')).toHaveLength(5);
    expect(run.shop!.freeRerolls).toBe(2);
  });

  it('Drop-In recruits someone from another pack who never appears in shops', () => {
    const run = at('drop_in', true);
    const id = dropInChar(run, currentNode(run)!)!;
    expect(['molong', 'yuejian']).toContain(CHARACTERS[id]!.pack);
    const after = choose(run, 'recruit');
    expect(recruit(after, id)).toMatchObject({ copies: 3, dropIn: true });
    expect(shopPool(after)).not.toContain(id);
  });

  it('allows only one thing lined up at a time', () => {
    expect(choose(at('stakeout'), 'brief').pending?.startCharge).toBe(0.5);
    const busy: RunState = { ...at('night_market'), pending: { label: 'Next fight: skills start 50% charged', startCharge: 0.5 } };
    expect(eventChoices(busy).find((c) => c.id === 'shift')!.blocked).toMatch(/already/);
    // The free bowl still pays, without replacing what's lined up.
    const after = choose(busy, 'bowl');
    expect(after.pending?.startCharge).toBe(0.5);
    expect(after.gold).toBe(20 + 1 + 6 + 1);
  });
});

describe('whole runs', () => {
  it('play from start to victory for many seeds without getting stuck', () => {
    for (let seed = 0; seed < 30; seed++) for (const pack of ['miaokou', 'molong', 'yuejian'] as const) expect(playThrough(seed, pack).phase.kind).toBe('over');
  });
});
