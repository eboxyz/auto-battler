/**
 * Players of different kinds for the rounds mode, for tuning (scripts/roundsim.ts) and dev links.
 * `build` goes after one build; `steady` spreads items and buys whatever strengthens the field now;
 * `random` buys and equips without a thought.
 */
import { CHARACTERS } from '../content/characters';
import { seeded, type Rng } from '../run/rng';
import { BUILDS, combine, COSTS, isBasic, ROUNDS_ITEMS, type Build } from './content';
import { act, at, buyProblem, fieldLimit, giveResult, INTEREST_CAP, INTEREST_PER, levelOf, MAX_CREW, maxed, onField, owned, rerollCost, resale, STUDY_COST, type Action } from './rounds';
import { ROUNDS } from './rivals';
import type { Fighter, RoundsRun, Slot } from './types';

export type Style = { kind: 'build'; build: string } | { kind: 'steady' } | { kind: 'random'; rng: Rng };

const tryAct = (run: RoundsRun, a: Action): RoundsRun | null => {
  try {
    return act(run, a);
  } catch {
    return null;
  }
};
const worth = (f: Fighter, b?: Build) => COSTS[f.charId]! * f.copies + levelOf(f.copies) * 3 + f.items.length * 4 + (b?.fighters.includes(f.charId) ? (b.star === f.charId ? 100 : 12) : 0);

/** Puts the best fighters on the field, each in their usual row when there's room. */
function arrange(run: RoundsRun, b?: Build): RoundsRun {
  for (let guard = 0; guard < 12; guard++) {
    const bench = run.fighters.filter((f) => f.slot.zone === 'reserve').sort((p, q) => worth(q, b) - worth(p, b))[0];
    if (!bench) return run;
    const field = [...onField(run)].sort((p, q) => worth(p, b) - worth(q, b));
    const row = CHARACTERS[bench.charId]!.row;
    if (field.length < fieldLimit(run)) {
      const free = ([row, row === 'front' ? 'back' : 'front'] as const).flatMap((zone) => [0, 1, 2].map((i): Slot => ({ zone, i }))).find((s) => !at(run, s));
      const next = free && tryAct(run, { type: 'move', from: bench.slot, to: free });
      if (!next) return run;
      run = next;
    } else if (field[0] && worth(field[0], b) < worth(bench, b)) run = act(run, { type: 'move', from: bench.slot, to: field[0].slot });
    else return run;
  }
  return run;
}

/** Which basic to take for a build: one still needed for the star's three items. */
function wantedBasics(run: RoundsRun, b: Build): string[] {
  const star = owned(run, b.star);
  const have = [...(star?.items ?? []), ...run.bag];
  const need: string[] = [];
  for (const id of b.items) {
    const k = have.indexOf(id);
    if (k >= 0) have.splice(k, 1);
    else need.push(...ROUNDS_ITEMS[id]!.from!);
  }
  for (const id of have) if (need.includes(id)) need.splice(need.indexOf(id), 1);
  return need;
}

function equip(run: RoundsRun, style: Style, b?: Build): RoundsRun {
  for (let guard = 0; guard < 20 && run.bag.length; guard++) {
    let to: Fighter | undefined;
    let bag = 0;
    if (style.kind === 'random') to = onField(run)[Math.floor(style.rng() * onField(run).length)];
    else if (b) {
      to = owned(run, b.star);
      // Hold the pieces until the star arrives, then finish one wanted item at a time.
      if (!to && run.round < 7) return run;
      to ??= [...onField(run)].sort((p, q) => worth(q) - worth(p))[0];
      const half = to?.items.find(isBasic);
      const good = run.bag.findIndex((id) => (half && isBasic(id) ? b.items.includes(combine(half, id)!) : !isBasic(id)));
      if (good >= 0) bag = good;
      if (to && to.items.length >= 3 && giveResult(run, bag, to.charId).problem) to = onField(run).find((f) => f !== to && !giveResult(run, bag, f.charId).problem);
    } else to = [...onField(run)].sort((p, q) => p.items.length - q.items.length || worth(q) - worth(p))[0];
    const next = to && tryAct(run, { type: 'give', bag, charId: to.charId });
    if (!next) return run;
    run = next;
  }
  return run;
}

/** One shop visit, up to the fight. */
export function botShop(run: RoundsRun, style: Style): RoundsRun {
  const b = style.kind === 'build' ? BUILDS[style.build] : undefined;
  if (b && run.build !== b.id) run = act(run, { type: 'build', id: b.id });
  if (run.loot) {
    const need = b ? wantedBasics(run, b) : [];
    const i = style.kind === 'random' ? Math.floor(style.rng() * run.loot.length) : Math.max(0, run.loot.findIndex((id) => (b ? (isBasic(id) ? need.includes(id) : b.items.includes(id) && !owned(run, b.star)?.items.includes(id)) : false)));
    run = act(run, { type: 'loot', i });
  }
  // Late on, and whenever health is low, there's nothing left to save for.
  const spendAll = run.round >= ROUNDS - 3 || run.health <= 7;
  const keep = style.kind === 'random' ? 0 : spendAll ? 0 : run.round <= 3 ? 0 : INTEREST_PER * Math.min(INTEREST_CAP, run.round - 2);
  for (let guard = 0; guard < 80; guard++) {
    const score = (i: number): number => {
      const o = run.offers[i];
      if (!o || buyProblem(run, i)) return -1;
      const f = owned(run, o.charId);
      if (style.kind === 'random') return style.rng();
      if (b) {
        if (o.charId === b.star) return 100;
        if (b.fighters.includes(o.charId)) return f ? (maxed(f) ? -1 : 30 + f.copies) : 60;
      }
      const open = onField(run).length < fieldLimit(run);
      if (f) return f.slot.zone !== 'reserve' && (!b || !b.fighters.every((id) => owned(run, id))) ? 10 + f.copies : -1;
      if (open) return 20 + o.cost;
      // Steady play trades its weakest fighter for a clearly stronger one.
      const weakest = [...onField(run)].sort((p, q) => worth(p, b) - worth(q, b))[0];
      return !b && weakest && o.cost * 1 + 3 > worth(weakest) + 2 ? 5 + o.cost : -1;
    };
    const best = run.offers.map((_, i) => i).sort((p, q) => score(q) - score(p))[0]!;
    if (score(best) > 0) {
      run = act(run, { type: 'buy', offer: best });
      continue;
    }
    // A target with nowhere to go: make room by selling the least useful fighter.
    const blocked = run.offers.findIndex((o) => o && b?.fighters.includes(o.charId) && !owned(run, o.charId) && run.gold >= o.cost);
    if (b && blocked >= 0) {
      const out = run.fighters.filter((f) => !b.fighters.includes(f.charId)).sort((p, q) => worth(p) - worth(q))[0];
      if (out) {
        run = act(run, { type: 'sell', charId: out.charId });
        continue;
      }
    }
    const bench = style.kind !== 'random' && run.fighters.filter((f) => f.slot.zone === 'reserve' && !(b?.fighters.includes(f.charId) ?? false) && !f.items.length).sort((p, q) => resale(p) - resale(q))[0];
    if (bench && run.fighters.filter((f) => f.slot.zone === 'reserve').length >= 3) {
      run = act(run, { type: 'sell', charId: bench.charId });
      continue;
    }
    const grow = run.crew < MAX_CREW && run.gold - STUDY_COST >= Math.min(keep, 8) && (style.kind === 'random' ? style.rng() < 0.3 : run.round >= 3 && run.crew < Math.min(MAX_CREW, 3 + Math.floor((run.round + 1) / 2.5)));
    if (grow) {
      run = act(run, { type: 'study' });
      continue;
    }
    if (run.gold - rerollCost(run) >= keep + 1 && run.rerolls < 25) {
      run = act(run, { type: 'reroll' });
      continue;
    }
    break;
  }
  run = arrange(run, b);
  return equip(run, style, b);
}

const RULE_ORDER = ['main_character', 'skeleton_crew', 'glass_jaw', 'growth_spurt', 'night_school', 'family_business', 'hand_me_downs', 'window_shopping', 'loan_shark', 'understudies'];

/** Plays until `until` holds, or the run ends. */
export function playRounds(run: RoundsRun, style: Style, until: (r: RoundsRun) => boolean = () => false): RoundsRun {
  for (let guard = 0; guard < 400 && run.phase.kind !== 'over' && !until(run); guard++) {
    if (run.phase.kind === 'rule') {
      const offer = run.phase.offer;
      const skip = style.kind === 'steady' ? ['main_character', 'skeleton_crew'] : style.kind === 'build' ? ['skeleton_crew', 'understudies'] : [];
      const id = style.kind === 'random' ? offer[Math.floor(style.rng() * offer.length)]! : (RULE_ORDER.find((x) => offer.includes(x) && !skip.includes(x)) ?? offer[0]!);
      run = act(run, { type: 'rule', id });
    } else if (run.phase.kind === 'fight') run = act(run, { type: 'fight_done' });
    else {
      run = botShop(run, style);
      run = act(run, { type: 'fight' });
    }
  }
  return run;
}
export const randomStyle = (seed: number): Style => ({ kind: 'random', rng: seeded(seed) });
