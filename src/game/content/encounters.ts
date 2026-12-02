/**
 * Rival squads. DRAFT: first-pass squads per theme and chapter so the sim has something to
 * measure. Difficulty follows chapter depth only (docs/design.md §2). Squad order is the
 * stable order used for tie-breaks.
 */
import type { BattleInput, UnitSpec } from '../battle/engine';
import { TEAM_MODS } from './modifiers';
import type { Level, Row, TeamModDef } from './types';

export type EncounterKind = 'opening' | 'standard' | 'elite' | 'boss';
export type ThemeId = 'street' | 'wall' | 'backrow' | 'swarm' | 'shield' | 'boss';

export interface EncounterDef {
  id: string;
  name: string;
  kind: EncounterKind;
  /** 1–2 for the campaign; endless chapters (3+) are generated from these (src/game/run/endless.ts). */
  chapter: number;
  theme: ThemeId;
  /** The mechanic shown on the map before you commit. */
  mechanic: string;
  squad: { charId: string; row: Row; level: Level; item?: string }[];
  /** District backdrop (art/source/areas/<area>_day|night.png). Defaults by chapter. */
  area?: string;
  night?: boolean;
  /** Elites carry one visible team modifier, fixed per encounter (docs/design.md §7). */
  mod?: string;
  /** Endless elites: more house rules on top of `mod`. */
  extraMods?: string[];
  /** Endless depth: extra health, damage and skill damage for the whole rival squad (0.1 = +10%). */
  ramp?: number;
}

/** Everything the rivals bring to the fight: their house rules, then the endless boost if any. */
export function rivalMods(e: EncounterDef): TeamModDef[] {
  const rules = [...(e.mod ? [e.mod] : []), ...(e.extraMods ?? [])].map((id) => TEAM_MODS[id]!);
  if (!e.ramp) return rules;
  const pct = Math.round(e.ramp * 100);
  return [...rules, { id: 'hardened', name: 'Hardened', text: `+${pct}% health and damage`, group: 'team', mods: { hpPct: e.ramp, atkPct: e.ramp, skillPct: e.ramp } }];
}

/** A battle against this encounter: the squad in its stable order, plus the elite's modifier. */
export function encounterInput(e: EncounterDef, you: UnitSpec[], youMods: TeamModDef[] = []): BattleInput {
  const them = e.squad.map((u, order) => ({ ...u, order }));
  return { you, them, mods: { you: youMods, them: rivalMods(e) } };
}

/** Chapter 1 runs by day in Wanhua and ends in the East District; chapter 2 runs by night in Zhongshan and ends in Xinyi. */
export function encounterScene(e: EncounterDef): { area: string; night: boolean } {
  const area = e.area ?? (e.kind === 'boss' ? (e.chapter === 1 ? 'east' : 'xinyi') : e.chapter === 1 ? 'wanhua' : 'zhongshan');
  return { area, night: e.night ?? e.chapter >= 2 };
}

const F = (charId: string, level: Level = 1) => ({ charId, row: 'front' as const, level });
const B = (charId: string, level: Level = 1) => ({ charId, row: 'back' as const, level });

const LIST: EncounterDef[] = [
  /* ---------- Chapter 1 ---------- */
  { id: 'c1_opening', name: 'Street Punks', kind: 'opening', chapter: 1, theme: 'street', mechanic: 'Two grunts. Safe for any starting crew.', squad: [F('street_punk'), F('street_punk')] },
  { id: 'c1_wall', name: 'Bouncer Line', kind: 'standard', chapter: 1, theme: 'wall', mechanic: 'Tough front row that draws your attacks.', squad: [F('a_jian'), F('lao_zhou'), B('street_punk')] },
  { id: 'c1_backrow', name: 'Scooter Raid', kind: 'standard', chapter: 1, theme: 'backrow', mechanic: 'Hits your back row directly.', squad: [F('street_punk'), F('a_hao'), B('a_xiong')] },
  { id: 'c1_swarm', name: 'Temple Procession', kind: 'standard', chapter: 1, theme: 'swarm', mechanic: 'Keeps calling helpers into the front row.', squad: [F('street_punk'), B('kun_bo'), B('a_tai')] },
  { id: 'c1_shield', name: 'Company Men', kind: 'standard', chapter: 1, theme: 'shield', mechanic: 'Shields soak up your damage.', squad: [F('street_punk'), F('street_punk'), B('vivi')] },
  { id: 'c1_elite', name: 'Velvet Rope', kind: 'elite', chapter: 1, theme: 'wall', mod: 'back_door', mechanic: 'Tough front row behind layers of shields, with a heavy hitter.', squad: [F('da_kuai'), F('a_biao'), B('gui_yi'), B('vivi'), B('jackpot')] },
  {
    id: 'c1_boss', name: 'Jin-shao', kind: 'boss', chapter: 1, theme: 'boss', mechanic: "Daddy's Money: the front row starts shielded and keeps getting more.",
    squad: [F('da_kuai', 2), F('a_biao'), B('jin_shao', 2), B('vivi', 2), B('lao_liu')],
  },

  /* ---------- Chapter 2 ---------- */
  { id: 'c2_wall', name: 'Night Shift', kind: 'standard', chapter: 2, theme: 'wall', mechanic: 'Tough front row with a healer and a heavy hitter behind it.', squad: [F('a_jian', 2), F('lao_zhou', 2), F('street_punk', 2), B('yue_jie', 2), B('jackpot', 2)] },
  { id: 'c2_backrow', name: 'Arcade Gang', kind: 'standard', chapter: 2, theme: 'backrow', mechanic: 'Exposes and hits your back row.', squad: [F('street_punk', 2), F('a_jie', 2), B('a_hao', 2), B('a_xiong', 2), B('jackpot', 2)] },
  { id: 'c2_swarm', name: 'Festival Night', kind: 'standard', chapter: 2, theme: 'swarm', mechanic: 'Helpers pile in and explode when they fall.', squad: [F('a_shun', 2), F('street_punk', 2), B('kun_bo', 2), B('a_tai', 2), B('intern', 2)] },
  { id: 'c2_shield', name: 'Expense Account', kind: 'standard', chapter: 2, theme: 'shield', mechanic: 'Shields on every row.', squad: [F('tie_ge', 2), F('street_punk', 2), B('jin_shao', 2), B('vivi', 2), B('gui_yi', 2)] },
  { id: 'c2_elite', name: 'Site Inspection', kind: 'elite', chapter: 2, theme: 'wall', mod: 'rooftop_spotter', mechanic: 'Heavy hits and stuns behind a healed front row.', squad: [F('tie_ge', 3), F('a_jian', 2), B('secretary_lin', 2), B('jackpot', 2), B('yue_jie', 2)] },
  {
    id: 'c2_boss', name: 'Tian-dong', kind: 'boss', chapter: 2, theme: 'boss', mechanic: 'Permits: his whole squad hits harder every few seconds, stacking.',
    squad: [F('tie_ge', 3), F('da_kuai', 2), F('a_biao', 2), B('tian_dong', 3), B('secretary_lin', 2)],
  },
];

export const ENCOUNTERS: Record<string, EncounterDef> = Object.fromEntries(LIST.map((d) => [d.id, d]));
