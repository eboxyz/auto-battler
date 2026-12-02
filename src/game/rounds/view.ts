/** What the rounds screens show that isn't state: bonus chips, what a build still needs, growth in words. */
import { PACKS } from '../content/packs';
import type { Bonus } from '../run/bonuses';
import type { StatMods } from '../content/types';
import { BIG_RULES, BUILDS, GROWTH, isBasic, ROUNDS_ITEMS } from './content';
import { factions, owned, times } from './rounds';
import type { RoundRival } from './rivals';
import type { Fighter, RoundsRun } from './types';

/** Faction progress, then house rules, as chips. `active` leaves out what isn't on (for fights). */
export function roundsBonuses(run: RoundsRun, activeOnly = false): Bonus[] {
  return [
    ...factions(run)
      .filter((f) => f.count > 0 || !activeOnly)
      .map((f): Bonus => ({ id: `faction_${f.pack}`, kind: 'faction', name: PACKS[f.pack].name, text: (f.on === 2 ? f.tiers[1] : f.tiers[0]).text, active: f.on > 0, pack: f.pack, count: f.count, need: f.count >= f.needs[0] ? f.needs[1] : f.needs[0] }))
      .sort((a, b) => b.count! - a.count!),
    ...run.rules.map((id): Bonus => ({ id, kind: 'rule', name: BIG_RULES[id]!.name, text: BIG_RULES[id]!.text, active: true, group: BIG_RULES[id]!.group })),
  ].filter((b) => !activeOnly || (b.active && b.group !== 'economy'));
}

export const rivalChips = (r: RoundRival): Bonus[] => r.rules.map((m) => ({ id: m.id, kind: 'rule', name: m.name, text: m.text, active: true, group: m.group }));

/** Items the build's star still needs: the finished ones, and the basics that make them. */
export function wantedItems(run: RoundsRun): string[] {
  const b = run.build ? BUILDS[run.build] : undefined;
  if (!b) return [];
  const have = [...(owned(run, b.star)?.items ?? []), ...run.bag];
  const out: string[] = [];
  const basics: string[] = [];
  for (const id of b.items) {
    const k = have.indexOf(id);
    if (k >= 0) have.splice(k, 1);
    else {
      out.push(id);
      basics.push(...ROUNDS_ITEMS[id]!.from!);
    }
  }
  for (const id of have.filter(isBasic)) if (basics.includes(id)) basics.splice(basics.indexOf(id), 1);
  return [...out, ...basics];
}

/** "+70% health, +35% damage" */
export function modsText(m: StatMods): string {
  const p = (v: number | undefined, what: string) => (v ? [`+${Math.round(v * 100)}% ${what}`] : []);
  return [...p(m.hpPct, 'health'), ...p(m.atkPct ?? m.skillPct, 'damage'), ...p(m.helperHpPct, 'helper health and damage')].join(', ');
}

/** Everything a fighter has grown by so far, or null. */
export function grownText(f: Fighter): string | null {
  const own = GROWTH[f.charId] && f.grown ? modsText(times(GROWTH[f.charId]!.per, f.grown)) : '';
  const chain = f.chained ? modsText(times(ROUNDS_ITEMS.gold_chain!.perKo!, f.chained)) : '';
  return [own, chain && `${chain} from Gold Chain`].filter(Boolean).join('; ') || null;
}
