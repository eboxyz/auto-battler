/**
 * Chapter maps (docs/design.md §2), the same fixed shape in both chapters:
 * first node → standard fight or event → standard fight → elite or market → boss.
 * Standard-fight themes are drawn without repeats inside a chapter. Chapter 1 is made at the start
 * of the run; chapter 2 at the second-pack choice, since its market can be either pack. Endless
 * chapters (3+) are generated in endless.ts as the run reaches them.
 */
import { ENCOUNTERS } from '../content/encounters';
import type { PackId } from '../content/types';
import { CAMPAIGN_CHAPTERS, makeEndlessChapter } from './endless';
import { EVENTS, LUCKY_CHANCE } from './events';
import { pick, pickDistinct, pickWeighted, stream } from './rng';
import type { MapNode } from './types';

const standards = (chapter: number) =>
  Object.values(ENCOUNTERS)
    .filter((e) => e.kind === 'standard' && e.chapter === chapter)
    .map((e) => e.id);
const only = (chapter: number, kind: 'opening' | 'elite' | 'boss') => Object.values(ENCOUNTERS).find((e) => e.chapter === chapter && e.kind === kind)!.id;

export function makeChapter(seed: number, chapter: number, packs: PackId[], seenEvents: string[]): MapNode[][] {
  if (chapter > CAMPAIGN_CHAPTERS) return makeEndlessChapter(seed, chapter, packs, seenEvents);
  const rng = stream(seed, `map:${chapter}`);
  const themes = pickDistinct(standards(chapter), chapter === 1 ? 2 : 3, rng);
  const pool = Object.values(EVENTS).filter((e) => !seenEvents.includes(e.id));
  const event = pickWeighted(pool, (e) => e.weight, rng);
  const lucky = rng() < LUCKY_CHANCE;
  const market = chapter === 1 ? packs[0]! : pick(packs, rng)!;
  const n = (step: number, opt: string, node: Omit<MapNode, 'id' | 'chapter' | 'step'>): MapNode => ({ id: `c${chapter}s${step}${opt}`, chapter, step, ...node });

  const first = chapter === 1 ? n(0, 'a', { kind: 'opening', encounter: only(1, 'opening') }) : n(0, 'a', { kind: 'fight', encounter: themes.pop()! });
  return [
    [first],
    [n(1, 'a', { kind: 'fight', encounter: themes[0]! }), ...(event ? [n(1, 'b', { kind: 'event', event: event.id, lucky })] : [])],
    [n(2, 'a', { kind: 'fight', encounter: themes[1]! })],
    [n(3, 'a', { kind: 'elite', encounter: only(chapter, 'elite') }), n(3, 'b', { kind: 'market', pack: market })],
    [n(4, 'a', { kind: 'boss', encounter: only(chapter, 'boss') })],
  ];
}
