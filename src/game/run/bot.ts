/**
 * A simple greedy player, shared by the whole-run sim (scripts/runsim.ts) and dev links, so a run
 * skipped ahead for testing arrives with a squad like a real one: filled rows, copies bought into
 * levels, items equipped.
 */
import { ITEMS } from '../content/items';
import type { PackId } from '../content/types';
import { act, newRun, options } from './run';
import { offerProblem, rerollCost } from './shop';
import { canCopy, deployed, owned } from './squad';
import type { Phase, RunState } from './types';

/**
 * Shops greedily, then leaves: fills the squad first, then buys copies of deployed recruits, gives
 * every deployed recruit an item, and rerolls a little while gold allows.
 */
export function botShop(run: RunState): RunState {
  let rerolls = 0;
  for (let guard = 0; guard < 60; guard++) {
    // Equip anything in the bag onto deployed recruits without an item.
    const bare = deployed(run).find((r) => !r.item);
    if (bare && run.bag.length) {
      run = act(run, { type: 'equip', bag: 0, charId: bare.charId });
      continue;
    }
    const shop = run.shop!;
    const score = (i: number): number => {
      const o = shop.offers[i];
      if (!o || offerProblem(run, i)) return -1;
      if (o.kind === 'item') {
        const needs = deployed(run).filter((r) => !r.item).length - run.bag.length;
        return needs > 0 ? (ITEMS[o.itemId]!.special ? 5 : 3) : -1;
      }
      const r = owned(run, o.charId);
      if (r) return r.slot.zone !== 'reserve' && canCopy(r) ? 6 + r.copies : 1;
      return deployed(run).length < 5 ? 8 : -1;
    };
    const best = shop.offers.map((_, i) => i).sort((a, b) => score(b) - score(a))[0]!;
    if (score(best) > 0) {
      run = act(run, { type: 'buy', offer: best });
      continue;
    }
    if (rerolls < 3 && run.gold >= rerollCost(shop) + 3) {
      run = act(run, { type: 'reroll' });
      rerolls++;
      continue;
    }
    break;
  }
  return act(run, { type: 'leave_shop' });
}

/** Where `playTo` can stop. `endless` is chapter 3's map; `market` a market's shop. */
export const STOPS: Record<string, Phase['kind']> = {
  start: 'start_mod',
  map: 'map',
  prep: 'prep',
  shop: 'shop',
  event: 'event',
  market: 'shop',
  mod: 'mod_pick',
  pack: 'pack_pick',
  victory: 'victory',
  endless: 'map',
  over: 'over',
};

/**
 * Starts a run and plays ahead until `stop`, winning every fight, taking the first option and
 * choice, walking away from events, and shopping like the bot.
 */
export function playTo(seed: number, pack: PackId, stop: string): RunState {
  const want = STOPS[stop] ?? 'start_mod';
  let run = newRun({ seed, leader: 'hai_shu', pack });
  for (let guard = 0; guard < 300; guard++) {
    const p = run.phase;
    if (p.kind === want && !(stop === 'market' && !run.shop?.market) && !(stop === 'endless' && run.chapter < 3)) break;
    if (p.kind === 'victory') run = act(run, { type: stop === 'endless' ? 'endless' : 'finish' });
    else if (p.kind === 'start_mod' || p.kind === 'mod_pick') run = act(run, { type: p.kind, id: p.offer[0]! });
    else if (p.kind === 'pack_pick') run = act(run, { type: 'pack_pick', pack: p.offer[0]! });
    else if (p.kind === 'prep' || p.kind === 'fight') run = act(run, { type: 'fight_result', won: true });
    else if (p.kind === 'event') run = act(run, { type: 'event_choice', choice: 'leave' });
    else if (p.kind === 'shop') run = botShop(run);
    else if (p.kind === 'map') {
      const opts = options(run);
      const prefer = stop === 'event' ? 'event' : stop === 'market' ? 'market' : 'fight';
      run = act(run, { type: 'choose_node', node: (opts.find((n) => n.kind === prefer) ?? opts[0]!).id });
    } else break;
  }
  return run;
}
