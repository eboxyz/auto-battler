/**
 * Faction bonuses and team plans: plays every legal five-fighter team (faction bonuses on, no items
 * or house rules) through 30 fights, from chapter 1 at level 1 to endless depths at level 3.
 *
 *   npm run sim:plans
 *
 * First table: how an average team does by how many fighters it takes from one faction. Two and four
 * should be worth reaching, and the factions should be close. Second table: each recommended plan
 * (src/game/content/plans.ts) and its place among every team its factions allow.
 */
import { runBattle, type UnitSpec } from '../src/game/battle/engine';
import { CHARACTERS } from '../src/game/content/characters';
import { ENCOUNTERS, encounterInput, type EncounterDef } from '../src/game/content/encounters';
import { FACTION_TIERS, factionMods } from '../src/game/content/factions';
import { packMembers } from '../src/game/content/packs';
import { PLANS, targetable } from '../src/game/content/plans';
import type { Level, PackId, TeamModDef } from '../src/game/content/types';

const CH2 = ['c2_wall', 'c2_backrow', 'c2_swarm', 'c2_shield', 'c2_elite', 'c2_boss'];
const FIGHTS: { e: EncounterDef; lv: Level }[] = [
  ...['c1_wall', 'c1_backrow', 'c1_swarm', 'c1_shield', 'c1_elite', 'c1_boss'].map((id) => ({ e: ENCOUNTERS[id]!, lv: 1 as Level })),
  ...CH2.map((id) => ({ e: ENCOUNTERS[id]!, lv: 2 as Level })),
  ...[0.2, 0.4, 0.6].flatMap((ramp) => CH2.map((id) => ({ e: { ...ENCOUNTERS[id]!, ramp, squad: ENCOUNTERS[id]!.squad.map((u) => ({ ...u, level: 3 as Level })) }, lv: 3 as Level }))),
];

const combos = (a: string[], k: number): string[][] => (k === 0 ? [[]] : a.flatMap((x, i) => combos(a.slice(i + 1), k - 1).map((c) => [x, ...c])));
/** At most three per row, everyone in their usual row. */
const legal = (ids: string[]) => {
  const front = ids.filter((id) => CHARACTERS[id]!.row === 'front').length;
  return front <= 3 && ids.length - front <= 3;
};
const cache = new Map<string, number>();
function winRate(ids: string[], mods: TeamModDef[] = factionMods(ids)): number {
  const key = `${[...ids].sort().join()}|${mods.map((m) => m.text).join()}`;
  let w = cache.get(key);
  if (w === undefined) {
    const squad = (lv: Level): UnitSpec[] => ids.map((charId, order) => ({ charId, row: CHARACTERS[charId]!.row, level: lv, order }));
    w = FIGHTS.filter(({ e, lv }) => runBattle(encounterInput(e, squad(lv), mods)).outcome === 'win').length / FIGHTS.length;
    cache.set(key, w);
  }
  return w;
}
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const pct = (x: number) => `${Math.round(100 * x)}%`.padStart(4);

console.log(`■ Average team by fighters from one faction (${FIGHTS.length} fights; in brackets, without the bonus)`);
for (const pack of Object.keys(FACTION_TIERS) as PackId[]) {
  const teams = combos(targetable([pack]), 5).filter(legal);
  const row = [1, 2, 3, 4].map((n) => {
    const ts = teams.filter((ids) => ids.filter((id) => packMembers(pack).includes(id)).length === n);
    return `${n}: ${pct(avg(ts.map((t) => winRate(t))))} (${pct(avg(ts.map((t) => winRate(t, [])))).trim()})`;
  });
  console.log(`  ${pack.padEnd(12)}${row.join('   ')}`);
}

console.log('\n■ Recommended plans, and the share of teams from the same factions each one beats or ties');
for (const p of Object.values(PLANS)) {
  const w = winRate(p.fighters);
  const all = combos(targetable(p.packs), 5).filter(legal).map((t) => winRate(t));
  console.log(`  ${p.name.padEnd(24)}${pct(w)}   beats or ties ${pct(all.filter((x) => x <= w).length / all.length)} (best team ${pct(Math.max(...all))})`);
}
