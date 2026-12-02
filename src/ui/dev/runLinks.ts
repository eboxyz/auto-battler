/**
 * Dev only: `?run=<seed>/<pack>/<stop>` starts a run and plays ahead until `stop`: start, map,
 * prep, shop, event, market, mod, pack, victory, endless (chapter 3's map) or over. It wins every
 * fight and shops like the run bot on the way, so later stops arrive with a realistic squad.
 * `&gold=N` sets the gold on arrival. For quick checks and screenshots. Dev runs are never saved,
 * so they don't replace a run in progress.
 */
import type { PackId } from '../../game/content/types';
import { playTo } from '../../game/run/bot';
import type { RunState } from '../../game/run/types';

export function devRun(): RunState | null {
  if (!import.meta.env.DEV) return null;
  const q = new URLSearchParams(location.search);
  const [seed, pack, stop = 'start'] = q.get('run')?.split('/') ?? [];
  if (!seed || !pack) return null;
  const run = playTo(Number(seed), pack as PackId, stop);
  const gold = q.get('gold');
  return gold ? { ...run, gold: Number(gold) } : run;
}
