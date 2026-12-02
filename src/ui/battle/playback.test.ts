import { describe, expect, it } from 'vitest';
import { createBattle, runBattle, type BattleEvent, type BattleInput } from '../../game/battle/engine';
import { CHARACTERS } from '../../game/content/characters';
import { describeSkill, skillTiming } from '../../game/content/describe';
import { createPlayback } from './playback';

const input: BattleInput = {
  you: [
    { charId: 'hai_shu', row: 'front', level: 1, order: 0 },
    { charId: 'kun_bo', row: 'back', level: 1, order: 1 },
  ],
  them: [
    { charId: 'a_jian', row: 'front', level: 1, order: 0 },
    { charId: 'coco', row: 'back', level: 1, order: 1 },
  ],
};

describe('playback', () => {
  it('reaches the same result as a straight run, whatever the frame cadence, speed or pauses', () => {
    const b = createBattle(input);
    const play = createPlayback(b);
    const events: BattleEvent[] = [...b.events];
    const gaps = [16, 17, 33, 8, 120, 400, 16, 1];
    let now = 1000;
    for (let i = 0; !b.outcome; i++) {
      now += gaps[i % gaps.length]!;
      const paused = i % 37 < 3;
      play(now, i % 2 ? 1 : 2, !paused, (ev) => events.push(...ev));
    }
    const straight = runBattle(input);
    expect(b.outcome).toBe(straight.outcome);
    expect(b.t).toBe(straight.t);
    expect(JSON.stringify(events)).toBe(JSON.stringify(straight.log.map((x) => x.e)));
  });

  it('does not advance while paused', () => {
    const b = createBattle(input);
    const play = createPlayback(b);
    play(0, 1, true);
    play(5000, 1, false);
    expect(b.t).toBe(0);
    play(5100, 1, true);
    expect(b.t).toBe(100);
  });
});

describe('skill text', () => {
  it('fills in level numbers', () => {
    expect(describeSkill(CHARACTERS.a_di!.skill, 2)).toEqual(['Deals 9 damage 3 times to the target.']);
    expect(describeSkill(CHARACTERS.hai_shu!.skill, 1)).toEqual(['Draws enemy attacks for 2.5 s.', 'The front row takes 20% less damage for 3 s.']);
    expect(describeSkill(CHARACTERS.tian_dong!.skill, 3)).toEqual(['Every ally deals 12% more damage for the rest of the fight, stacking.']);
    expect(skillTiming(CHARACTERS.kun_bo!.skill)).toBe('First at 2.4 s, then every 6 s');
  });

  it('describes every skill without gaps', () => {
    for (const d of Object.values(CHARACTERS))
      for (const line of describeSkill(d.skill, 1)) expect(line, d.id).not.toMatch(/undefined|NaN/);
  });
});
