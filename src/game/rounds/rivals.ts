/**
 * The twelve rounds: who you face, and how strong they are. Squads reuse the original mode's
 * encounters; `power` adds to every rival's health, damage, healing and shields, tuned with
 * `npm run sim:rounds`. Bosses are fixed; the rest are drawn per run without repeats.
 */
import { ENCOUNTERS } from '../content/encounters';
import { TEAM_MODS } from '../content/modifiers';
import type { Level, Row, TeamModDef } from '../content/types';
import { pickDistinct, stream } from '../run/rng';

export const ROUNDS = 12;
export const isBoss = (round: number) => round % 4 === 0;
/** Which third of the run a round is in: scales faction effects and how much a loss hurts. */
export const stageOf = (round: number) => Math.min(3, Math.ceil(round / 4)) as Level;

interface RoundDef {
  size: number;
  /** How many of them are level 2 and level 3, strongest first. */
  l2: number;
  l3: number;
  power: number;
}
/** Index 0 is round 1. */
export const ROUND_DEFS: RoundDef[] = [
  { size: 2, l2: 0, l3: 0, power: 0 },
  { size: 3, l2: 0, l3: 0, power: 0.55 },
  { size: 3, l2: 0, l3: 0, power: 1.8 },
  { size: 5, l2: 0, l3: 0, power: 1.3 },
  { size: 5, l2: 0, l3: 0, power: 1.75 },
  { size: 5, l2: 2, l3: 0, power: 2.25 },
  { size: 5, l2: 3, l3: 0, power: 2.65 },
  { size: 5, l2: 5, l3: 0, power: 2.85 },
  { size: 5, l2: 5, l3: 0, power: 3.95 },
  { size: 5, l2: 4, l3: 1, power: 6.35 },
  { size: 5, l2: 3, l3: 2, power: 7.25 },
  { size: 5, l2: 2, l3: 3, power: 8.55 },
];

export interface RoundRival {
  round: number;
  name: string;
  mechanic: string;
  boss: boolean;
  area: string;
  night: boolean;
  squad: { charId: string; row: Row; level: Level }[];
  power: number;
  rules: TeamModDef[];
}

const CH1 = ['c1_wall', 'c1_backrow', 'c1_swarm', 'c1_shield'];
const CH2 = ['c2_wall', 'c2_backrow', 'c2_swarm', 'c2_shield'];
const AREAS = ['wanhua', 'ximending', 'zhongshan'];

/** The encounter template for a round of this run. */
function templateFor(seed: number, round: number): string {
  if (round === 1) return 'c1_opening';
  if (round === 4) return 'c1_boss';
  if (round === 8) return 'c2_elite';
  if (round === 12) return 'c2_boss';
  if (round < 4) return pickDistinct(CH1, 2, stream(seed, 'rivals:1'))[round - 2]!;
  const stage = round < 8 ? 2 : 3;
  return pickDistinct(CH2, 3, stream(seed, `rivals:${stage}`))[(round - 1) % 4]!;
}

export function rivalFor(seed: number, round: number): RoundRival {
  const e = ENCOUNTERS[templateFor(seed, round)]!;
  const def = ROUND_DEFS[round - 1]!;
  // The template's own levels say who leads the squad: they level first.
  const ranked = e.squad.map((u, i) => ({ u, i })).sort((a, b) => b.u.level - a.u.level || a.i - b.i);
  const level = new Map(ranked.map(({ i }, k) => [i, (k < def.l3 ? 3 : k < def.l3 + def.l2 ? 2 : 1) as Level]));
  const boss = isBoss(round);
  return {
    round,
    name: e.name,
    mechanic: round === 1 ? 'Two grunts to warm up on.' : e.mechanic,
    boss,
    area: round === 4 ? 'east' : round === 12 ? 'xinyi' : AREAS[stageOf(round) - 1]!,
    night: round > 6,
    squad: e.squad.slice(0, def.size).map((u, i) => ({ charId: u.charId, row: u.row, level: level.get(i)! })),
    power: def.power,
    rules: e.mod ? [TEAM_MODS[e.mod]!] : [],
  };
}
