import type { HelperDef } from './types';

/** Summoned frontline bodies. No roster entry; they vanish after the fight. */
export const HELPERS: Record<string, HelperDef> = {
  troupe_runner: { id: 'troupe_runner', name: 'Troupe Runner', stats: { hp: 40, atk: 5, interval: 1100 }, art: 'street_punk' },
  festival_dancer: { id: 'festival_dancer', name: 'Festival Dancer', stats: { hp: 35, atk: 7, interval: 1000 }, art: 'a_tai' },
};
