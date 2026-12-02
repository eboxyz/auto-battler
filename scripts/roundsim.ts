/**
 * Rounds mode tuning: bots of different kinds play whole runs with real battles.
 *
 *   npm run sim:rounds          # 60 seeds per player
 *   npm run sim:rounds -- 200
 *
 * Wanted: chasing a build beats playing it steady, and both beat random play by a lot; the star
 * reaches level 3 in a good share of runs and does most of the damage; fights stay short enough for
 * a 10–15 minute run (shop time isn't counted here).
 */
import type { PackId } from '../src/game/content/types';
import { playRounds, randomStyle, type Style } from '../src/game/rounds/bot';
import { BUILDS } from '../src/game/rounds/content';
import { fight, levelOf, newRounds, owned, starOf } from '../src/game/rounds/rounds';
import { ROUNDS } from '../src/game/rounds/rivals';
import type { RoundsRun } from '../src/game/rounds/types';

const N = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 60);
const PACKS: PackId[] = ['miaokou', 'molong', 'yuejian'];
const pct = (n: number, d: number) => `${Math.round((100 * n) / Math.max(1, d))}%`.padStart(4);
const mid = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN;

const players: [string, (seed: number) => Style][] = [
  ...Object.values(BUILDS).map((b): [string, () => Style] => [b.name, () => ({ kind: 'build', build: b.id })]),
  ['Steady, no build', () => ({ kind: 'steady' })],
  ['Random', (seed) => randomStyle(seed)],
];
const roundLoss: Record<string, number[]> = {};
console.log(`${N} runs each`);
console.log(`${''.padEnd(18)}win   health left   star L2 by   star L3 by (share)   star's damage   fight time   rerolls`);
for (const [name, style] of players) {
  const runs: RoundsRun[] = [];
  const l2: number[] = [];
  const l3: number[] = [];
  const share: number[] = [];
  const losses = Array.from({ length: ROUNDS }, () => [0, 0]);
  for (let s = 0; s < N; s++) {
    let run = newRounds({ seed: 5000 + s, packs: PACKS });
    const st = style(s);
    const star = (r: RoundsRun) => (st.kind === 'build' ? owned(r, BUILDS[st.build]!.star) : (starOf(r) ?? undefined));
    const seen = { 2: 0, 3: 0 };
    run = playRounds(run, st, (r) => {
      const f = star(r);
      if (f && r.phase.kind === 'fight') {
        if (levelOf(f.copies) >= 2 && !seen[2]) seen[2] = r.round;
        if (levelOf(f.copies) >= 3 && !seen[3]) seen[3] = r.round;
        if (r.round >= 9) {
          const mine = fight(r).battle.units.filter((u) => u.side === 'you');
          const id = mine.find((u) => u.id === f.charId)?.uid;
          const total = mine.reduce((t, u) => t + u.tally.dealt, 0);
          share.push(mine.filter((u) => u.uid === id || u.summoner === id).reduce((t, u) => t + u.tally.dealt, 0) / Math.max(1, total));
        }
      }
      return false;
    });
    if (seen[2]) l2.push(seen[2]);
    if (seen[3]) l3.push(seen[3]);
    for (const l of run.log) {
      losses[l.round - 1]![1]!++;
      if (!l.won) losses[l.round - 1]![0]!++;
    }
    runs.push(run);
  }
  const won = runs.filter((r) => r.phase.kind === 'over' && r.phase.won);
  roundLoss[name] = losses.map(([a, b]) => (b ? a! / b : NaN));
  const secs = mid(won.map((r) => r.log.reduce((t, l) => t + l.ms, 0) / 1000));
  console.log(`${name.padEnd(18)}${pct(won.length, N)}   ${String(mid(won.map((r) => r.health)) || '—').padStart(6)} of 20   round ${String(mid(l2)).padStart(2)}     round ${String(mid(l3)).padStart(3)} (${pct(l3.length, N)})     ${pct(mid(share) * 100, 100)}           ${String(Math.round(secs)).padStart(4)} s      `);
}
console.log('\nShare of fights lost, by round');
console.log(`${''.padEnd(18)}${Array.from({ length: ROUNDS }, (_, i) => String(i + 1).padStart(5)).join('')}`);
for (const [name, l] of Object.entries(roundLoss)) console.log(`${name.padEnd(18)}${l.map((x) => (Number.isNaN(x) ? '—' : `${Math.round(100 * x)}%`).padStart(5)).join('')}`);
