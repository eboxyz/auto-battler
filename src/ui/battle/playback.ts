import { stepBattle, TICK_MS, type Battle, type BattleEvent } from '../../game/battle/engine';

/** Longest wall-clock gap one frame may cover, so a stalled or backgrounded tab never jumps ahead. */
const MAX_FRAME_MS = 250;

/**
 * Drives a battle from wall-clock frames at a chosen speed. The simulation still advances in
 * fixed ticks, so playback cadence, pauses and speed changes never change the outcome.
 */
export function createPlayback(battle: Battle) {
  let last: number | null = null;
  let acc = 0;
  return (now: number, speed: number, running: boolean, onEvents: (events: BattleEvent[]) => void = () => {}) => {
    if (!running || last === null || !Number.isFinite(speed) || speed <= 0) {
      last = now;
      return;
    }
    acc += Math.min(MAX_FRAME_MS, Math.max(0, now - last)) * speed;
    last = now;
    while (acc >= TICK_MS && !battle.outcome) {
      acc -= TICK_MS;
      onEvents(stepBattle(battle));
    }
  };
}
