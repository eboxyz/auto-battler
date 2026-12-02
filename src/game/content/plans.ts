/**
 * Recommended team plans (docs/design.md §7): five fighters to build toward. A plan only guides the
 * player: its fighters are marked in the shop, and it never changes what the shop offers.
 *
 * Chosen by simulation, faction bonuses included, from every legal five of core plus the plan's
 * factions. "Basics" plans keep Hai-shu, A-Di and the faction's free starter, so a new run is already
 * three fifths of the way there. Re-check them when kits or bonuses change.
 */
import { packMembers } from './packs';
import type { PackId } from './types';

export interface PlanDef {
  id: string;
  name: string;
  /** How it plays, in a line. */
  text: string;
  /** Factions it draws on besides the core crew: all must be in the run. */
  packs: PackId[];
  fighters: string[];
}

const LIST: PlanDef[] = [
  { id: 'miaokou_basics', name: 'Miaokou basics', text: 'Two summoners keep fresh helpers in front of your crew.', packs: ['miaokou'], fighters: ['hai_shu', 'a_di', 'a_biao', 'kun_bo', 'a_tai'] },
  { id: 'miaokou_all_in', name: 'All-in Miaokou', text: 'Helpers and shields outlast the other side.', packs: ['miaokou'], fighters: ['a_biao', 'kun_bo', 'a_tai', 'gui_yi', 'hai_shu'] },
  { id: 'molong_basics', name: 'Molong basics', text: 'Two tanks hold while A-Jie speeds everyone up.', packs: ['molong'], fighters: ['hai_shu', 'a_di', 'a_jie', 'lao_zhou', 'a_gan'] },
  { id: 'molong_all_in', name: 'All-in Molong', text: 'Very fast attacks that win before the front row falls.', packs: ['molong'], fighters: ['a_jie', 'xiao_zhen', 'a_gan', 'a_hao', 'hai_shu'] },
  { id: 'yuejian_basics', name: 'Yuejian basics', text: 'Two tanks up front and two healers keeping them there.', packs: ['yuejian'], fighters: ['hai_shu', 'a_di', 'lao_zhang', 'lao_zhou', 'yue_jie'] },
  { id: 'yuejian_all_in', name: 'All-in Yuejian', text: 'Constant healing while stuns shut down their best fighter.', packs: ['yuejian'], fighters: ['lao_zhang', 'yue_jie', 'a_jian', 'coco', 'a_di'] },
  { id: 'jintangchi_basics', name: 'Jin Tangchi basics', text: 'A shielded front row protects one very hard hitter.', packs: ['jintangchi'], fighters: ['hai_shu', 'a_di', 'da_kuai', 'jackpot', 'jin_shao'] },
  { id: 'jintangchi_all_in', name: 'All-in Jin Tangchi', text: 'Few fighters who hit, all of them hitting far harder.', packs: ['jintangchi'], fighters: ['da_kuai', 'jin_shao', 'lao_liu', 'bao_zhu', 'lao_zhou'] },
  { id: 'miaokou_molong', name: 'Miaokou + Molong', text: 'Helpers in front, fast attackers behind.', packs: ['miaokou', 'molong'], fighters: ['a_biao', 'kun_bo', 'a_jie', 'a_gan', 'hai_shu'] },
  { id: 'miaokou_yuejian', name: 'Miaokou + Yuejian', text: 'Three sturdy fronts, a helper, and healing for all of them.', packs: ['miaokou', 'yuejian'], fighters: ['a_biao', 'kun_bo', 'a_jian', 'lao_zhang', 'a_cai'] },
  { id: 'miaokou_jintangchi', name: 'Miaokou + Jin Tangchi', text: 'Skills charge faster and hit every enemy.', packs: ['miaokou', 'jintangchi'], fighters: ['a_biao', 'a_tai', 'da_kuai', 'bao_zhu', 'a_di'] },
  { id: 'molong_yuejian', name: 'Molong + Yuejian', text: 'Fast attacks with enough healing to keep swinging.', packs: ['molong', 'yuejian'], fighters: ['a_jie', 'a_gan', 'a_jian', 'lao_zhang', 'a_di'] },
  { id: 'molong_jintangchi', name: 'Molong + Jin Tangchi', text: 'Quick hitters who also hit harder, behind shields.', packs: ['molong', 'jintangchi'], fighters: ['a_jie', 'a_gan', 'da_kuai', 'jin_shao', 'a_di'] },
  { id: 'yuejian_jintangchi', name: 'Yuejian + Jin Tangchi', text: 'Healing in front, skills charging faster behind.', packs: ['yuejian', 'jintangchi'], fighters: ['lao_zhang', 'coco', 'da_kuai', 'bao_zhu', 'a_di'] },
];

export const PLANS: Record<string, PlanDef> = Object.fromEntries(LIST.map((p) => [p.id, p]));

/** Plans this run can complete, two-faction plans first: they need both packs and are the strongest. */
export const plansFor = (packs: PackId[]): PlanDef[] => LIST.filter((p) => p.packs.every((x) => packs.includes(x))).sort((a, b) => b.packs.length - a.packs.length);

/** The plan a new run starts with: the one that uses most of the opening crew. */
export function defaultPlan(packs: PackId[], crew: string[]): PlanDef | null {
  const overlap = (p: PlanDef) => p.fighters.filter((id) => crew.includes(id)).length;
  return plansFor(packs).reduce<PlanDef | null>((best, p) => (!best || overlap(p) > overlap(best) ? p : best), null);
}

/** Everyone a run could aim for: core plus its packs. */
export const targetable = (packs: PackId[]) => (['core', ...packs] as PackId[]).flatMap(packMembers);
