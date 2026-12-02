/**
 * Faction bonuses (docs/design.md §7): fielding 2 or 4 different fighters from one faction gives the
 * whole crew a bonus. The core crew has none: they're the dependable filler around a faction.
 * Rivals never get these; their rules are fixed per encounter.
 *
 * Numbers were tuned so an average five-fighter team does about equally well whichever faction it
 * leans on, and so that four of a faction is worth more than two (design.md §7 has the results).
 */
import { CHARACTERS } from './characters';
import { PACKS } from './packs';
import type { PackId, StatMods, TeamModDef } from './types';

export interface FactionTier {
  /** Different fighters of the faction on the field. */
  need: number;
  text: string;
  mods: StatMods;
}

export const FACTION_TIERS: Partial<Record<PackId, [FactionTier, FactionTier]>> = {
  miaokou: [
    { need: 2, text: 'Your crew starts each fight shielded for 8% of max health', mods: { startShieldPct: 0.08 } },
    { need: 4, text: 'Your crew starts each fight shielded for 20% of max health', mods: { startShieldPct: 0.2 } },
  ],
  molong: [
    { need: 2, text: 'Your crew attacks 15% faster', mods: { speedPct: 0.15 } },
    { need: 4, text: 'Your crew attacks 40% faster', mods: { speedPct: 0.4 } },
  ],
  yuejian: [
    { need: 2, text: 'Your crew heals 1.5% of max health per second', mods: { regenPct: 0.015 } },
    { need: 4, text: 'Your crew heals 3.5% of max health per second', mods: { regenPct: 0.035 } },
  ],
  // Mostly supports, so its bonus has to bring the damage its fighters don't.
  jintangchi: [
    { need: 2, text: 'Your crew deals 20% more damage', mods: { atkPct: 0.2, skillPct: 0.2 } },
    { need: 4, text: 'Your crew deals 75% more damage', mods: { atkPct: 0.75, skillPct: 0.75 } },
  ],
};

/** How many different fighters of each faction are in this list. */
export function factionCounts(charIds: string[]): Partial<Record<PackId, number>> {
  const out: Partial<Record<PackId, number>> = {};
  for (const id of new Set(charIds)) {
    const pack = CHARACTERS[id]?.pack;
    if (pack && FACTION_TIERS[pack]) out[pack] = (out[pack] ?? 0) + 1;
  }
  return out;
}

/** The highest tier reached at this count, or null. Tiers replace each other; they don't add up. */
export const tierAt = (pack: PackId, count: number): FactionTier | null => [...(FACTION_TIERS[pack] ?? [])].reverse().find((t) => count >= t.need) ?? null;
/** The next tier to reach from this count, or null at the top. */
export const nextTier = (pack: PackId, count: number): FactionTier | null => FACTION_TIERS[pack]?.find((t) => count < t.need) ?? null;

/** The faction bonuses these fighters switch on, as team modifiers for the battle. */
export function factionMods(charIds: string[]): TeamModDef[] {
  return Object.entries(factionCounts(charIds)).flatMap(([pack, n]) => {
    const tier = tierAt(pack as PackId, n!);
    return tier ? [{ id: `faction_${pack}`, name: PACKS[pack as PackId].name, text: tier.text, group: 'team' as const, mods: tier.mods }] : [];
  });
}
