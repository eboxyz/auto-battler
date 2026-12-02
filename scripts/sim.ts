/**
 * Balance sim: plays every plausible squad against the draft encounters and reports win rates,
 * fight lengths and overtime. No randomness, so each matchup is a single deterministic fight.
 *
 *   npm run sim            # summary tables
 *   npm run sim -- --chars # plus per-character impact
 *   npm run sim -- --items # plus an equipment sidegrade check (slower)
 *   npm run sim -- --mods  # plus a team-modifier check
 *
 * Squads: Hai-shu + A-Di plus every 3-recruit combination from the pack pool and core, at the
 * levels a typical run reaches by that stage, with their faction bonuses. No equipment, so results
 * are conservative.
 * Targets (docs/design.md §5): early fights 5–15 s, later fights 15–20 s.
 */
import { OVERTIME_AT, runBattle, type BattleInput, type UnitSpec } from '../src/game/battle/engine';
import { BALANCED_LEADER, CHARACTERS } from '../src/game/content/characters';
import { ENCOUNTERS, encounterInput } from '../src/game/content/encounters';
import { factionMods } from '../src/game/content/factions';
import { ITEMS } from '../src/game/content/items';
import { isSummoner, TEAM_MODS } from '../src/game/content/modifiers';
import { packMembers, STARTING_PACKS } from '../src/game/content/packs';
import type { Level, PackId, Row } from '../src/game/content/types';

interface Stage {
  id: string;
  /** What a typical run looks like here. */
  note: string;
  encounters: string[];
  crew: [Level, Level];
  /** Levels for the three bought recruits; every assignment is tried. */
  recruits: Level[] | null;
  packs: 1 | 2;
  /** Duration target in seconds. */
  target: [number, number];
}

const STAGES: Stage[] = [
  { id: 'opening', note: 'Hai-shu + A-Di only', encounters: ['c1_opening'], crew: [1, 1], recruits: null, packs: 1, target: [5, 15] },
  { id: 'ch1', note: 'first shop: 3 recruits, all L1', encounters: ['c1_wall', 'c1_backrow', 'c1_swarm', 'c1_shield'], crew: [1, 1], recruits: [1, 1, 1], packs: 1, target: [5, 15] },
  { id: 'ch1 late', note: 'two recruits at L2', encounters: ['c1_elite', 'c1_boss'], crew: [1, 1], recruits: [2, 2, 1], packs: 1, target: [5, 15] },
  { id: 'ch2', note: 'second pack; Hai-shu L2, two recruits L2', encounters: ['c2_wall', 'c2_backrow', 'c2_swarm', 'c2_shield'], crew: [2, 1], recruits: [2, 2, 1], packs: 2, target: [15, 20] },
  { id: 'finale', note: 'crew L2, one L3, two L2', encounters: ['c2_elite', 'c2_boss'], crew: [2, 2], recruits: [3, 2, 2], packs: 2, target: [15, 20] },
];

const CREW: string[] = [BALANCED_LEADER.leader, BALANCED_LEADER.partner];

function combos<T>(list: T[], k: number): T[][] {
  if (k === 0) return [[]];
  const out: T[][] = [];
  list.forEach((x, i) => {
    for (const rest of combos(list.slice(i + 1), k - 1)) out.push([x, ...rest]);
  });
  return out;
}

function uniquePermutations(levels: Level[]): Level[][] {
  const seen = new Set<string>();
  const out: Level[][] = [];
  const go = (rest: Level[], acc: Level[]) => {
    if (!rest.length) {
      const key = acc.join();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(acc);
      }
      return;
    }
    rest.forEach((l, i) => go([...rest.slice(0, i), ...rest.slice(i + 1)], [...acc, l]));
  };
  go(levels, []);
  return out;
}

/** Suggested rows, then rebalance so neither row holds more than three. */
function arrange(ids: string[], levels: Level[]): UnitSpec[] {
  const specs: UnitSpec[] = ids.map((charId, order) => ({ charId, order, level: levels[order]!, row: CHARACTERS[charId]!.row }));
  const fix = (from: Row, to: Row) => {
    while (specs.filter((u) => u.row === from).length > 3) [...specs].reverse().find((u) => u.row === from)!.row = to;
  };
  fix('front', 'back');
  fix('back', 'front');
  return specs;
}

function squadsFor(stage: Stage, packs: PackId[]): { ids: string[]; specs: UnitSpec[] }[] {
  if (!stage.recruits) return [{ ids: CREW, specs: arrange(CREW, stage.crew) }];
  const pool = [...new Set([...packs.flatMap(packMembers), ...packMembers('core')])].filter((id) => !CREW.includes(id));
  const out: { ids: string[]; specs: UnitSpec[] }[] = [];
  for (const picks of combos(pool, 3))
    for (const lv of uniquePermutations(stage.recruits)) {
      const ids = [...CREW, ...picks];
      out.push({ ids, specs: arrange(ids, [...stage.crew, ...lv]) });
    }
  return out;
}

function packSets(stage: Stage): PackId[][] {
  return stage.packs === 1 ? STARTING_PACKS.map((p) => [p]) : combos(STARTING_PACKS, 2);
}

interface Result {
  win: boolean;
  t: number;
  timeout: boolean;
  firstKo: number | null;
}

const pct = (n: number, d: number) => (d ? `${Math.round((100 * n) / d)}%` : '—');
const sec = (ms: number) => (ms / 1000).toFixed(1);
function quantile(xs: number[], q: number): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
}
const pad = (v: string | number, n: number) => String(v).padEnd(n);
const lpad = (v: string | number, n: number) => String(v).padStart(n);

const showChars = process.argv.includes('--chars');
const charStats = new Map<string, { wins: number; n: number }>();
let stageWins = 0;
let stageN = 0;

for (const stage of STAGES) {
  console.log(`\n■ ${stage.id} — ${stage.note}; target ${stage.target[0]}–${stage.target[1]} s`);
  console.log(`  ${pad('encounter', 18)}${pad('packs', 18)}${lpad('squads', 7)}${lpad('win', 6)}${lpad('p10', 7)}${lpad('med', 7)}${lpad('p90', 7)}${lpad('OT', 6)}${lpad('t/o', 6)}${lpad('1st KO', 8)}`);
  for (const encId of stage.encounters) {
    const enc = ENCOUNTERS[encId]!;
    for (const packs of packSets(stage)) {
      const results: Result[] = [];
      for (const { ids, specs } of squadsFor(stage, packs)) {
        const { outcome, t, battle } = runBattle(encounterInput(enc, specs, factionMods(ids)));
        const kos = battle.units.filter((u) => u.side === 'you' && !u.helper && u.koAt !== undefined).map((u) => u.koAt!);
        const r: Result = { win: outcome === 'win', t, timeout: battle.reason === 'timeout', firstKo: kos.length ? Math.min(...kos) : null };
        results.push(r);
        for (const id of ids.slice(CREW.length)) {
          const c = charStats.get(id) ?? { wins: 0, n: 0 };
          c.n++;
          if (r.win) c.wins++;
          charStats.set(id, c);
        }
      }
      const wins = results.filter((r) => r.win).length;
      stageWins += wins;
      stageN += results.length;
      const ts = results.map((r) => r.t);
      const kos = results.flatMap((r) => (r.firstKo === null ? [] : [r.firstKo]));
      console.log(
        `  ${pad(enc.name + (enc.mod ? '+' : ''), 18)}${pad(packs.join('+'), 18)}${lpad(results.length, 7)}${lpad(pct(wins, results.length), 6)}` +
          `${lpad(sec(quantile(ts, 0.1)), 7)}${lpad(sec(quantile(ts, 0.5)), 7)}${lpad(sec(quantile(ts, 0.9)), 7)}` +
          `${lpad(pct(results.filter((r) => r.t > OVERTIME_AT).length, results.length), 6)}${lpad(pct(results.filter((r) => r.timeout).length, results.length), 6)}` +
          `${lpad(kos.length ? sec(quantile(kos, 0.5)) : '—', 8)}`,
      );
    }
  }
}

console.log(`\nAll squads: ${pct(stageWins, stageN)} wins over ${stageN} fights.`);
console.log('OT = reached overtime; t/o = hit the 30 s limit; 1st KO = median time your first recruit falls; + = elite with a team modifier.');

if (showChars) {
  const overall = stageWins / stageN;
  console.log('\n■ Character impact (win rate of squads that include them, vs all squads)');
  const rows = [...charStats.entries()].map(([id, c]) => ({ id, rate: c.wins / c.n, n: c.n })).sort((a, b) => b.rate - a.rate);
  for (const r of rows) {
    const d = Math.round(100 * (r.rate - overall));
    console.log(`  ${pad(CHARACTERS[r.id]!.name, 15)}${pad(CHARACTERS[r.id]!.pack, 10)}${lpad(pct(r.rate * r.n, r.n), 6)}${lpad((d >= 0 ? '+' : '') + d, 6)}${lpad(r.n, 7)}`);
  }
}

/* ---------- Items and modifiers: are the sidegrades roughly equal? ---------- */

const showItems = process.argv.includes('--items');
const showMods = process.argv.includes('--mods');
// A sample of mid-to-late squads and fights, compared with the same fights and no item or modifier.
const SAMPLE_EVERY = 16;
const cases: (BattleInput & { theme: string; enc: string })[] = [];
if (showItems || showMods) {
  let k = 0;
  for (const stage of STAGES.filter((s) => s.id !== 'opening' && s.id !== 'ch1'))
    for (const encId of stage.encounters) {
      const enc = ENCOUNTERS[encId]!;
      for (const packs of packSets(stage))
        for (const { ids, specs } of squadsFor(stage, packs)) if (k++ % SAMPLE_EVERY === 0) cases.push({ ...encounterInput(enc, specs, factionMods(ids)), theme: enc.theme, enc: encId });
    }
}
const baseWin = cases.map((c) => runBattle(c).outcome === 'win');
const base = baseWin.filter(Boolean).length;
const themes = [...new Set(cases.map((c) => c.theme))];
const casesIn = (t: string) => cases.flatMap((c, i) => (c.theme === t ? [i] : []));
/** Gain over no item within each encounter theme, in points. */
const themeGains = (won: boolean[]) => themes.map((t) => (100 * casesIn(t).filter((i) => won[i] && !baseWin[i]).length) / casesIn(t).length);
const themeHeader = (label: string) =>
  console.log(`  ${pad(label, 20)}${pad('category', 16)}${lpad('win', 6)}${lpad('gain', 6)}${themes.map((t) => lpad(t, 9)).join('')}`);
const themeBaseRow = () =>
  console.log(`  ${pad('(none)', 20)}${pad('', 16)}${lpad(pct(base, cases.length), 6)}${lpad('', 6)}${themes.map((t) => lpad(pct(casesIn(t).filter((i) => baseWin[i]).length, casesIn(t).length), 9)).join('')}`);
const themeRow = (name: string, cat: string, won: boolean[], extra = '') => {
  const wins = won.filter(Boolean).length;
  const d = Math.round((100 * (wins - base)) / cases.length);
  console.log(`  ${pad(name, 20)}${pad(cat, 16)}${lpad(pct(wins, cases.length), 6)}${lpad(`${d >= 0 ? '+' : ''}${d}`, 6)}${themeGains(won).map((g) => lpad(`+${Math.round(g)}`, 9)).join('')}${extra}`);
};


if (showItems) {
  // Each item goes on whichever squad member wins with it, like a player placing it well.
  console.log(`\n■ Items: best placement on one recruit, ${cases.length} sampled late fights (no item: ${pct(base, cases.length)} wins)`);
  themeHeader('item');
  themeBaseRow();
  const rows = Object.values(ITEMS).map((item) => ({
    item,
    won: cases.map((c) => c.you.some((_, i) => runBattle({ ...c, you: c.you.map((u, j) => (j === i ? { ...u, item: item.id } : u)) }).outcome === 'win')),
  }));
  for (const { item, won } of rows.sort((a, b) => b.won.filter(Boolean).length - a.won.filter(Boolean).length))
    themeRow(item.name, item.special ? 'special' : item.category, won);
}

if (showMods) {
  // Each modifier applies to the whole squad. Temple Fair also reports squads with a summoner.
  console.log(`\n■ Team modifiers on the same ${cases.length} late fights (none: ${pct(base, cases.length)} wins). Target: about one to one-and-a-half regular items.`);
  themeHeader('modifier');
  themeBaseRow();
  const rows = Object.values(TEAM_MODS)
    .filter((m) => m.group !== 'economy')
    .map((m) => ({ m, won: cases.map((c) => runBattle({ ...c, mods: { ...c.mods, you: [...(c.mods?.you ?? []), m] } }).outcome === 'win') }));
  for (const { m, won } of rows.sort((a, b) => b.won.filter(Boolean).length - a.won.filter(Boolean).length)) {
    let extra = '';
    if (m.requires === 'summoner') {
      const idx = cases.flatMap((c, i) => (c.you.some((u) => isSummoner(CHARACTERS[u.charId]!)) ? [i] : []));
      const g = (100 * idx.filter((i) => won[i] && !baseWin[i]).length) / idx.length;
      extra = `   with a summoner: +${Math.round(g)} (${idx.length} fights)`;
    }
    themeRow(m.name, m.group, won, extra);
  }
}
