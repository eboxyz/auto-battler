/**
 * Leaders (docs/design.md §3). A leader brings two opening recruits and a modest crew perk that
 * lasts the run. Hai-shu's balanced opening is available from the start; others unlock through
 * achievements (src/game/profile/profile.ts) and are usable from the next run.
 */
import type { StatMods } from './types';

export interface LeaderDef {
  id: string;
  /** The leader's own recruit. */
  leader: string;
  partner: string;
  /** A short description of the opening for the start screen. */
  blurb: string;
  perk: {
    name: string;
    text: string;
    /** Extra gold after every won fight. */
    fightGold?: number;
    /** Applied to the whole squad in every fight. */
    mods?: StatMods;
  };
  /** Gold for the first shop, after the opening fight: all of it, crew bonus included. */
  openingGold: number;
}

export const LEADERS: Record<string, LeaderDef> = {
  hai_shu: {
    id: 'hai_shu',
    leader: 'hai_shu',
    partner: 'a_di',
    blurb: 'A steady tank and a quick skirmisher. Balanced, with extra gold.',
    perk: { name: 'Pocket Money', text: '+1 gold after every won fight', fightGold: 1 },
    openingGold: 9,
  },
  lao_zhou: {
    id: 'lao_zhou',
    leader: 'lao_zhou',
    partner: 'intern',
    blurb: 'A shielded tank and an intern who hits every enemy. Built around skills.',
    // Measured with `npm run sim:runs -- --leader=lao_zhou`: about level with Hai-shu across packs.
    perk: { name: 'Cram School', text: 'Skills charge 15% faster', mods: { chargePct: 0.15 } },
    openingGold: 8,
  },
};

/** Leaders every profile starts with. */
export const STARTING_LEADERS = ['hai_shu'];
