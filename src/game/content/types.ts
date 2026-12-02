/**
 * Content shapes. Characters, helpers, items and encounters are plain data keyed by id;
 * art is looked up by the same id. Skills are lists of effects the battle engine runs in order.
 */

export type PackId = 'core' | 'miaokou' | 'molong' | 'yuejian' | 'jintangchi' | 'tongtian' | 'xiaoxiao' | 'rivals';
export type Row = 'front' | 'back';
export type Level = 1 | 2 | 3;
/** One value per level: [level 1, level 2, level 3]. */
export type PerLevel = readonly [number, number, number];

export interface Stats {
  hp: number;
  /** Damage per normal attack. */
  atk: number;
  /** Milliseconds between normal attacks. */
  interval: number;
}

/**
 * Who an effect lands on. Enemy rules other than `enemy` are explicit exceptions to normal
 * targeting and ignore taunt. Ties always go to the lower stable order.
 */
export type TargetRule =
  | 'self'
  /** The normal-attack target: a taunting enemy, else the lowest-health front-row enemy, else the back row. */
  | 'enemy'
  /** Lowest-health back-row enemy; falls back to `enemy` when the back row is empty. */
  | 'enemy_back'
  /** Enemy with the highest attack. */
  | 'enemy_strongest'
  /** Enemy with the most current health. */
  | 'enemy_healthiest'
  | 'enemies'
  /** Ally with the lowest share of their health. */
  | 'ally_weakest'
  | 'allies'
  | 'allies_front'
  | 'allies_back'
  /** Every ally except the caster. */
  | 'allies_other';

export type StatusKind =
  /** Can't attack or charge. */
  | 'stun'
  /** Enemy normal attacks must target this unit. */
  | 'taunt'
  /** Takes less damage (value = fraction). */
  | 'guard'
  /** Takes more damage. */
  | 'exposed'
  /** Deals less damage. */
  | 'weak'
  /** Deals more damage. */
  | 'power'
  /** Attacks faster. */
  | 'haste';

export type Effect =
  /** `maxHpPct` adds that share of the caster's max health to each hit. */
  | { kind: 'damage'; to: TargetRule; amount: PerLevel; hits?: number; maxHpPct?: number }
  | { kind: 'heal'; to: TargetRule; amount: PerLevel }
  | { kind: 'shield'; to: TargetRule; amount: PerLevel }
  /** Removes up to `amount` shield from each target. */
  | { kind: 'break_shield'; to: TargetRule; amount: PerLevel }
  /**
   * `ms` is the duration (Infinity lasts the fight). `value` is the fraction for guard, exposed,
   * weak, power and haste. Re-applying from the same caster refreshes unless `stack` is set.
   */
  | { kind: 'status'; to: TargetRule; status: StatusKind; ms: PerLevel; value?: PerLevel; stack?: boolean }
  /** Adds a fraction of a full skill charge. */
  | { kind: 'charge'; to: TargetRule; amount: PerLevel }
  /** Takes a shared helper space. The skill waits, fully charged, while none is free. */
  | { kind: 'summon'; helper: string }
  /** Brings back the earliest knocked-out recruit at a fraction of max health. Waits until someone is down. */
  | { kind: 'revive'; amount: PerLevel };

export interface SkillDef {
  name: string;
  /** Short level-independent summary. The UI fills in numbers from the effects. */
  text: string;
  /** Milliseconds for a full charge. */
  charge: number;
  /** Charge at the start of a fight, 0–1. The first cast lands at (1 − start) × charge. */
  start: number;
  effects: Effect[];
  /** Fires at most once per fight. */
  once?: boolean;
}

export interface CharacterDef {
  id: string;
  name: string;
  nameZh: string;
  pack: PackId;
  /** Display role, e.g. Tank. */
  role: string;
  /** Suggested row. Players may deploy anyone anywhere. */
  row: Row;
  stats: Stats;
  skill: SkillDef;
  /** Effects at the start of every fight. */
  onStart?: { text: string; effects: Effect[] };
  /** Effects whenever an allied helper is knocked out. */
  onHelperDown?: { text: string; effects: Effect[] };
  /** Rival-only units never appear in shops. */
  enemyOnly?: boolean;
}

/** Temporary summoned frontline body. Scales with the summoner's level and summon bonuses. */
export interface HelperDef {
  id: string;
  name: string;
  stats: Stats;
  /** Sprite id (art/source/sprites). Helpers have no portrait. */
  art: string;
  /** Joins without taking a shared helper space, and is drawn this many times larger. */
  big?: number;
}

/** Bonuses from equipment or team modifiers. Fractions, e.g. 0.25 = +25%. */
export interface StatMods {
  hpPct?: number;
  /** Normal-attack damage. */
  atkPct?: number;
  /** Skill damage. */
  skillPct?: number;
  /** Attack speed. */
  speedPct?: number;
  /** Skill charge speed. */
  chargePct?: number;
  /** Extra starting charge, 0–1. */
  startCharge?: number;
  /** Shield at fight start, as a fraction of max health. */
  startShieldPct?: number;
  /** Heals this fraction of max health every second. */
  regenPct?: number;
  /** Healing and shields this unit gives. */
  healPct?: number;
  /** Normal attacks remove the target's whole shield, then land in full. */
  stripShield?: boolean;
  /** Helpers this unit summons. */
  helperHpPct?: number;
  helperAtkPct?: number;
  /** The first knockout each fight leaves this unit on this share of max health instead (at least 1 health). */
  lastStand?: number;
  /** Less damage taken from skills (any enemy skill or trigger). */
  skillGuardPct?: number;
  /** Extra damage dealt to helpers. */
  vsHelperPct?: number;
  /** The first skill cast each fight fires twice. */
  doubleFirstSkill?: boolean;
  /** Normal attacks ignore taunt and rows: they hit the lowest-health enemy anywhere. */
  ignoreTaunt?: boolean;
  /* Used by the rounds mode (src/game/rounds/), where one fighter can be built into a monster. */
  /** Heals for this share of all damage dealt. */
  lifestealPct?: number;
  /** Returns this share of each normal attack's damage to the attacker. */
  thornsPct?: number;
  /** Normal attacks also hit everyone else in the target's row for this share. */
  cleavePct?: number;
  /** Skill charge gained from each normal attack. */
  chargeOnAttack?: number;
  /** Normal attacks add this share of the attacker's own max health. */
  hpAtkPct?: number;
  /** Each normal attack makes later ones this much faster for the fight, up to +100%. */
  rampSpeedPct?: number;
  /** After each skill, this many normal attacks hit every enemy. */
  blastAttacks?: number;
  /** Every skill fires twice. */
  doubleSkill?: boolean;
}

export type ItemCategory = 'survival' | 'attacks' | 'shield_breaking' | 'skill_timing' | 'healing' | 'summons';

export interface ItemDef {
  id: string;
  name: string;
  text: string;
  category: ItemCategory;
  /** Elite-tier items, priced and placed separately. */
  special?: boolean;
  mods: StatMods;
}

/** Rules that change how one whole side fights, rather than one recruit's numbers. */
export interface SideRules {
  /** Extra shared helper spaces. */
  helperSpaces?: number;
  /** Each living recruit runs these whenever an allied recruit is knocked out. */
  onAllyDown?: Effect[];
  /** Extra damage this side deals after `afterMs` of battle time. */
  lateDamage?: { afterMs: number; pct: number }[];
  /** This side's healing and shields aren't halved in overtime. */
  overtimeFullSupport?: boolean;
  /** Effects the side itself causes on a clock, e.g. scooters charging through every few seconds. */
  timed?: TimedRule[];
}

export interface TimedRule {
  id: string;
  /** Shown as it happens. */
  name: string;
  /** First time, in ms of battle time (0 is the start), then every `everyMs` when set. */
  atMs: number;
  everyMs?: number;
  effects: Effect[];
  /** Level used for the effects and any helper they summon. */
  level: Level;
}

export type TeamModGroup = 'front' | 'back' | 'team' | 'rule' | 'economy';

/**
 * A run-long automatic rule (docs/design.md §7). `mods` apply to recruits in `row`, or to every
 * recruit when unset; `rules` apply to the whole side; `gold` is read by the run, not the battle.
 */
export interface TeamModDef {
  id: string;
  name: string;
  text: string;
  group: TeamModGroup;
  row?: Row;
  mods?: StatMods;
  rules?: SideRules;
  gold?: { perNode?: number; freeRerolls?: number };
  /** Only offered when the squad has someone this modifier helps. */
  requires?: 'summoner';
}
