/**
 * Endless mode (docs/design.md §2): after Tian-dong the run can keep going. Every stop is a floor
 * (the campaign is floors 1–10, endless starts at 11) and the score is what the leaderboard ranks.
 *
 * Endless chapters keep the chapter shape (fight, fight or event, fight, elite or market, boss), but
 * their rivals are generated: each fight takes a chapter 2 squad as its template and remixes it,
 * swapping some members for others of the same role and row, so every run meets different squads
 * while each theme keeps its identity. Rivals reach level 2–3 in chapter 3 and level 3 after, and
 * get a health and damage boost that grows each chapter; elites gain an extra house rule per chapter and
 * bosses alternate between Jin-shao's and Tian-dong's squads. Everything is drawn from seeded
 * streams, so a run can be replayed exactly (replay.ts).
 */
import { CHARACTERS } from '../content/characters';
import { ENCOUNTERS, type EncounterDef } from '../content/encounters';
import { isSummoner, TEAM_MODS } from '../content/modifiers';
import type { Level, PackId } from '../content/types';
import { EVENTS, LUCKY_CHANCE } from './events';
import { pick, pickDistinct, pickWeighted, stream, type Rng } from './rng';
import type { MapNode, RunState } from './types';

/* ---------- Floors and score ---------- */

export const STEPS_PER_CHAPTER = 5;
/** The campaign's last chapter; endless chapters come after it. */
export const CAMPAIGN_CHAPTERS = 2;

export const floorOf = (n: Pick<MapNode, 'chapter' | 'step'>) => (n.chapter - 1) * STEPS_PER_CHAPTER + n.step + 1;

/** The floor the run is on now (the step being chosen or played). */
export const currentFloor = (run: RunState) => floorOf({ chapter: run.chapter, step: run.step });

/** Points for clearing a node: its floor number, doubled for elites and tripled for bosses. */
export const floorPoints = (n: MapNode) => floorOf(n) * (n.kind === 'elite' ? 2 : n.kind === 'boss' ? 3 : 1);

function clearedNodes(run: RunState): MapNode[] {
  const byId = new Map(run.map.flat(2).map((n) => [n.id, n]));
  return run.log.filter((l) => l.won !== false).flatMap((l) => byId.get(l.node) ?? []);
}

/** The leaderboard score: every cleared floor is worth its number; elites ×2, bosses ×3. */
export const scoreFor = (run: RunState) => clearedNodes(run).reduce((s, n) => s + floorPoints(n), 0);

/** The highest floor cleared. */
export const floorsCleared = (run: RunState) => clearedNodes(run).reduce((m, n) => Math.max(m, floorOf(n)), 0);

/** Total battle time in ms: the leaderboard's tie-break (less is better). */
export const fightTime = (run: RunState) => run.log.reduce((s, l) => s + (l.ms ?? 0), 0);

/* ---------- Rival generation ---------- */

/** Health, damage and skill boost per endless chapter, from chapter 3 (+20%, +40%, …). The run bot reaches floor 18–23 at the median with this; see design.md §2. */
export const ENDLESS_RAMP = 0.2;
/** Chance that each rival is swapped for another of the same role and row. */
const SWAP_CHANCE = 0.4;
/** Characters whose kit is a boss's signature mechanic: never swapped in or out. */
const SIGNATURE = ['jin_shao', 'tian_dong'];
const THEMES = ['c2_wall', 'c2_backrow', 'c2_swarm', 'c2_shield'];

const rampFor = (chapter: number) => Math.max(0, chapter - CAMPAIGN_CHAPTERS) * ENDLESS_RAMP;

function levelFor(chapter: number, base: Level, rng: Rng): Level {
  if (chapter > CAMPAIGN_CHAPTERS + 1) return 3;
  return rng() < 1 / 3 ? 3 : (Math.max(2, base) as Level);
}

/** A template squad remixed for an endless chapter. */
function remix(template: EncounterDef, node: Pick<MapNode, 'chapter' | 'step' | 'id'>, rng: Rng, swap: boolean): EncounterDef {
  const squad = template.squad.map((u) => ({ ...u }));
  if (swap) {
    for (const u of squad) {
      const def = CHARACTERS[u.charId]!;
      if (SIGNATURE.includes(u.charId) || rng() >= SWAP_CHANCE) continue;
      const taken = squad.map((x) => x.charId);
      const alt = pick(
        Object.values(CHARACTERS).filter((c) => c.role === def.role && c.row === def.row && !SIGNATURE.includes(c.id) && !taken.includes(c.id)),
        rng,
      );
      if (alt) u.charId = alt.id;
    }
  }
  for (const u of squad) u.level = levelFor(node.chapter, u.level, rng);
  return { ...template, id: `${template.id}@${node.id}`, chapter: node.chapter, squad, ramp: rampFor(node.chapter) || undefined };
}

/** Elites carry their template's house rule plus one more per endless chapter (at most five). */
function eliteRules(e: EncounterDef, chapter: number, rng: Rng): string[] {
  const hasSummoner = e.squad.some((u) => isSummoner(CHARACTERS[u.charId]!));
  const pool = Object.values(TEAM_MODS).filter((m) => m.group !== 'economy' && m.id !== e.mod && (m.requires !== 'summoner' || hasSummoner));
  return pickDistinct(pool, Math.min(4, chapter - CAMPAIGN_CHAPTERS), rng).map((m) => m.id);
}

/** An endless chapter (3 and up): generated rivals, the usual shape, events allowed to repeat once all are used. */
export function makeEndlessChapter(seed: number, chapter: number, packs: PackId[], seenEvents: string[]): MapNode[][] {
  const rng = stream(seed, `map:${chapter}`);
  const themes = pickDistinct(THEMES, 3, rng);
  const unseen = Object.values(EVENTS).filter((e) => !seenEvents.includes(e.id));
  const event = pickWeighted(unseen.length ? unseen : Object.values(EVENTS), (e) => e.weight, rng);
  const lucky = rng() < LUCKY_CHANCE;
  const market = pick(packs, rng)!;
  const gen = stream(seed, `rivals:${chapter}`);

  const fight = (step: number, opt: string, kind: 'fight' | 'elite' | 'boss', templateId: string): MapNode => {
    const base = { id: `c${chapter}s${step}${opt}`, chapter, step };
    const template = ENCOUNTERS[templateId]!;
    const rival = remix(template, base, gen, kind !== 'boss');
    if (kind === 'elite') rival.extraMods = eliteRules(rival, chapter, gen);
    return { ...base, kind, encounter: templateId, rival };
  };
  const boss = chapter % 2 === 1 ? 'c1_boss' : 'c2_boss';
  return [
    [fight(0, 'a', 'fight', themes[0]!)],
    [fight(1, 'a', 'fight', themes[1]!), ...(event ? [{ id: `c${chapter}s1b`, chapter, step: 1, kind: 'event' as const, event: event.id, lucky }] : [])],
    [fight(2, 'a', 'fight', themes[2]!)],
    [fight(3, 'a', 'elite', 'c2_elite'), { id: `c${chapter}s3b`, chapter, step: 3, kind: 'market', pack: market }],
    [fight(4, 'a', 'boss', boss)],
  ];
}
