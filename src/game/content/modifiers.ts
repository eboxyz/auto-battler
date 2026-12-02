/**
 * Team modifiers (docs/design.md §7, settled November 17). Permanent and broadly useful, never
 * counters: counters are items, swapped after inspecting the rivals. Each should be worth about
 * one to one-and-a-half regular items; `npm run sim -- --mods` checks them.
 */
import type { CharacterDef, PerLevel, TeamModDef } from './types';

/** Modifiers don't level, so every level gets the same value. */
const all = (v: number): PerLevel => [v, v, v];

const LIST: TeamModDef[] = [
  // Front row
  { id: 'scooter_barricade', name: 'Scooter Barricade', group: 'front', row: 'front', text: 'Front row: +15% max health', mods: { hpPct: 0.15 } },
  { id: 'rain_ponchos', name: 'Rain Ponchos', group: 'front', row: 'front', text: 'Front row starts each fight shielded for 15% of max health', mods: { startShieldPct: 0.15 } },
  // Back row
  { id: 'back_door', name: 'Back Door', group: 'back', row: 'back', text: 'Back row attacks 20% faster', mods: { speedPct: 0.2 } },
  { id: 'rooftop_spotter', name: 'Rooftop Spotter', group: 'back', row: 'back', text: 'Back-row skills deal 25% more damage', mods: { skillPct: 0.25 } },
  // Whole team
  { id: 'morning_tai_chi', name: 'Morning Tai Chi', group: 'team', text: 'Every recruit heals 1.5% of max health per second', mods: { regenPct: 0.015 } },
  { id: 'late_night_coffee', name: 'Late-Night Coffee', group: 'team', text: 'Skills charge 10% faster', mods: { chargePct: 0.1 } },
  { id: 'early_bird_special', name: 'Early Bird Special', group: 'team', text: 'Skills start 15% charged', mods: { startCharge: 0.15 } },
  // Rule-benders
  {
    id: 'temple_fair', name: 'Temple Fair', group: 'rule', requires: 'summoner', text: 'A third helper space, and helpers get 60% more health and 30% more damage',
    mods: { helperHpPct: 0.6, helperAtkPct: 0.3 }, rules: { helperSpaces: 1 },
  },
  {
    id: 'sworn_brothers', name: 'Sworn Brothers', group: 'rule', text: 'When a recruit is knocked out, the rest deal 20% more damage for 5 s',
    rules: { onAllyDown: [{ kind: 'status', to: 'self', status: 'power', ms: all(5000), value: all(0.2) }] },
  },
  {
    id: 'overtime_pay', name: 'Overtime Pay', group: 'rule', text: "From 10 s, your side deals 30% more damage, and your healing and shields aren't halved in overtime",
    rules: { lateDamage: [{ afterMs: 10_000, pct: 0.3 }], overtimeFullSupport: true },
  },
  // Economy: starting offer only
  { id: 'side_hustle', name: 'Side Hustle', group: 'economy', text: '+1 gold after every completed node', gold: { perNode: 1 } },
  { id: 'regulars_discount', name: "Regulars' Discount", group: 'economy', text: 'The first reroll in every shop is free', gold: { freeRerolls: 1 } },
];

export const TEAM_MODS: Record<string, TeamModDef> = Object.fromEntries(LIST.map((d) => [d.id, d]));

export const isSummoner = (c: CharacterDef) => c.skill.effects.some((e) => e.kind === 'summon');

/** Whether a modifier would do anything for this squad; offers skip the ones that wouldn't. */
export function modFits(m: TeamModDef, squad: CharacterDef[]): boolean {
  if (m.requires === 'summoner') return squad.some(isSummoner);
  return true;
}
