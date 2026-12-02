/**
 * Rounds mode content (docs/rounds.md): what recruits cost, which fighters grow or change at level 3,
 * items that combine, faction effects you can see, house rules with a catch, and builds to aim for.
 * Characters, their skills and the battle engine are shared with the original mode.
 */
import { CHARACTERS } from '../content/characters';
import type { Level, PackId, SkillDef, StatMods, TeamModDef, TimedRule } from '../content/types';

export type Cost = 1 | 2 | 3 | 4 | 5;

/** One fighter of each faction at every cost; the core crew fills in the cheap end. */
const COST_ORDER: Record<Cost, string[]> = {
  1: ['hai_shu', 'a_di', 'intern', 'a_biao', 'a_gan', 'lao_zhang', 'vivi'],
  2: ['jackpot', 'kun_bo', 'a_hao', 'a_jian', 'da_kuai'],
  3: ['lao_zhou', 'gui_yi', 'a_jie', 'coco', 'bao_zhu'],
  4: ['a_cai', 'a_shun', 'xiao_zhen', 'chen_daishu', 'lao_liu'],
  5: ['a_tai', 'a_xiong', 'yue_jie', 'jin_shao'],
};
export const COSTS: Record<string, Cost> = Object.fromEntries(Object.entries(COST_ORDER).flatMap(([c, ids]) => ids.map((id) => [id, Number(c) as Cost])));

/** Extra health, damage, healing and shields by cost, on top of kits that are otherwise about equal. */
export const COST_POWER: Record<Cost, number> = { 1: 0, 2: 0.15, 3: 0.3, 4: 0.55, 5: 0.9 };
/** Extra by level, on top of the engine's ×1 / ×1.5 / ×2: about ×1.8 and ×3.2 in all. */
export const LEVEL_POWER: Record<Level, number> = { 1: 0, 2: 0.2, 3: 0.6 };

/** Damage, meaning normal attacks and skills alike. */
const dmg = (n: number): StatMods => ({ atkPct: n, skillPct: n });

/* ---------- Monsters ---------- */

export interface Growth {
  /** What each stack gives, for the rest of the run. */
  per: StatMods;
  /** How stacks are earned. */
  on: 'ko' | 'survive' | 'fight';
  text: string;
}

/** Fighters who get stronger for the whole run. */
export const GROWTH: Record<string, Growth> = {
  hai_shu: { on: 'survive', per: { hpPct: 0.1, atkPct: 0.05 }, text: 'Every fight he survives: +10% health and +5% damage for the rest of the run' },
  a_gan: { on: 'ko', per: dmg(0.07), text: 'Every knockout: +7% damage for the rest of the run, starting at once' },
  kun_bo: { on: 'fight', per: { helperHpPct: 0.5, helperAtkPct: 0.5 }, text: 'Every fight he joins: his helpers get +50% health and damage for the rest of the run' },
  jackpot: { on: 'ko', per: dmg(0.1), text: 'Every knockout: +10% damage for the rest of the run, and 1 gold (up to 3 a round)' },
};
/** Gold per knockout, and the most a round pays. */
export const KO_GOLD: Record<string, number> = { jackpot: 3 };

/** Skills that become something else at level 3. */
export const LEVEL_3: Record<string, SkillDef> = {
  hai_shu: {
    name: 'Earthquake', text: 'Draws enemy attacks and shakes the whole street', charge: 5000, start: 0.5,
    effects: [
      { kind: 'status', to: 'self', status: 'taunt', ms: [3000, 3000, 3000] },
      { kind: 'status', to: 'allies_front', status: 'guard', ms: [3000, 3000, 3000], value: [0.4, 0.4, 0.4] },
      { kind: 'damage', to: 'enemies', amount: [0, 0, 0], maxHpPct: 0.14 },
      { kind: 'status', to: 'enemies', status: 'stun', ms: [600, 600, 600] },
    ],
  },
  a_gan: {
    name: 'Nobody Is Safe', text: 'A flurry that hits every enemy, again and again', charge: 4000, start: 0.3,
    effects: [{ kind: 'damage', to: 'enemies', amount: [5, 7, 9], hits: 5 }],
  },
  kun_bo: {
    name: 'Grand Procession', text: 'Calls two runners at once and drives every ally on', charge: 5000, start: 0.65,
    effects: [
      { kind: 'summon', helper: 'troupe_runner' },
      { kind: 'summon', helper: 'troupe_runner' },
      { kind: 'status', to: 'allies', status: 'power', ms: [4000, 4000, 4000], value: [0.5, 0.5, 0.5] },
    ],
  },
  jackpot: {
    name: 'All or Nothing', text: 'Three enormous hits, each on whoever is healthiest', charge: 5000, start: 0.3,
    effects: [{ kind: 'damage', to: 'enemy_healthiest', amount: [30, 45, 64], hits: 3 }],
  },
};

/* ---------- Items: two basics make one finished item ---------- */

export interface RoundsItem {
  id: string;
  name: string;
  text: string;
  mods: StatMods;
  /** The two basics it's made from; basics have none. */
  from?: [string, string];
  /** Stacks earned per knockout by whoever wears it, for the rest of the run. */
  perKo?: StatMods;
}

const ITEM_LIST: RoundsItem[] = [
  { id: 'hard_hat', name: 'Hard Hat', text: '+20% health', mods: { hpPct: 0.2 } },
  { id: 'steel_toe_boots', name: 'Steel-Toe Boots', text: '+20% damage', mods: dmg(0.2) },
  { id: 'energy_tonic', name: 'Energy Tonic', text: 'Attacks 20% faster', mods: { speedPct: 0.2 } },
  { id: 'pager', name: 'Pager', text: 'Skill charges 15% faster', mods: { chargePct: 0.15 } },

  { id: 'padded_jacket', name: 'Padded Jacket', from: ['hard_hat', 'hard_hat'], text: '+60% health. Attacks also deal 4% of their own max health', mods: { hpPct: 0.6, hpAtkPct: 0.04 } },
  { id: 'jade_bangle', name: 'Jade Bangle', from: ['hard_hat', 'steel_toe_boots'], text: '+30% health and damage. The first knockout each fight leaves them on 50% health instead', mods: { hpPct: 0.3, ...dmg(0.3), lastStand: 0.5 } },
  { id: 'plastic_stool', name: 'Red Plastic Stool', from: ['energy_tonic', 'hard_hat'], text: '+35% health, attacks 25% faster. Hits back for 60% of every attack they take', mods: { hpPct: 0.35, speedPct: 0.25, thornsPct: 0.6 } },
  { id: 'herbal_tea', name: 'Herbal Tea', from: ['hard_hat', 'pager'], text: '+30% health, skill charges 20% faster. Heals for 25% of all damage dealt', mods: { hpPct: 0.3, chargePct: 0.2, lifestealPct: 0.25 } },
  { id: 'gold_chain', name: 'Gold Chain', from: ['steel_toe_boots', 'steel_toe_boots'], text: '+40% damage. Every knockout adds 4% health and damage for the rest of the run', mods: dmg(0.4), perKo: { hpPct: 0.04, ...dmg(0.04) } },
  { id: 'bolt_cutters', name: 'Bolt Cutters', from: ['energy_tonic', 'steel_toe_boots'], text: '+25% damage, attacks 25% faster. Attacks cut through shields and hit the whole row for 60%', mods: { ...dmg(0.25), speedPct: 0.25, cleavePct: 0.6, stripShield: true } },
  { id: 'firecrackers', name: 'Firecrackers', from: ['pager', 'steel_toe_boots'], text: '+25% damage, skill charges 25% faster. After each skill, the next two attacks hit every enemy', mods: { ...dmg(0.25), chargePct: 0.25, blastAttacks: 2 } },
  { id: 'chicken_soup', name: 'Chicken Soup', from: ['energy_tonic', 'energy_tonic'], text: 'Attacks 40% faster, and every attack speeds them up 4% more for the fight, up to double', mods: { speedPct: 0.4, rampSpeedPct: 0.04 } },
  { id: 'lucky_cat', name: 'Lucky Cat', from: ['energy_tonic', 'pager'], text: 'Attacks 25% faster. Every attack charges 10% of their skill', mods: { speedPct: 0.25, chargePct: 0.1, chargeOnAttack: 0.1 } },
  { id: 'red_envelope', name: 'Red Envelope', from: ['pager', 'pager'], text: 'Skill charges 25% faster, and every skill fires twice', mods: { chargePct: 0.25, doubleSkill: true } },
];
export const ROUNDS_ITEMS: Record<string, RoundsItem> = Object.fromEntries(ITEM_LIST.map((i) => [i.id, i]));
export const BASICS = ITEM_LIST.filter((i) => !i.from).map((i) => i.id);
export const FINISHED = ITEM_LIST.filter((i) => i.from).map((i) => i.id);
export const isBasic = (id: string) => !ROUNDS_ITEMS[id]!.from;
/** What two items make, or null when they don't combine. */
export function combine(a: string, b: string): string | null {
  const key = [a, b].sort().join();
  return ITEM_LIST.find((i) => i.from && [...i.from].sort().join() === key)?.id ?? null;
}

/* ---------- Factions ---------- */

export interface RoundsTier {
  need: number;
  text: string;
  mods?: StatMods;
  timed?: (stage: Level) => TimedRule;
  /** Gold per knockout your crew lands, up to `most` a round. */
  koGold?: number;
}

/** Four fighters also keep the two-fighter bonus. */
export const ROUNDS_FACTIONS: Partial<Record<PackId, [RoundsTier, RoundsTier]>> = {
  miaokou: [
    { need: 2, text: 'Your crew starts each fight shielded for 12% of max health', mods: { startShieldPct: 0.12 } },
    { need: 4, text: 'The Temple Guardian joins every fight in your front row', timed: (level) => ({ id: 'faction_miaokou', name: 'Temple Guardian', atMs: 0, effects: [{ kind: 'summon', helper: 'temple_guardian' }], level }) },
  ],
  molong: [
    { need: 2, text: 'Your crew attacks 18% faster', mods: { speedPct: 0.18 } },
    { need: 4, text: 'Every 4 s, scooters charge through the rivals, hitting everyone and stunning them briefly', timed: (level) => ({ id: 'faction_molong', name: 'Scooter Charge', atMs: 3000, everyMs: 4000, effects: [{ kind: 'damage', to: 'enemies', amount: [12, 26, 60] }, { kind: 'status', to: 'enemies', status: 'stun', ms: [500, 500, 500] }], level }) },
  ],
  yuejian: [
    { need: 2, text: 'Your crew heals 1.8% of max health per second', mods: { regenPct: 0.018 } },
    { need: 4, text: 'Every 5 s, moonlight heals your whole crew and puts the strongest rival to sleep for 2 s', timed: (level) => ({ id: 'faction_yuejian', name: 'Moonlight', atMs: 3000, everyMs: 5000, effects: [{ kind: 'heal', to: 'allies', amount: [22, 48, 110] }, { kind: 'status', to: 'enemy_strongest', status: 'stun', ms: [2000, 2000, 2000] }], level }) },
  ],
  jintangchi: [
    { need: 2, text: 'Your crew deals 20% more damage', mods: dmg(0.2) },
    { need: 4, text: 'Your crew deals 60% more damage, and knockouts pay 1 gold each, up to 4 a round', mods: dmg(0.4), koGold: 4 },
  ],
};

/* ---------- House rules: big, and some have a catch ---------- */

export interface BigRule {
  id: string;
  name: string;
  text: string;
  group: TeamModDef['group'];
}
const RULE_LIST: BigRule[] = [
  { id: 'main_character', name: 'Main Character', group: 'rule', text: 'Your star has +70% health and damage. Everyone else has 20% less' },
  { id: 'skeleton_crew', name: 'Skeleton Crew', group: 'rule', text: 'Only three fighters can take the field, but each has double health and damage' },
  { id: 'glass_jaw', name: 'Glass Jaw', group: 'rule', text: 'Your crew deals 60% more damage and has 25% less health' },
  { id: 'loan_shark', name: 'Loan Shark', group: 'economy', text: 'Take 20 gold now. You earn no interest for the rest of the run' },
  { id: 'hand_me_downs', name: 'Hand-Me-Downs', group: 'economy', text: 'Take four basic items now, one of each' },
  { id: 'growth_spurt', name: 'Growth Spurt', group: 'team', text: 'Everything that grows for the rest of the run grows twice as fast' },
  { id: 'window_shopping', name: 'Window Shopping', group: 'economy', text: 'The first three rerolls every round are free' },
  { id: 'night_school', name: 'Night School', group: 'economy', text: 'Your crew grows by one fighter now' },
  { id: 'understudies', name: 'Understudies', group: 'team', text: 'Fighters who cost 1 or 2 gold have +45% health and damage' },
  { id: 'family_business', name: 'Family Business', group: 'rule', text: 'The big faction effects need only three fighters' },
];
export const BIG_RULES: Record<string, BigRule> = Object.fromEntries(RULE_LIST.map((r) => [r.id, r]));

/* ---------- Builds ---------- */

export interface Build {
  id: string;
  name: string;
  text: string;
  star: string;
  items: [string, string, string];
  /** The full crew of six, star first. */
  fighters: string[];
  packs: PackId[];
}
const BUILD_LIST: Build[] = [
  { id: 'giant', name: 'The Giant', star: 'hai_shu', text: 'Keep Hai-shu alive and he never stops growing. At level 3 he shakes the whole street.', items: ['padded_jacket', 'herbal_tea', 'plastic_stool'], fighters: ['hai_shu', 'lao_zhang', 'a_jian', 'coco', 'yue_jie', 'a_di'], packs: ['yuejian'] },
  { id: 'flurry', name: 'The Flurry', star: 'a_gan', text: 'A-Gan gets stronger with every knockout. Feed him fights while scooters soften them up.', items: ['gold_chain', 'bolt_cutters', 'herbal_tea'], fighters: ['a_gan', 'a_hao', 'a_jie', 'xiao_zhen', 'hai_shu', 'lao_zhou'], packs: ['molong'] },
  { id: 'procession', name: 'The Procession', star: 'kun_bo', text: "Kun-bo's runners grow every fight, with the Temple Guardian leading them.", items: ['red_envelope', 'jade_bangle', 'padded_jacket'], fighters: ['kun_bo', 'a_biao', 'gui_yi', 'a_shun', 'a_tai', 'hai_shu'], packs: ['miaokou'] },
  { id: 'high_roller', name: 'The High Roller', star: 'jackpot', text: 'The Temple Guardian holds them off while Jackpot hits harder with every knockout, and pays you for each one.', items: ['red_envelope', 'lucky_cat', 'gold_chain'], fighters: ['jackpot', 'a_biao', 'gui_yi', 'a_shun', 'kun_bo', 'hai_shu'], packs: ['miaokou'] },
];
export const BUILDS: Record<string, Build> = Object.fromEntries(BUILD_LIST.map((x) => [x.id, x]));
export const buildsFor = (packs: PackId[]) => BUILD_LIST.filter((x) => x.packs.every((p) => packs.includes(p)));

/** Every recruit this run's shops can offer. */
export const rosterFor = (packs: PackId[]) => Object.keys(COSTS).filter((id) => CHARACTERS[id]!.pack === 'core' || packs.includes(CHARACTERS[id]!.pack));
