/**
 * Plain-English skill text with real numbers, generated from effect data so it never drifts
 * from what the engine does. Used by the battle inspector and, later, the shop.
 */
import { HELPERS } from './helpers';
import type { Effect, Level, SkillDef, TargetRule } from './types';

const TARGET: Record<TargetRule, string> = {
  self: 'self',
  enemy: 'the target',
  enemy_back: 'the weakest back-row enemy',
  enemy_strongest: 'the strongest enemy',
  enemy_healthiest: 'the healthiest enemy',
  enemies: 'every enemy',
  ally_weakest: 'the most hurt ally',
  allies: 'every ally',
  allies_front: 'the front row',
  allies_back: 'the back row',
  allies_other: 'every other ally',
};

const secs = (ms: number) => (ms === Infinity ? 'for the rest of the fight' : `for ${+(ms / 1000).toFixed(1)} s`);
const pct = (v: number) => `${Math.round(v * 100)}%`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function describeEffect(e: Effect, level: Level): string {
  const i = level - 1;
  switch (e.kind) {
    case 'damage': {
      const hits = (e.hits ?? 1) > 1 ? ` ${e.hits} times` : '';
      const hp = e.maxHpPct ? `${pct(e.maxHpPct)} of their max health` : '';
      const flat = e.amount[i]! > 0 ? `${e.amount[i]} damage` : '';
      return `Deals ${flat && hp ? `${flat} plus ${hp}` : flat || `${hp} as damage`}${hits} to ${TARGET[e.to]}`;
    }
    case 'heal':
      return e.to === 'self' ? `Heals ${e.amount[i]}` : `Heals ${TARGET[e.to]} for ${e.amount[i]}`;
    case 'shield':
      return e.to === 'self' ? `Gains a ${e.amount[i]} shield` : `Gives ${TARGET[e.to]} a ${e.amount[i]} shield`;
    case 'break_shield':
      return `Removes up to ${e.amount[i]} shield from ${TARGET[e.to]}`;
    case 'charge':
      return `Adds ${pct(e.amount[i]!)} skill charge to ${TARGET[e.to]}`;
    case 'summon':
      return `Summons a ${HELPERS[e.helper]?.name ?? 'helper'} into the front row`;
    case 'revive':
      return `Revives the first fallen ally at ${pct(e.amount[i]!)} health, once per fight`;
    case 'status': {
      const ms = e.ms[i]!;
      const v = e.value ? pct(e.value[i]!) : '';
      const self = e.to === 'self';
      const who = self ? '' : TARGET[e.to];
      const stack = e.stack ? ', stacking' : '';
      switch (e.status) {
        case 'stun':
          return `Stuns ${who} ${secs(ms)}`;
        case 'taunt':
          return self ? `Draws enemy attacks ${secs(ms)}` : `${cap(who)} draws enemy attacks ${secs(ms)}`;
        case 'guard':
          return self ? `Takes ${v} less damage ${secs(ms)}` : `${cap(who)} takes ${v} less damage ${secs(ms)}`;
        case 'exposed':
          return self ? `Takes ${v} more damage ${secs(ms)}` : `${cap(who)} takes ${v} more damage ${secs(ms)}`;
        case 'weak':
          return self ? `Deals ${v} less damage ${secs(ms)}` : `${cap(who)} deals ${v} less damage ${secs(ms)}`;
        case 'power':
          return self ? `Deals ${v} more damage ${secs(ms)}${stack}` : `${cap(who)} deals ${v} more damage ${secs(ms)}${stack}`;
        case 'haste':
          return self ? `Attacks ${v} faster ${secs(ms)}` : `${cap(who)} attacks ${v} faster ${secs(ms)}`;
      }
    }
  }
}

/** Every effect of a skill as one line each. */
export function describeSkill(skill: SkillDef, level: Level): string[] {
  return skill.effects.map((e) => describeEffect(e, level) + '.');
}

/** When the first cast lands and how often it repeats. */
export function skillTiming(skill: SkillDef): string {
  const first = ((1 - skill.start) * skill.charge) / 1000;
  const every = skill.charge / 1000;
  return skill.once ? `Ready after ${+first.toFixed(1)} s` : `First at ${+first.toFixed(1)} s, then every ${+every.toFixed(1)} s`;
}
