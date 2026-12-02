/**
 * Equipment (docs/design.md §4, settled November 17). Twelve regular sidegrades at 3 gold and four
 * rule-bending specials at 6 gold, found in markets and events. Every effect is proportional, so
 * early purchases stay useful as recruits level up. Several items answer one encounter theme;
 * equipment can be swapped after inspecting the rival squad.
 */
import type { ItemDef } from './types';

export const ITEM_PRICE = 3;
export const SPECIAL_PRICE = 6;

const LIST: ItemDef[] = [
  // Survival
  { id: 'hard_hat', name: 'Hard Hat', category: 'survival', text: '+25% max health', mods: { hpPct: 0.25 } },
  { id: 'padded_jacket', name: 'Padded Jacket', category: 'survival', text: 'Starts each fight with a shield worth 25% of max health', mods: { startShieldPct: 0.25 } },
  { id: 'plastic_stool', name: 'Red Plastic Stool', category: 'survival', text: 'Takes 30% less damage from skills', mods: { skillGuardPct: 0.3 } },
  // Basic attacks
  { id: 'steel_toe_boots', name: 'Steel-Toe Boots', category: 'attacks', text: 'Normal attacks deal 25% more damage', mods: { atkPct: 0.25 } },
  { id: 'energy_tonic', name: 'Energy Tonic', category: 'attacks', text: 'Attacks 25% faster', mods: { speedPct: 0.25 } },
  // Shield-breaking
  { id: 'bolt_cutters', name: 'Bolt Cutters', category: 'shield_breaking', text: "Normal attacks remove the target's whole shield, then land in full", mods: { stripShield: true } },
  // Skill timing
  { id: 'pager', name: 'Pager', category: 'skill_timing', text: 'Skill charges 20% faster', mods: { chargePct: 0.2 } },
  { id: 'red_envelope', name: 'Red Envelope', category: 'skill_timing', text: 'Skill starts 30% charged', mods: { startCharge: 0.3 } },
  // Healing
  { id: 'herbal_tea', name: 'Herbal Tea', category: 'healing', text: 'Heals 2% of max health every second', mods: { regenPct: 0.02 } },
  { id: 'chicken_soup', name: 'Chicken Soup', category: 'healing', text: 'Healing and shields given are 30% stronger', mods: { healPct: 0.3 } },
  // Summons
  { id: 'temple_flag', name: 'Temple Flag', category: 'summons', text: 'Helpers this recruit summons get 60% more health and 40% more damage', mods: { helperHpPct: 0.6, helperAtkPct: 0.4 } },
  { id: 'firecrackers', name: 'Firecrackers', category: 'summons', text: 'Deals 50% more damage to helpers', mods: { vsHelperPct: 0.5 } },
  // Specials: each bends a rule
  { id: 'jade_bangle', name: 'Jade Bangle', category: 'survival', special: true, text: 'The first knockout each fight leaves this recruit on 30% health instead', mods: { lastStand: 0.3 } },
  { id: 'lucky_cat', name: 'Lucky Cat', category: 'skill_timing', special: true, text: "This recruit's first skill each fight fires twice", mods: { doubleFirstSkill: true } },
  { id: 'eviction_notice', name: 'Eviction Notice', category: 'attacks', special: true, text: 'Normal attacks ignore taunt, hit the lowest-health enemy in either row, and deal 20% more damage', mods: { ignoreTaunt: true, atkPct: 0.2 } },
  { id: 'gold_chain', name: 'Gold Chain', category: 'survival', special: true, text: '+20% max health and +20% damage', mods: { hpPct: 0.2, atkPct: 0.2, skillPct: 0.2 } },
];

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(LIST.map((d) => [d.id, d]));

export const itemPrice = (d: ItemDef) => (d.special ? SPECIAL_PRICE : ITEM_PRICE);
/** Half the price, rounded up, like recruits. */
export const itemResale = (d: ItemDef) => Math.ceil(itemPrice(d) / 2);
