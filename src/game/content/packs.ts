import { CHARACTERS } from './characters';
import type { PackId } from './types';

export interface PackDef {
  id: PackId;
  name: string;
  /** Crest text, decorative. */
  crest: string;
  theme: string;
  /** [main, accent] */
  colors: [string, string];
  /** District banner (art/source/areas/<area>_day|night.png) used as this pack's backdrop. */
  area?: string;
  /**
   * Joins every run that starts with this pack, alongside the leader's two recruits. A sturdy
   * front-liner, so node 2 is winnable before the player knows what to buy (playtest, Nov 18).
   */
  starter?: string;
}

/** Faction packs and the core roster. Colors and crests carry over from Taipei 2004. */
export const PACKS: Record<PackId, PackDef> = {
  core: { id: 'core', name: 'Hao Linju Crew', crest: '好鄰居', theme: 'Dependable basic roles', colors: ['#FF8A2B', '#FFFFFF'] },
  miaokou: { id: 'miaokou', name: 'Miaokou Gang', crest: '廟口幫', theme: 'Protection and reinforcements', colors: ['#E8382F', '#D4A72C'], area: 'wanhua', starter: 'a_biao' },
  molong: { id: 'molong', name: 'Molong Society', crest: '墨龍會', theme: 'Rapid attacks and disruption', colors: ['#1E1B2E', '#3DFF6E'], area: 'ximending', starter: 'a_jie' },
  yuejian: { id: 'yuejian', name: 'Yuejian Society', crest: '月見會', theme: 'Healing and control', colors: ['#3B2F8F', '#C9CCD6'], area: 'zhongshan', starter: 'lao_zhang' },
  jintangchi: { id: 'jintangchi', name: 'Jin Tangchi Group', crest: '金湯匙集團', theme: 'Shields and second chances', colors: ['#D4A72C', '#F7B6D2'], area: 'east', starter: 'da_kuai' },
  tongtian: { id: 'tongtian', name: 'Tongtian Development', crest: '通天建設', theme: 'Escalation and heavy hits', colors: ['#4A6FA5', '#9A9A9A'], area: 'xinyi' },
  xiaoxiao: { id: 'xiaoxiao', name: 'Xiaoxiao Realty', crest: '笑笑房屋', theme: 'To be designed', colors: ['#FFD34D', '#FFFFFF'], area: 'xindian' },
  rivals: { id: 'rivals', name: 'Street Rivals', crest: '街頭', theme: 'Grunts', colors: ['#33276A', '#120C2E'] },
};

/** Packs every profile starts with. */
export const STARTING_PACKS: PackId[] = ['miaokou', 'molong', 'yuejian'];

/** Packs bought with Rep (design §8): known contents, fixed price, no random unlocks. */
export const PACK_PRICES: Partial<Record<PackId, number>> = { jintangchi: 20 };

export function packMembers(pack: PackId): string[] {
  return Object.values(CHARACTERS)
    .filter((d) => d.pack === pack && !d.enemyOnly)
    .map((d) => d.id);
}
