/**
 * Everything helping a side, as one list for the bonus strip: faction bonuses with their progress,
 * the leader's perk, house rules and a one-fight event effect. Read by the screens only; battles get
 * the same effects through `battleFor`.
 */
import { CHARACTERS } from '../content/characters';
import { rivalMods, type EncounterDef } from '../content/encounters';
import { FACTION_TIERS, factionCounts, nextTier, tierAt, type FactionTier } from '../content/factions';
import { LEADERS } from '../content/leaders';
import { TEAM_MODS } from '../content/modifiers';
import { PACKS } from '../content/packs';
import type { PackId, TeamModGroup } from '../content/types';
import { squadSpecs } from './squad';
import type { RunState } from './types';

export interface Bonus {
  id: string;
  kind: 'faction' | 'rule' | 'perk' | 'pending';
  name: string;
  /** What it does now, or for a faction with no tier yet, what its first tier will do. */
  text: string;
  active: boolean;
  group?: TeamModGroup;
  /** Factions: who, how many are on the field, and the tier being counted toward (or the top one). */
  pack?: PackId;
  count?: number;
  need?: number;
}

/** Fighters who count toward faction bonuses in the next fight. */
export const fielded = (run: RunState) => squadSpecs(run).map((s) => s.charId);

/** What's helping in the fight itself: leaves out money rules, and factions with no tier yet. */
export function fightBonuses(run: RunState): Bonus[] {
  return bonuses(run).filter((x) => {
    if (x.kind === 'perk') return !!LEADERS[run.leader]!.perk.mods;
    if (x.kind === 'pending') return run.pending!.hpPct !== undefined || run.pending!.startCharge !== undefined;
    return x.active && x.group !== 'economy';
  });
}

/** Your bonuses: factions first (the run's own, then any others on the field), then everything run-long. */
export function bonuses(run: RunState): Bonus[] {
  const counts = factionCounts(fielded(run));
  const packs = [...new Set([...run.packs, ...(Object.keys(counts) as PackId[])])].filter((p) => FACTION_TIERS[p]);
  const perk = LEADERS[run.leader]!.perk;
  return [
    ...packs.map((pack): Bonus => {
      const count = counts[pack] ?? 0;
      const now = tierAt(pack, count);
      const next = nextTier(pack, count);
      return { id: `faction_${pack}`, kind: 'faction', name: PACKS[pack].name, text: (now ?? next)!.text, active: !!now, pack, count, need: (next ?? now)!.need };
    }),
    { id: 'perk', kind: 'perk', name: perk.name, text: perk.text, active: true },
    ...run.mods.map((id): Bonus => ({ id, kind: 'rule', name: TEAM_MODS[id]!.name, text: TEAM_MODS[id]!.text, active: true, group: TEAM_MODS[id]!.group })),
    ...(run.pending ? [{ id: 'pending', kind: 'pending' as const, name: 'Next fight', text: run.pending.label, active: true }] : []),
  ];
}

/** The rivals' rules, for the other end of the strip. */
export const rivalBonuses = (e: EncounterDef): Bonus[] => rivalMods(e).map((m) => ({ id: m.id, kind: 'rule', name: m.name, text: m.text, active: true, group: m.group }));

/** The faction tier that fielding this recruit would switch on, or null. Copies of someone fielded never do. */
export function tierFrom(run: RunState, charId: string): { pack: PackId; tier: FactionTier } | null {
  const pack = CHARACTERS[charId]?.pack;
  const ids = fielded(run);
  if (!pack || ids.includes(charId)) return null;
  const n = (factionCounts(ids)[pack] ?? 0) + 1;
  const tier = FACTION_TIERS[pack]?.find((t) => t.need === n);
  return tier ? { pack, tier } : null;
}
