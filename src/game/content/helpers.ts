import type { HelperDef } from './types';

/** Summoned frontline bodies. No roster entry; they vanish after the fight. */
export const HELPERS: Record<string, HelperDef> = {
  troupe_runner: { id: 'troupe_runner', name: 'Troupe Runner', stats: { hp: 40, atk: 5, interval: 1100 }, art: 'troupe_runner' },
  festival_dancer: { id: 'festival_dancer', name: 'Festival Dancer', stats: { hp: 35, atk: 7, interval: 1000 }, art: 'festival_dancer' },
  // Rounds mode: four Miaokou fighters call him. A-Tai's festival costume stands in until he has his own sprite.
  temple_guardian: { id: 'temple_guardian', name: 'Temple Guardian', stats: { hp: 170, atk: 15, interval: 1500 }, art: 'a_tai', big: 1.7 },
};
