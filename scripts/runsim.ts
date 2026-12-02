/**
 * Whole-run sim: a simple greedy bot plays complete runs with real battles, to check the economy
 * (do squads reach the levels the balance sim assumes?) and compare routes.
 *
 *   npm run sim:runs              # 60 seeds per pack and route
 *   npm run sim:runs -- 200       # more seeds
 *   npm run sim:runs -- --leader=lao_zhou
 *   npm run sim:runs -- --endless  # keep going after Tian-dong: floors reached and scores
 *
 * The bot fills the squad, buys copies of recruits it owns, gives every deployed recruit an item,
 * rerolls a little, and takes free event choices unless a lucky one is on offer. It plays worse than
 * a person: it never rearranges the formation or swaps items after seeing the rivals.
 */
import { runBattle } from '../src/game/battle/engine';
import type { PackId } from '../src/game/content/types';
import { botShop } from '../src/game/run/bot';
import { floorsCleared, scoreFor } from '../src/game/run/endless';
import { act, battleFor, DEFAULT_UNLOCKS, eventChoices, newRun, options } from '../src/game/run/run';
import { canCopy, deployed, levelOf } from '../src/game/run/squad';
import type { RunState } from '../src/game/run/types';
import { STARTING_PACKS } from '../src/game/content/packs';

const SEEDS = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 60);
/** `--leader=lao_zhou` plays as an unlockable leader. */
const LEADER = process.argv.find((a) => a.startsWith('--leader='))?.slice(9) ?? 'hai_shu';
const ENDLESS = process.argv.includes('--endless');
type Route = { first: 'fight' | 'event'; second: 'elite' | 'market' };
const ROUTES: Route[] = [
  { first: 'fight', second: 'elite' },
  { first: 'fight', second: 'market' },
  { first: 'event', second: 'elite' },
  { first: 'event', second: 'market' },
];

const shopTurn = botShop;

function eventTurn(run: RunState): RunState {
  const choices = eventChoices(run).filter((c) => !c.blocked && c.id !== 'leave' && c.pick?.kind !== 'transfer');
  const c = choices.find((x) => x.lucky) ?? choices[0];
  if (!c) return act(run, { type: 'event_choice', choice: 'leave' });
  const top = [...run.recruits].filter(canCopy).sort((a, b) => b.copies - a.copies)[0];
  const args =
    c.pick?.kind === 'recruit'
      ? { charId: run.recruits.find((r) => c.pick!.kind === 'recruit' && c.pick!.ok(r.charId) && r === top)?.charId ?? run.recruits.find((r) => c.pick!.kind === 'recruit' && c.pick!.ok(r.charId))!.charId }
      : c.pick?.kind === 'option'
        ? { option: c.pick.options[0] }
        : c.pick?.kind === 'item'
          ? run.bag.length
            ? { bag: 0 }
            : { charId: run.recruits.find((r) => r.item)!.charId }
          : {};
  return act(run, { type: 'event_choice', choice: c.id, args });
}

interface Outcome {
  won: boolean;
  /** Events met, with the free or lucky choice the bot took. */
  events: string[];
  diedAt: string | null;
  finalLevels: number[];
  goldEarned: number;
  floor: number;
  score: number;
}

function play(seed: number, pack: PackId, route: Route): Outcome {
  let run = newRun({ seed, leader: LEADER, pack, unlocks: { ...DEFAULT_UNLOCKS, leaders: [LEADER] } });
  let finalLevels: number[] = [];
  const events: string[] = [];
  for (let guard = 0; guard < 300 && run.phase.kind !== 'over'; guard++) {
    const p = run.phase;
    if (p.kind === 'victory') run = act(run, { type: ENDLESS ? 'endless' : 'finish' });
    else if (p.kind === 'start_mod' || p.kind === 'mod_pick') run = act(run, { type: p.kind, id: p.offer[0]! });
    else if (p.kind === 'pack_pick') run = act(run, { type: 'pack_pick', pack: p.offer[seed % p.offer.length]! });
    else if (p.kind === 'map') {
      const opts = options(run);
      const want = run.step === 1 ? route.first : run.step === 3 ? route.second : null;
      run = act(run, { type: 'choose_node', node: (opts.find((n) => n.kind === want) ?? opts[0]!).id });
    } else if (p.kind === 'prep' || p.kind === 'fight') {
      const { input, node } = battleFor(run);
      if (node.kind === 'boss' && node.chapter === 2) finalLevels = deployed(run).map((r) => levelOf(r.copies));
      run = act(run, { type: 'fight_result', won: runBattle(input).outcome === 'win' });
    } else if (p.kind === 'event') {
      const node = run.map[run.chapter - 1]![run.step]!.find((n) => n.kind === 'event')!;
      events.push(`${node.event}${node.lucky ? '*' : ''}`);
      run = eventTurn(run);
    }
    else if (p.kind === 'shop') run = shopTurn(run);
  }
  const last = run.log[run.log.length - 1];
  const won = run.phase.kind === 'over' && run.phase.won;
  return { won, events, diedAt: won ? null : (last?.node ?? null), finalLevels, goldEarned: run.log.reduce((s, l) => s + l.gold, 0), floor: floorsCleared(run), score: scoreFor(run) };
}

const pct = (n: number, d: number) => `${Math.round((100 * n) / d)}%`;
const pad = (v: string | number, n: number) => String(v).padEnd(n);
const lpad = (v: string | number, n: number) => String(v).padStart(n);

/** Where runs end, by the encounter's name. */
function deathName(nodeId: string): string {
  return nodeId.replace(/^c(\d)s(\d).*/, (_, c, s) => `ch${c} ${['first', 'choice', 'mid', 'elite/market', 'boss'][Number(s)]}`);
}

if (ENDLESS) {
  const q = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))]!;
  console.log(`■ Endless: ${SEEDS} seeds per pack and route, greedy bot, leader ${LEADER}. Floors cleared (p10 / median / p90) and scores.`);
  for (const route of ROUTES)
    for (const pack of STARTING_PACKS) {
      const res = Array.from({ length: SEEDS }, (_, i) => play(1000 + i, pack, route));
      const floors = res.map((r) => r.floor);
      const scores = res.map((r) => r.score);
      const past10 = res.filter((r) => r.floor > 10).length;
      console.log(`  ${pad(`${route.first}+${route.second}`, 16)}${pad(pack, 10)} reached endless ${lpad(pct(past10, SEEDS), 4)}   floors ${q(floors, 0.1)} / ${q(floors, 0.5)} / ${q(floors, 0.9)}   score ${q(scores, 0.5)} (best ${Math.max(...scores)})`);
    }
  process.exit(0);
}
console.log(`■ Whole runs: ${SEEDS} seeds per pack and route, greedy bot, leader ${LEADER}`);
console.log(`  ${pad('route', 16)}${pad('pack', 10)}${lpad('win', 6)}${lpad('gold', 6)}   final squad levels      where runs end`);
for (const route of ROUTES)
  for (const pack of STARTING_PACKS) {
    const res = Array.from({ length: SEEDS }, (_, i) => play(1000 + i, pack, route));
    const wins = res.filter((r) => r.won).length;
    const deaths = new Map<string, number>();
    for (const r of res) if (r.diedAt) deaths.set(deathName(r.diedAt), (deaths.get(deathName(r.diedAt)) ?? 0) + 1);
    const lv = res.filter((r) => r.finalLevels.length);
    const avg = (k: number) => (lv.length ? (lv.reduce((s, r) => s + r.finalLevels.filter((l) => l === k).length, 0) / lv.length).toFixed(1) : '—');
    const gold = Math.round(res.reduce((s, r) => s + r.goldEarned, 0) / res.length);
    const ends = [...deaths.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${pct(v, SEEDS)}`).join(', ');
    console.log(`  ${pad(`${route.first}+${route.second}`, 16)}${pad(pack, 10)}${lpad(pct(wins, SEEDS), 6)}${lpad(gold, 6)}   L1 ${avg(1)} · L2 ${avg(2)} · L3 ${avg(3)}   ${ends}`);
  }

if (process.argv.includes('--events')) {
  // Win rate by the first event met, on the event routes.
  const by = new Map<string, { w: number; n: number }>();
  for (const route of ROUTES.filter((r) => r.first === 'event'))
    for (const pack of STARTING_PACKS)
      for (let i = 0; i < SEEDS; i++) {
        const r = play(1000 + i, pack, route);
        const k = r.events[0] ?? '(none)';
        const e = by.get(k) ?? { w: 0, n: 0 };
        e.n++;
        if (r.won) e.w++;
        by.set(k, e);
      }
  console.log('\n■ Event routes by the chapter 1 event (* = lucky)');
  for (const [k, e] of [...by].sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)) console.log(`  ${pad(k, 20)}${lpad(pct(e.w, e.n), 6)}${lpad(e.n, 6)}`);
}
