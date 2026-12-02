import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../content/characters';
import { ENCOUNTERS, encounterInput } from '../content/encounters';
import manifest from '../../generated/art-manifest.json';
import { HELPERS } from '../content/helpers';
import type { Level, Row } from '../content/types';
import { ITEMS, itemPrice, itemResale } from '../content/items';
import { TEAM_MODS } from '../content/modifiers';
import {
  attackTarget,
  createBattle,
  damageMult,
  HELPER_SPACES,
  living,
  normalTarget,
  OVERTIME_AT,
  runBattle,
  stepBattle,
  supportMult,
  TIMEOUT_AT,
  type BattleInput,
  type UnitSpec,
} from './engine';

const s = (charId: string, row: Row, order: number, level: Level = 1, item?: string): UnitSpec => ({ charId, row, order, level, item });

const squadVsWall: BattleInput = {
  you: [s('hai_shu', 'front', 0), s('a_di', 'front', 1), s('kun_bo', 'back', 2), s('gui_yi', 'back', 3), s('a_biao', 'front', 4)],
  them: [s('a_jian', 'front', 0), s('lao_zhou', 'front', 1), s('street_punk', 'back', 2)],
};

describe('determinism', () => {
  it('replays identically', () => {
    const a = runBattle(squadVsWall);
    const b = runBattle(squadVsWall);
    expect(JSON.stringify(a.log)).toBe(JSON.stringify(b.log));
    expect(a.outcome).toBe(b.outcome);
    expect(a.t).toBe(b.t);
  });

  it('ignores the order units are listed in; only stable order matters', () => {
    const shuffled: BattleInput = { you: [...squadVsWall.you].reverse(), them: [...squadVsWall.them].reverse() };
    expect(JSON.stringify(runBattle(shuffled).log)).toBe(JSON.stringify(runBattle(squadVsWall).log));
  });
});

describe('targeting', () => {
  const input: BattleInput = {
    you: [s('a_cai', 'back', 0)],
    them: [s('lao_zhou', 'front', 0), s('a_jian', 'front', 1), s('coco', 'back', 2)],
  };

  it('hits the lowest-health front-row enemy', () => {
    const b = createBattle(input);
    const [zhou, jian] = living(b, 'them');
    zhou!.hp = 100;
    jian!.hp = 90;
    expect(normalTarget(b, 'you')?.id).toBe('a_jian');
  });

  it('breaks ties by stable order, not slot', () => {
    const b = createBattle(input);
    for (const u of living(b, 'them')) u.hp = 50;
    expect(normalTarget(b, 'you')?.id).toBe('lao_zhou');
  });

  it('reaches the back row only once the front row is gone', () => {
    const b = createBattle(input);
    const [zhou, jian, coco] = living(b, 'them');
    coco!.hp = 1;
    expect(normalTarget(b, 'you')?.row).toBe('front');
    zhou!.alive = false;
    jian!.alive = false;
    expect(normalTarget(b, 'you')?.id).toBe('coco');
  });

  it('must hit a taunting enemy', () => {
    const b = createBattle(input);
    const [zhou, jian] = living(b, 'them');
    jian!.hp = 10;
    zhou!.statuses.push({ kind: 'taunt', value: 0, until: 10_000, source: zhou!.uid });
    expect(normalTarget(b, 'you')?.id).toBe('lao_zhou');
  });
});

describe('summons', () => {
  const twoSummoners: BattleInput = {
    you: [s('kun_bo', 'back', 0), s('a_tai', 'back', 1)],
    them: [s('da_kuai', 'front', 0)],
  };

  it('never has more than two helpers alive per side', () => {
    const b = createBattle({ ...twoSummoners, them: [s('a_biao', 'front', 0), s('a_gan', 'front', 1)] });
    while (!b.outcome) {
      stepBattle(b);
      for (const side of ['you', 'them'] as const) expect(living(b, side).filter((u) => u.helper).length).toBeLessThanOrEqual(HELPER_SPACES);
    }
  });

  it('gives a freed space to the summoner that was ready first', () => {
    const b = createBattle(twoSummoners);
    const [kun, tai] = living(b, 'you');
    kun!.charge = 1;
    tai!.charge = 0;
    stepBattle(b); // Kun-bo fills one space
    kun!.charge = 1;
    kun!.readyAt = 40;
    tai!.charge = 1;
    tai!.readyAt = 30;
    stepBattle(b); // one space left: A-Tai was ready first
    const helpers = living(b, 'you').filter((u) => u.helper).map((u) => u.id);
    expect(helpers).toEqual(['troupe_runner', 'festival_dancer']);
    expect(kun!.charge).toBe(1); // waiting, not wasted
    helpersOf(b)[0]!.alive = false;
    stepBattle(b);
    expect(living(b, 'you').filter((u) => u.helper).map((u) => u.id)).toEqual(['festival_dancer', 'troupe_runner']);
  });

  it('breaks equal ready times by stable order', () => {
    const b = createBattle(twoSummoners);
    const [kun, tai] = living(b, 'you');
    kun!.charge = 1;
    stepBattle(b);
    kun!.charge = tai!.charge = 1;
    kun!.readyAt = tai!.readyAt = 50;
    stepBattle(b);
    expect(living(b, 'you').filter((u) => u.helper).map((u) => u.id)).toEqual(['troupe_runner', 'troupe_runner']);
    expect(tai!.charge).toBe(1);
  });

  it('scales helpers with the summoner level', () => {
    const b = createBattle({ you: [s('kun_bo', 'back', 0, 3)], them: [s('da_kuai', 'front', 0)] });
    living(b, 'you')[0]!.charge = 1;
    stepBattle(b);
    const helper = living(b, 'you').find((u) => u.helper)!;
    expect(helper.maxHp).toBeGreaterThan(HELPERS.troupe_runner!.stats.hp * 1.5);
    expect(helper.row).toBe('front');
  });
});

function helpersOf(b: ReturnType<typeof createBattle>) {
  return living(b, 'you').filter((u) => u.helper);
}

describe('overtime and timeout', () => {
  it('ramps damage and halves support after 20 s', () => {
    expect(damageMult(OVERTIME_AT)).toBe(1);
    expect(damageMult(25_000)).toBeCloseTo(1.75);
    expect(supportMult(OVERTIME_AT)).toBe(1);
    expect(supportMult(OVERTIME_AT + 50)).toBe(0.5);
  });

  const frozen = (b: ReturnType<typeof createBattle>) => {
    for (const u of b.units) u.statuses.push({ kind: 'stun', value: 0, until: Infinity, source: 0 });
  };

  it('gives the win to the larger health share at the time limit', () => {
    const b = createBattle({ you: [s('hai_shu', 'front', 0)], them: [s('hai_shu', 'front', 0)] });
    frozen(b);
    b.t = TIMEOUT_AT - 50;
    living(b, 'them')[0]!.hp = 10;
    stepBattle(b);
    expect(b.outcome).toBe('win');
    expect(b.reason).toBe('timeout');
  });

  it('counts an exact tie at the time limit as your loss', () => {
    const b = createBattle({ you: [s('hai_shu', 'front', 0)], them: [s('hai_shu', 'front', 0)] });
    frozen(b);
    b.t = TIMEOUT_AT - 50;
    stepBattle(b);
    expect(b.outcome).toBe('lose');
    expect(b.reason).toBe('timeout');
  });

  it('ends every fight by the time limit', () => {
    const { t } = runBattle({ you: [s('lao_zhang', 'back', 0)], them: [s('lao_zhang', 'back', 0)] });
    expect(t).toBeLessThanOrEqual(TIMEOUT_AT);
  });
});

describe('skills and items', () => {
  it('revives the first fallen ally once per fight', () => {
    const { log } = runBattle({
      you: [s('a_di', 'front', 0), s('lao_liu', 'back', 1)],
      them: [s('a_biao', 'front', 0, 2), s('tie_ge', 'front', 1, 2)],
    });
    expect(log.filter(({ e }) => e.kind === 'revive')).toHaveLength(1);
  });

  it('applies item stat bonuses', () => {
    const b = createBattle({ you: [s('hai_shu', 'front', 0, 1, 'hard_hat'), s('a_di', 'front', 1, 1, 'padded_jacket')], them: [s('street_punk', 'front', 0)] });
    const [hai, di] = living(b, 'you');
    expect(hai!.maxHp).toBe(Math.round(CHARACTERS.hai_shu!.stats.hp * 1.25));
    expect(di!.shield).toBe(Math.round(di!.maxHp * 0.25));
  });

  it('survives one knockout with a Jade Bangle', () => {
    const { log, battle } = runBattle({ you: [s('a_di', 'front', 0, 1, 'jade_bangle')], them: [s('tie_ge', 'front', 0, 3)] });
    const di = battle.units.find((u) => u.id === 'a_di')!;
    expect(log.some(({ e }) => e.kind === 'last_stand' && e.uid === di.uid)).toBe(true);
  });

  it('Bolt Cutters strip the whole shield on a normal hit, not on skills', () => {
    const b = createBattle({ you: [s('a_di', 'front', 0, 1, 'bolt_cutters')], them: [s('tie_ge', 'front', 0, 1, 'padded_jacket')] });
    const target = living(b, 'them')[0]!;
    const shield = target.shield;
    expect(shield).toBeGreaterThan(0);
    while (!b.events.some((e) => e.kind === 'attack')) stepBattle(b);
    const strip = b.events.find((e) => e.kind === 'shield_break');
    const hit = b.events.find((e) => e.kind === 'damage');
    expect(strip?.kind === 'shield_break' && strip.amount).toBe(shield);
    expect(hit?.kind === 'damage' && hit.absorbed).toBe(0);
    expect(hit?.kind === 'damage' && hit.amount).toBeGreaterThan(0);
    expect(target.shield).toBe(0);
  });
});

describe('item hooks', () => {
  const skillEvents = (log: ReturnType<typeof runBattle>['log'], uid: number) => log.filter(({ e }) => e.kind === 'skill' && e.uid === uid);

  it('Red Plastic Stool cuts skill damage but not normal hits', () => {
    const b = createBattle({ you: [s('a_biao', 'front', 0)], them: [s('street_punk', 'front', 0), s('street_punk', 'front', 1, 1, 'plastic_stool')] });
    living(b, 'you')[0]!.charge = 1;
    stepBattle(b);
    const [plain, stool] = living(b, 'them');
    const hit = (uid: number) => b.events.find((e) => e.kind === 'damage' && e.uid === uid);
    expect(hit(plain!.uid)).toMatchObject({ amount: 9, skill: true });
    expect(hit(stool!.uid)).toMatchObject({ amount: 6, skill: true });
  });

  it('Firecrackers deal extra damage to helpers', () => {
    const b = createBattle({ you: [s('a_di', 'back', 0, 1, 'firecrackers')], them: [s('kun_bo', 'back', 0)] });
    living(b, 'them')[0]!.charge = 1;
    stepBattle(b);
    const helper = living(b, 'them').find((u) => u.helper)!;
    let hit: unknown;
    while (!hit && !b.outcome) hit = stepBattle(b).find((e) => e.kind === 'damage' && e.uid === helper.uid && e.skill === false);
    expect(hit).toMatchObject({ amount: 8 }); // 5 × 1.5, rounded
  });

  it('Lucky Cat fires the first skill twice, and only the first', () => {
    const { log, battle } = runBattle({ you: [s('a_di', 'back', 0, 1, 'lucky_cat')], them: [s('lao_zhou', 'front', 0, 2)] });
    const di = battle.units.find((u) => u.id === 'a_di')!;
    const casts = skillEvents(log, di.uid);
    expect(casts.length).toBeGreaterThanOrEqual(3);
    expect(casts[0]!.t).toBe(casts[1]!.t);
    expect(casts[2]!.t).toBeGreaterThan(casts[1]!.t);
  });

  it('a doubled summon fills both helper spaces', () => {
    const b = createBattle({ you: [s('kun_bo', 'back', 0, 1, 'lucky_cat')], them: [s('da_kuai', 'front', 0)] });
    living(b, 'you')[0]!.charge = 1;
    stepBattle(b);
    expect(living(b, 'you').filter((u) => u.helper)).toHaveLength(2);
  });

  it('Eviction Notice ignores taunt and rows', () => {
    const b = createBattle({ you: [s('a_cai', 'back', 0, 1, 'eviction_notice'), s('jackpot', 'back', 1)], them: [s('lao_zhou', 'front', 0), s('coco', 'back', 1)] });
    const [cai, jackpot] = living(b, 'you');
    const zhou = living(b, 'them')[0]!;
    zhou.statuses.push({ kind: 'taunt', value: 0, until: 10_000, source: zhou.uid });
    expect(attackTarget(b, cai!)?.id).toBe('coco');
    expect(attackTarget(b, jackpot!)?.id).toBe('lao_zhou');
  });

  it('prices regular items at 3 and specials at 6, reselling for half rounded up', () => {
    expect([itemPrice(ITEMS.hard_hat!), itemResale(ITEMS.hard_hat!)]).toEqual([3, 2]);
    expect([itemPrice(ITEMS.lucky_cat!), itemResale(ITEMS.lucky_cat!)]).toEqual([6, 3]);
    expect(Object.values(ITEMS).filter((i) => !i.special)).toHaveLength(12);
    expect(Object.values(ITEMS).filter((i) => i.special)).toHaveLength(4);
  });
});

describe('team modifiers', () => {
  const M = TEAM_MODS;
  const pair = [s('hai_shu', 'front', 0), s('a_cai', 'back', 1)];
  const foe = [s('street_punk', 'front', 0)];

  it('ignores bonuses written out as undefined', () => {
    const b = createBattle({ you: pair, them: foe, mods: { you: [{ id: 'x', name: 'x', text: '', group: 'team', mods: { hpPct: 0.1, startCharge: undefined } }] } });
    for (const u of living(b, 'you')) {
      expect(Number.isFinite(u.charge)).toBe(true);
      expect(Number.isFinite(u.maxHp)).toBe(true);
    }
  });

  it('applies row modifiers only to that row', () => {
    const plain = createBattle({ you: pair, them: foe });
    const mod = createBattle({ you: pair, them: foe, mods: { you: [M.scooter_barricade!] } });
    const [front, back] = living(mod, 'you');
    const [front0, back0] = living(plain, 'you');
    expect(front!.maxHp).toBe(Math.round(front0!.maxHp * 1.15));
    expect(back!.maxHp).toBe(back0!.maxHp);
    expect(living(mod, 'them')[0]!.maxHp).toBe(living(plain, 'them')[0]!.maxHp);
  });

  it('Temple Fair opens a third helper space and toughens helpers', () => {
    const input: BattleInput = { you: [s('kun_bo', 'back', 0, 1, 'lucky_cat'), s('a_tai', 'back', 1)], them: [s('hai_shu', 'front', 0)] };
    const helpersAfterBurst = (b: ReturnType<typeof createBattle>) => {
      for (const u of living(b, 'you')) u.charge = 1;
      stepBattle(b);
      return living(b, 'you').filter((u) => u.helper);
    };
    expect(helpersAfterBurst(createBattle(input))).toHaveLength(HELPER_SPACES);
    const fair = helpersAfterBurst(createBattle({ ...input, mods: { you: [M.temple_fair!] } }));
    expect(fair).toHaveLength(HELPER_SPACES + 1);
    expect(fair[0]!.maxHp).toBe(Math.round(HELPERS.troupe_runner!.stats.hp * 1.6));
  });

  it('Sworn Brothers power up the survivors when a recruit falls', () => {
    const b = createBattle({ you: [s('street_punk', 'front', 0), s('a_di', 'front', 1), s('a_cai', 'back', 2)], them: [s('a_biao', 'front', 0)], mods: { you: [M.sworn_brothers!] } });
    const victim = living(b, 'you')[0]!;
    victim.hp = 1;
    while (victim.alive) stepBattle(b);
    expect(living(b, 'you')).toHaveLength(2);
    for (const u of living(b, 'you')) expect(u.statuses.some((x) => x.kind === 'power' && x.source === u.uid && x.value === 0.2), u.id).toBe(true);
  });

  it('Overtime Pay adds damage from 10 s and keeps healing whole in overtime', () => {
    const hitAt = (mods: BattleInput['mods'], t: number) => {
      const b = createBattle({ you: [s('a_di', 'front', 0)], them: [s('hai_shu', 'front', 0)], mods });
      living(b, 'them')[0]!.statuses.push({ kind: 'stun', value: 0, until: Infinity, source: 0 });
      const di = living(b, 'you')[0]!;
      di.charge = 0;
      di.cd = 0;
      b.t = t;
      const hit = stepBattle(b).find((e) => e.kind === 'damage');
      return hit?.kind === 'damage' ? hit.amount + hit.absorbed : 0;
    };
    const pay = { you: [M.overtime_pay!] };
    expect(hitAt(pay, 9_900)).toBe(hitAt(undefined, 9_900));
    const plain = hitAt(undefined, 10_000);
    expect(plain).toBeGreaterThan(0);
    expect(Math.abs(hitAt(pay, 10_000) - plain * 1.3)).toBeLessThanOrEqual(1);

    const shieldAt = (mods: BattleInput['mods']) => {
      const b = createBattle({ you: [s('gui_yi', 'back', 0), s('hai_shu', 'front', 1)], them: foe, mods });
      living(b, 'them')[0]!.statuses.push({ kind: 'stun', value: 0, until: Infinity, source: 0 });
      living(b, 'you')[0]!.charge = 1;
      b.t = OVERTIME_AT;
      const e = stepBattle(b).find((x) => x.kind === 'shield');
      return e?.kind === 'shield' ? e.amount : 0;
    };
    const halved = shieldAt(undefined);
    expect(halved).toBeGreaterThan(0);
    expect(shieldAt({ you: [M.overtime_pay!] })).toBe(2 * halved);
  });

  it('gives elites their modifier and nobody else', () => {
    for (const enc of Object.values(ENCOUNTERS)) {
      const them = encounterInput(enc, []).mods?.them ?? [];
      expect(them.length, enc.id).toBe(enc.kind === 'elite' ? 1 : 0);
      if (enc.mod) expect(TEAM_MODS[enc.mod], enc.id).toBeDefined();
    }
    expect(Object.values(TEAM_MODS)).toHaveLength(12);
    expect(Object.values(TEAM_MODS).filter((m) => m.group === 'economy')).toHaveLength(2);
  });
});

describe('content', () => {
  it('lands every first skill within five seconds', () => {
    for (const d of Object.values(CHARACTERS)) expect((1 - d.skill.start) * d.skill.charge, d.id).toBeLessThanOrEqual(5000);
  });

  it('lands first summons within about three seconds', () => {
    for (const d of Object.values(CHARACTERS))
      if (d.skill.effects.some((e) => e.kind === 'summon')) expect((1 - d.skill.start) * d.skill.charge, d.id).toBeLessThanOrEqual(3000);
  });

  it('refers only to known characters and helpers', () => {
    for (const d of Object.values(CHARACTERS))
      for (const e of d.skill.effects) if (e.kind === 'summon') expect(HELPERS[e.helper], `${d.id} → ${e.helper}`).toBeDefined();
    for (const h of Object.values(HELPERS)) expect(manifest.sprites, h.id).toContain(h.art);
    for (const enc of Object.values(ENCOUNTERS)) for (const u of enc.squad) expect(CHARACTERS[u.charId], `${enc.id} → ${u.charId}`).toBeDefined();
  });

  it('keeps the opening fight safe for the balanced crew', () => {
    const { outcome } = runBattle({
      you: [s('hai_shu', 'front', 0), s('a_di', 'front', 1)],
      them: ENCOUNTERS.c1_opening!.squad.map((u, i) => ({ ...u, order: i })),
    });
    expect(outcome).toBe('win');
  });
});
