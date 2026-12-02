/**
 * Deterministic autobattle. A battle is a short-lived simulation separate from the saved run:
 * build it with createBattle, advance it with stepBattle, and read `units` to draw it.
 * There is no randomness: identical input always plays out identically.
 *
 * Rules (docs/design.md §5):
 * - Time advances in fixed 50 ms ticks. Sides alternate who acts first each tick; within a side,
 *   units act in stable order. Slot position within a row never matters.
 * - Normal attacks hit a taunting enemy, else the lowest-health front-row enemy, else the back row.
 *   Ties go to the lower stable order. Skills state their own exceptions (see TargetRule).
 * - Skills charge over time and fire automatically. Casting never resets the attack timer.
 * - Each side has two shared helper spaces (Temple Fair adds one). A summon waits, fully charged, until a space is free;
 *   waiting summoners are served in the order they became ready, then by stable order.
 * - Overtime from 20 s: damage ramps up, healing and new shields are halved. At 30 s the side with
 *   the larger share of its recruits' health wins; an exact tie is your loss.
 */
import { CHARACTERS } from '../content/characters';
import { HELPERS } from '../content/helpers';
import { ITEMS } from '../content/items';
import type { Effect, Level, Row, SideRules, SkillDef, StatMods, StatusKind, TargetRule, TeamModDef } from '../content/types';

/* ---------- Tuning ---------- */

export const TICK_MS = 50;
export const OVERTIME_AT = 20_000;
export const TIMEOUT_AT = 30_000;
/** Extra damage per second of overtime: ×1.75 at 25 s, ×2.5 at 30 s. */
const OVERTIME_RAMP = 0.15;
const OVERTIME_HEAL = 0.5;
export const HELPER_SPACES = 2;
/**
 * Health and damage by level. Raised from 1.2 / 1.4 after playtesting (Nov 18) so a level-up is
 * worth its copies: two level-2 recruits now beat every chapter 1 standard fight.
 */
const STAT_LEVEL = [1, 1.5, 2] as const;
const HELPER_LEVEL = [1, 1.5, 2] as const;
/** Cap on guard and on weak, so nothing becomes untouchable or harmless. */
const MAX_REDUCTION = 0.6;
/** Helpers sort after every recruit for tie-breaks. */
const HELPER_ORDER_BASE = 1000;

/* ---------- Types ---------- */

export type Side = 'you' | 'them';
export type Outcome = 'win' | 'lose';

export interface UnitSpec {
  charId: string;
  row: Row;
  level: Level;
  /** Stable order for tie-breaks and turn order: when the recruit joined. Not the slot. */
  order: number;
  item?: string;
  /* The rounds mode builds fighters up with these; the original mode leaves them unset. */
  /** Added to the item's and the team's. */
  mods?: StatMods;
  /** Replaces the character's own skill, e.g. once level 3 changes it. */
  skill?: SkillDef;
  /** Gained at once for every knockout this unit lands. */
  onKo?: StatMods;
  /** Everything carried, for the inspector. */
  items?: string[];
  /** Drawn this many times larger. */
  size?: number;
}

export interface BattleInput {
  you: UnitSpec[];
  them: UnitSpec[];
  /** Team modifiers per side. */
  mods?: Partial<Record<Side, TeamModDef[]>>;
}

export interface Status {
  kind: StatusKind;
  value: number;
  /** Battle time (ms) when it wears off. */
  until: number;
  source: number;
}

export interface Tally {
  dealt: number;
  taken: number;
  healed: number;
  shielded: number;
  kos: number;
}

export interface Unit {
  uid: number;
  side: Side;
  /** Character or helper id. */
  id: string;
  /** Art id to draw. */
  art: string;
  name: string;
  level: Level;
  row: Row;
  order: number;
  helper: boolean;
  /** For helpers: who summoned them. */
  summoner?: number;
  skill?: SkillDef;
  item?: string;
  items?: string[];
  size?: number;
  onKo?: StatMods;
  mods: StatMods;
  maxHp: number;
  hp: number;
  shield: number;
  atk: number;
  interval: number;
  /** ms until the next normal attack. */
  cd: number;
  /** Skill charge 0–1. */
  charge: number;
  chargeMs: number;
  /** When a waiting skill (summon, revive) became ready. */
  readyAt: number | null;
  statuses: Status[];
  alive: boolean;
  /** A once-per-fight skill has been used. */
  spent: boolean;
  lastStandUsed: boolean;
  /** Skills cast this fight. */
  casts: number;
  regenAcc: number;
  /** Speed gained from attacking (`rampSpeedPct`), and area attacks left after a skill (`blastAttacks`). */
  ramp: number;
  blasts: number;
  koAt?: number;
  tally: Tally;
}

export type BattleEvent =
  | { kind: 'attack'; uid: number; target: number }
  | { kind: 'skill'; uid: number }
  | { kind: 'damage'; uid: number; from: number | null; amount: number; absorbed: number; skill: boolean }
  | { kind: 'heal'; uid: number; from: number | null; amount: number }
  | { kind: 'shield'; uid: number; from: number | null; amount: number }
  | { kind: 'shield_break'; uid: number; from: number; amount: number }
  | { kind: 'status'; uid: number; status: StatusKind; from: number }
  | { kind: 'charge'; uid: number; amount: number }
  | { kind: 'ko'; uid: number }
  | { kind: 'last_stand'; uid: number }
  | { kind: 'spawn'; uid: number; by: number }
  /** A fighter grew from a knockout. */
  | { kind: 'grow'; uid: number }
  /** One of a side's timed rules went off. */
  | { kind: 'rule'; side: Side; id: string; name: string }
  | { kind: 'revive'; uid: number; by: number }
  | { kind: 'overtime' }
  | { kind: 'end'; outcome: Outcome; reason: 'wipe' | 'timeout' };

export interface Battle {
  /** Battle time in ms. */
  t: number;
  tick: number;
  units: Unit[];
  outcome: Outcome | null;
  reason: 'wipe' | 'timeout' | null;
  overtime: boolean;
  nextUid: number;
  helperSeq: Record<Side, number>;
  /** Side-wide rules from team modifiers. */
  rules: Record<Side, SideRules>;
  /** Events from the latest step (or from setup, before the first step). */
  events: BattleEvent[];
}

/* ---------- Setup ---------- */

const SIDES: readonly Side[] = ['you', 'them'];
const other = (s: Side): Side => (s === 'you' ? 'them' : 'you');
const byOrder = (a: Unit, b: Unit) => a.order - b.order;

function mergeMods(list: (StatMods | undefined)[]): StatMods {
  const out: StatMods = {};
  for (const m of list) {
    if (!m) continue;
    for (const [k, v] of Object.entries(m) as [keyof StatMods, number | boolean | undefined][]) {
      // An absent bonus written out as `undefined` must not turn sums into NaN.
      if (v === undefined) continue;
      if (typeof v === 'boolean') (out as Record<string, unknown>)[k] = v || !!out[k];
      else (out as Record<string, number>)[k] = ((out[k] as number | undefined) ?? 0) + v;
    }
  }
  return out;
}

function mergeRules(list: TeamModDef[]): SideRules {
  const out: SideRules = {};
  for (const m of list) {
    const r = m.rules;
    if (!r) continue;
    if (r.helperSpaces) out.helperSpaces = (out.helperSpaces ?? 0) + r.helperSpaces;
    if (r.onAllyDown) out.onAllyDown = [...(out.onAllyDown ?? []), ...r.onAllyDown];
    if (r.lateDamage) out.lateDamage = [...(out.lateDamage ?? []), ...r.lateDamage];
    if (r.overtimeFullSupport) out.overtimeFullSupport = true;
    if (r.timed) out.timed = [...(out.timed ?? []), ...r.timed];
  }
  return out;
}

function addRecruit(b: Battle, side: Side, spec: UnitSpec, index: number, team: TeamModDef[]): Unit {
  const def = CHARACTERS[spec.charId];
  if (!def) throw new Error(`Unknown character ${spec.charId}`);
  const item = spec.item ? ITEMS[spec.item] : undefined;
  if (spec.item && !item) throw new Error(`Unknown item ${spec.item}`);
  const mods = mergeMods([item?.mods, spec.mods, ...team.filter((m) => !m.row || m.row === spec.row).map((m) => m.mods)]);
  const skill = spec.skill ?? def.skill;
  const lv = STAT_LEVEL[spec.level - 1]!;
  const maxHp = Math.round(def.stats.hp * lv * (1 + (mods.hpPct ?? 0)));
  const u: Unit = {
    uid: b.nextUid++,
    side,
    id: def.id,
    art: def.id,
    name: def.name,
    level: spec.level,
    row: spec.row,
    order: spec.order,
    helper: false,
    skill,
    item: spec.item,
    ...(spec.items && { items: spec.items }),
    ...(spec.size && { size: spec.size }),
    ...(spec.onKo && { onKo: spec.onKo }),
    mods,
    maxHp,
    hp: maxHp,
    shield: Math.min(maxHp, Math.round(maxHp * (mods.startShieldPct ?? 0))),
    atk: def.stats.atk * lv,
    interval: def.stats.interval,
    // Stagger first swings so a squad doesn't attack in lockstep.
    cd: Math.round(def.stats.interval * (0.5 + 0.12 * (index % 5))),
    charge: Math.min(1, skill.start + (mods.startCharge ?? 0)),
    chargeMs: skill.charge / (1 + (mods.chargePct ?? 0)),
    readyAt: null,
    statuses: [],
    alive: true,
    spent: false,
    lastStandUsed: false,
    casts: 0,
    regenAcc: 0,
    ramp: 0,
    blasts: 0,
    tally: { dealt: 0, taken: 0, healed: 0, shielded: 0, kos: 0 },
  };
  b.units.push(u);
  return u;
}

export function createBattle(input: BattleInput): Battle {
  const b: Battle = {
    t: 0,
    tick: 0,
    units: [],
    outcome: null,
    reason: null,
    overtime: false,
    nextUid: 1,
    helperSeq: { you: 0, them: 0 },
    rules: { you: mergeRules(input.mods?.you ?? []), them: mergeRules(input.mods?.them ?? []) },
    events: [],
  };
  for (const side of SIDES) {
    const specs = [...input[side]].sort((p, q) => p.order - q.order);
    specs.forEach((s, i) => addRecruit(b, side, s, i, input.mods?.[side] ?? []));
  }
  for (const side of SIDES)
    for (const u of living(b, side)) {
      const start = CHARACTERS[u.id]?.onStart;
      if (start) for (const e of start.effects) applyEffect(b, u, e);
    }
  for (const side of SIDES) runTimed(b, side, 0);
  return b;
}

/* ---------- Queries ---------- */

export function living(b: Battle, side: Side): Unit[] {
  return b.units.filter((u) => u.side === side && u.alive).sort(byOrder);
}

export function statusSum(u: Unit, kind: StatusKind): number {
  let v = 0;
  for (const s of u.statuses) if (s.kind === kind) v += s.value;
  return v;
}

export const has = (u: Unit, kind: StatusKind) => u.statuses.some((s) => s.kind === kind);

function minBy(list: Unit[], key: (u: Unit) => number): Unit | null {
  let best: Unit | null = null;
  for (const u of list) {
    if (!best) best = u;
    else {
      const d = key(u) - key(best);
      if (d < 0 || (d === 0 && u.order < best.order)) best = u;
    }
  }
  return best;
}

/** The unit `u`'s normal attack hits: usually the normal target; anyone at all with an item that ignores taunt. */
export function attackTarget(b: Battle, u: Unit): Unit | null {
  if (u.mods.ignoreTaunt) return minBy(living(b, other(u.side)), (f) => f.hp);
  return normalTarget(b, u.side);
}

/** The unit a normal attack from `side` would hit. */
export function normalTarget(b: Battle, side: Side): Unit | null {
  const foes = living(b, other(side));
  const taunting = foes.filter((f) => has(f, 'taunt'));
  if (taunting.length) return minBy(taunting, (f) => f.hp);
  const front = foes.filter((f) => f.row === 'front');
  return minBy(front.length ? front : foes, (f) => f.hp);
}

function resolve(b: Battle, u: Unit, rule: TargetRule): Unit[] {
  const one = (x: Unit | null) => (x ? [x] : []);
  switch (rule) {
    case 'self':
      return u.alive ? [u] : [];
    case 'enemy':
      return one(normalTarget(b, u.side));
    case 'enemy_back': {
      const back = living(b, other(u.side)).filter((f) => f.row === 'back');
      return one(back.length ? minBy(back, (f) => f.hp) : normalTarget(b, u.side));
    }
    case 'enemy_strongest':
      return one(minBy(living(b, other(u.side)), (f) => -f.atk));
    case 'enemy_healthiest':
      return one(minBy(living(b, other(u.side)), (f) => -f.hp));
    case 'enemies':
      return living(b, other(u.side));
    case 'ally_weakest':
      return one(minBy(living(b, u.side), (a) => a.hp / a.maxHp));
    case 'allies':
      return living(b, u.side);
    case 'allies_front':
      return living(b, u.side).filter((a) => a.row === 'front');
    case 'allies_back':
      return living(b, u.side).filter((a) => a.row === 'back');
    case 'allies_other':
      return living(b, u.side).filter((a) => a !== u);
  }
}

export const damageMult = (t: number) => (t <= OVERTIME_AT ? 1 : 1 + (OVERTIME_RAMP * (t - OVERTIME_AT)) / 1000);
export const supportMult = (t: number) => (t > OVERTIME_AT ? OVERTIME_HEAL : 1);
/** Healing and shield strength for one side: halved in overtime unless its rules say otherwise. */
const support = (b: Battle, side: Side) => (b.rules[side].overtimeFullSupport ? 1 : supportMult(b.t));
export const helperSpaces = (b: Battle, side: Side) => HELPER_SPACES + (b.rules[side].helperSpaces ?? 0);

/* ---------- Effects ---------- */

/** Helpers taking up a shared space: big ones (a faction's guardian) don't. */
const spacesUsed = (b: Battle, side: Side) => living(b, side).filter((x) => x.helper && !HELPERS[x.id]?.big).length;

/** `plain` damage (thorns) carries none of the dealer's bonuses and triggers nothing further. */
function dealDamage(b: Battle, from: Unit | null, to: Unit, base: number, skill: boolean, plain = false) {
  if (!to.alive) return;
  let amt = base;
  if (from && !plain) {
    amt *= 1 + (skill ? (from.mods.skillPct ?? 0) : (from.mods.atkPct ?? 0));
    amt *= 1 + statusSum(from, 'power');
    amt *= 1 - Math.min(MAX_REDUCTION, statusSum(from, 'weak'));
    if (to.helper) amt *= 1 + (from.mods.vsHelperPct ?? 0);
    for (const late of b.rules[from.side].lateDamage ?? []) if (b.t > late.afterMs) amt *= 1 + late.pct;
  }
  amt *= 1 + statusSum(to, 'exposed');
  amt *= 1 - Math.min(MAX_REDUCTION, statusSum(to, 'guard'));
  if (skill) amt *= 1 - (to.mods.skillGuardPct ?? 0);
  amt *= damageMult(b.t);
  amt = Math.max(1, Math.round(amt));

  if (from && !skill && !plain && from.mods.stripShield && to.shield > 0) {
    // Bolt Cutters: the hit removes the whole shield first, then lands in full.
    const stripped = to.shield;
    to.shield = 0;
    from.tally.dealt += stripped;
    to.tally.taken += stripped;
    b.events.push({ kind: 'shield_break', uid: to.uid, from: from.uid, amount: stripped });
  }
  let rest = amt;
  let absorbed = 0;
  if (to.shield > 0) {
    absorbed = Math.min(to.shield, rest);
    to.shield -= absorbed;
    rest -= absorbed;
  }
  to.hp -= rest;
  if (from) from.tally.dealt += rest + absorbed;
  to.tally.taken += rest + absorbed;
  b.events.push({ kind: 'damage', uid: to.uid, from: from?.uid ?? null, amount: rest, absorbed, skill });
  if (to.hp <= 0) {
    if (to.mods.lastStand !== undefined && !to.lastStandUsed) {
      to.hp = Math.max(1, Math.round(to.maxHp * to.mods.lastStand));
      to.lastStandUsed = true;
      b.events.push({ kind: 'last_stand', uid: to.uid });
    } else {
      knockOut(b, to);
      if (from && from !== to) {
        from.tally.kos++;
        if (from.onKo && from.alive) grow(b, from, from.onKo);
      }
    }
  }
  if (!from || plain) return;
  if (from.mods.lifestealPct && from.alive) heal(b, null, from, (rest + absorbed) * from.mods.lifestealPct);
  if (!skill && to.mods.thornsPct && to.alive && from.alive) dealDamage(b, to, from, amt * to.mods.thornsPct, false, true);
}

/** Adds bonuses mid-fight; extra max health comes with the health itself. */
function grow(b: Battle, u: Unit, by: StatMods) {
  const before = 1 + (u.mods.hpPct ?? 0);
  u.mods = mergeMods([u.mods, by]);
  const maxHp = Math.round((u.maxHp * (1 + (u.mods.hpPct ?? 0))) / before);
  u.hp += maxHp - u.maxHp;
  u.maxHp = maxHp;
  b.events.push({ kind: 'grow', uid: u.uid });
}

function knockOut(b: Battle, u: Unit) {
  u.alive = false;
  u.hp = 0;
  u.shield = 0;
  u.statuses = [];
  u.koAt = b.t;
  b.events.push({ kind: 'ko', uid: u.uid });
  if (u.helper)
    for (const ally of living(b, u.side)) {
      const trigger = CHARACTERS[ally.id]?.onHelperDown;
      if (trigger) for (const e of trigger.effects) applyEffect(b, ally, e);
    }
  else {
    const trigger = b.rules[u.side].onAllyDown;
    if (trigger) for (const ally of living(b, u.side)) if (!ally.helper) for (const e of trigger) applyEffect(b, ally, e);
  }
}

function heal(b: Battle, from: Unit | null, to: Unit, amount: number) {
  if (!to.alive) return;
  const amt = Math.min(to.maxHp - to.hp, Math.round(amount * (1 + (from?.mods.healPct ?? 0)) * support(b, from?.side ?? to.side)));
  if (amt <= 0) return;
  to.hp += amt;
  if (from) from.tally.healed += amt;
  b.events.push({ kind: 'heal', uid: to.uid, from: from?.uid ?? null, amount: amt });
}

function giveShield(b: Battle, from: Unit, to: Unit, amount: number) {
  if (!to.alive) return;
  const amt = Math.min(to.maxHp - to.shield, Math.round(amount * (1 + (from.mods.healPct ?? 0)) * support(b, from.side)));
  if (amt <= 0) return;
  to.shield += amt;
  from.tally.shielded += amt;
  b.events.push({ kind: 'shield', uid: to.uid, from: from.uid, amount: amt });
}

function addStatus(b: Battle, from: Unit, to: Unit, kind: StatusKind, ms: number, value: number, stack: boolean) {
  if (!to.alive) return;
  // A stun can't be extended while it lasts, so control can't chain-lock one unit.
  if (kind === 'stun' && has(to, 'stun')) return;
  if (!stack) to.statuses = to.statuses.filter((s) => !(s.kind === kind && s.source === from.uid));
  to.statuses.push({ kind, value, until: b.t + ms, source: from.uid });
  b.events.push({ kind: 'status', uid: to.uid, status: kind, from: from.uid });
}

function spawnHelper(b: Battle, by: Unit, helperId: string) {
  const def = HELPERS[helperId];
  if (!def) throw new Error(`Unknown helper ${helperId}`);
  if (!def.big && spacesUsed(b, by.side) >= helperSpaces(b, by.side)) return;
  const mult = HELPER_LEVEL[by.level - 1]!;
  const maxHp = Math.round(def.stats.hp * mult * (1 + (by.mods.helperHpPct ?? 0)));
  const u: Unit = {
    uid: b.nextUid++,
    side: by.side,
    id: def.id,
    art: def.art,
    name: def.name,
    level: by.level,
    row: 'front',
    order: HELPER_ORDER_BASE + b.helperSeq[by.side]++,
    helper: true,
    summoner: by.uid,
    ...(def.big && { size: def.big }),
    mods: {},
    maxHp,
    hp: maxHp,
    shield: 0,
    atk: def.stats.atk * mult * (1 + (by.mods.helperAtkPct ?? 0)),
    interval: def.stats.interval,
    cd: Math.round(def.stats.interval * 0.5),
    charge: 0,
    chargeMs: Infinity,
    readyAt: null,
    statuses: [],
    alive: true,
    spent: false,
    lastStandUsed: false,
    casts: 0,
    regenAcc: 0,
    ramp: 0,
    blasts: 0,
    tally: { dealt: 0, taken: 0, healed: 0, shielded: 0, kos: 0 },
  };
  b.units.push(u);
  b.events.push({ kind: 'spawn', uid: u.uid, by: by.uid });
}

function firstDown(b: Battle, side: Side): Unit | null {
  const down = b.units.filter((x) => x.side === side && !x.alive && !x.helper);
  return minBy(down, (x) => x.koAt ?? 0);
}

function applyEffect(b: Battle, u: Unit, e: Effect) {
  const lv = u.level - 1;
  switch (e.kind) {
    case 'damage':
      for (let i = 0; i < (e.hits ?? 1); i++) {
        const targets = resolve(b, u, e.to);
        if (!targets.length) break;
        for (const t of targets) dealDamage(b, u, t, e.amount[lv]! + u.maxHp * (e.maxHpPct ?? 0), true);
      }
      break;
    case 'heal':
      for (const t of resolve(b, u, e.to)) heal(b, u, t, e.amount[lv]!);
      break;
    case 'shield':
      for (const t of resolve(b, u, e.to)) giveShield(b, u, t, e.amount[lv]!);
      break;
    case 'break_shield':
      for (const t of resolve(b, u, e.to)) {
        const amt = Math.min(t.shield, e.amount[lv]!);
        if (amt <= 0) continue;
        t.shield -= amt;
        b.events.push({ kind: 'shield_break', uid: t.uid, from: u.uid, amount: amt });
      }
      break;
    case 'status':
      for (const t of resolve(b, u, e.to)) addStatus(b, u, t, e.status, e.ms[lv]!, e.value?.[lv] ?? 0, !!e.stack);
      break;
    case 'charge':
      for (const t of resolve(b, u, e.to)) {
        if (!t.skill || t.spent || t.charge >= 1) continue;
        t.charge = Math.min(1, t.charge + e.amount[lv]!);
        b.events.push({ kind: 'charge', uid: t.uid, amount: e.amount[lv]! });
      }
      break;
    case 'summon':
      spawnHelper(b, u, e.helper);
      break;
    case 'revive': {
      const down = firstDown(b, u.side);
      if (!down) break;
      down.alive = true;
      down.hp = Math.max(1, Math.round(down.maxHp * e.amount[lv]!));
      down.shield = 0;
      down.statuses = [];
      down.charge = 0;
      down.readyAt = null;
      down.cd = down.interval;
      b.events.push({ kind: 'revive', uid: down.uid, by: u.uid });
      break;
    }
  }
}

/* ---------- Skills ---------- */

/** Summons and revives wait, fully charged, until they have something to do. */
export function waits(skill: SkillDef): boolean {
  return skill.effects.some((e) => e.kind === 'summon' || e.kind === 'revive');
}

function canCast(b: Battle, u: Unit): boolean {
  const skill = u.skill!;
  for (const e of skill.effects) {
    if (e.kind === 'summon' && spacesUsed(b, u.side) >= helperSpaces(b, u.side)) return false;
    if (e.kind === 'revive' && !firstDown(b, u.side)) return false;
  }
  return true;
}

function cast(b: Battle, u: Unit) {
  const skill = u.skill!;
  u.charge = 0;
  u.readyAt = null;
  if (skill.once) u.spent = true;
  // A doubled first cast repeats in full; a second summon or revive only lands if there's room or someone down.
  const times = u.mods.doubleSkill || (u.casts === 0 && u.mods.doubleFirstSkill) ? 2 : 1;
  u.casts++;
  if (u.mods.blastAttacks) u.blasts = u.mods.blastAttacks;
  for (let i = 0; i < times && u.alive; i++) {
    b.events.push({ kind: 'skill', uid: u.uid });
    for (const e of skill.effects) {
      applyEffect(b, u, e);
      if (!u.alive) break;
    }
  }
}

/** Serves waiting skills on one side: earliest ready first, then stable order. */
function serveWaiting(b: Battle, side: Side) {
  const waiting = living(b, side)
    .filter((u) => u.skill && !u.spent && u.charge >= 1 && waits(u.skill) && !has(u, 'stun'))
    .sort((p, q) => (p.readyAt ?? 0) - (q.readyAt ?? 0) || p.order - q.order);
  for (const u of waiting) if (canCast(b, u)) cast(b, u);
}

/* ---------- Loop ---------- */

/** A stand-in for the side itself, so its timed rules can aim and summon like a unit. Never on the board. */
const crewOf = (side: Side, level: Level): Unit => ({
  uid: -1, side, id: 'crew', art: '', name: '', level, row: 'back', order: -1, helper: false, mods: {}, maxHp: 1, hp: 1, shield: 0, atk: 0, interval: 1, cd: 0, charge: 0, chargeMs: Infinity,
  readyAt: null, statuses: [], alive: true, spent: false, lastStandUsed: false, casts: 0, regenAcc: 0, ramp: 0, blasts: 0, tally: { dealt: 0, taken: 0, healed: 0, shielded: 0, kos: 0 },
});

/** Sets off a side's timed rules that fall due at `t`. */
function runTimed(b: Battle, side: Side, t: number) {
  for (const r of b.rules[side].timed ?? []) {
    const due = t === r.atMs || (!!r.everyMs && t > r.atMs && (t - r.atMs) % r.everyMs === 0);
    if (!due || b.outcome) continue;
    b.events.push({ kind: 'rule', side, id: r.id, name: r.name });
    const crew = crewOf(side, r.level);
    for (const e of r.effects) applyEffect(b, crew, e);
  }
}

/** One normal attack: the hit itself, then whatever the attacker's bonuses add. */
function attack(b: Battle, u: Unit, t: Unit) {
  b.events.push({ kind: 'attack', uid: u.uid, target: t.uid });
  const m = u.mods;
  const base = u.atk + (m.hpAtkPct ? u.maxHp * m.hpAtkPct : 0);
  const others = u.blasts > 0 ? living(b, t.side).filter((x) => x !== t) : m.cleavePct ? living(b, t.side).filter((x) => x !== t && x.row === t.row) : [];
  const share = u.blasts > 0 ? 1 : (m.cleavePct ?? 0);
  if (u.blasts > 0) u.blasts--;
  dealDamage(b, u, t, base, false);
  for (const x of others) if (u.alive) dealDamage(b, u, x, base * share, false);
  if (m.rampSpeedPct) u.ramp = Math.min(1, u.ramp + m.rampSpeedPct);
  if (m.chargeOnAttack && u.skill && !u.spent) u.charge = Math.min(1, u.charge + m.chargeOnAttack);
}

function healthShare(b: Battle, side: Side): number {
  let hp = 0;
  let max = 0;
  for (const u of b.units)
    if (u.side === side && !u.helper) {
      hp += Math.max(0, u.hp);
      max += u.maxHp;
    }
  return max ? hp / max : 0;
}

function finish(b: Battle, outcome: Outcome, reason: 'wipe' | 'timeout') {
  b.outcome = outcome;
  b.reason = reason;
  b.events.push({ kind: 'end', outcome, reason });
}

/** Ends the fight if a side is wiped. Losing both sides at once is your loss. */
function checkWipe(b: Battle): boolean {
  if (b.outcome) return true;
  if (!living(b, 'you').length) finish(b, 'lose', 'wipe');
  else if (!living(b, 'them').length) finish(b, 'win', 'wipe');
  return !!b.outcome;
}

/** Advances the battle one tick. Returns what happened, for the animation layer. */
export function stepBattle(b: Battle): BattleEvent[] {
  b.events = [];
  if (b.outcome) return b.events;
  b.t += TICK_MS;
  const order: Side[] = b.tick++ % 2 === 0 ? ['you', 'them'] : ['them', 'you'];

  for (const u of b.units) if (u.alive) u.statuses = u.statuses.filter((s) => s.until > b.t);
  if (!b.overtime && b.t > OVERTIME_AT) {
    b.overtime = true;
    b.events.push({ kind: 'overtime' });
  }

  for (const u of b.units) {
    const regen = u.mods.regenPct ?? 0;
    if (!u.alive || regen <= 0) continue;
    u.regenAcc += u.maxHp * regen * (TICK_MS / 1000) * support(b, u.side);
    const whole = Math.floor(u.regenAcc);
    if (whole > 0) {
      u.regenAcc -= whole;
      heal(b, null, u, whole);
    }
  }

  for (const side of order) runTimed(b, side, b.t);
  for (const side of order) serveWaiting(b, side);
  if (checkWipe(b)) return b.events;

  for (const side of order) {
    for (const u of living(b, side)) {
      if (!u.alive || has(u, 'stun')) continue;
      if (u.skill && !u.spent) {
        if (u.charge < 1) u.charge = Math.min(1, u.charge + TICK_MS / u.chargeMs);
        if (u.charge >= 1) {
          if (u.readyAt === null) u.readyAt = b.t;
          if (!waits(u.skill)) cast(b, u);
          if (checkWipe(b)) return b.events;
        }
      }
      if (!u.alive) continue;
      u.cd -= TICK_MS * (1 + (u.mods.speedPct ?? 0) + u.ramp + statusSum(u, 'haste'));
      if (u.cd <= 0) {
        u.cd += u.interval;
        const t = attackTarget(b, u);
        if (t) {
          attack(b, u, t);
          if (checkWipe(b)) return b.events;
        }
      }
    }
  }

  if (b.t >= TIMEOUT_AT) finish(b, healthShare(b, 'you') > healthShare(b, 'them') ? 'win' : 'lose', 'timeout');
  return b.events;
}

export interface TimedEvent {
  t: number;
  e: BattleEvent;
}

/** Plays a whole battle. Used by tests, the sim and quick previews. */
export function runBattle(input: BattleInput): { outcome: Outcome; t: number; battle: Battle; log: TimedEvent[] } {
  const b = createBattle(input);
  const log: TimedEvent[] = b.events.map((e) => ({ t: 0, e }));
  while (!b.outcome) for (const e of stepBattle(b)) log.push({ t: b.t, e });
  return { outcome: b.outcome, t: b.t, battle: b, log };
}
