/**
 * Battle-lab squads for trying the battle screen before the run loop exists (build step 4).
 * Order is the stable order: the order recruits joined.
 */
import type { UnitSpec } from '../../game/battle/engine';
import type { Level, Row } from '../../game/content/types';

const u = (charId: string, row: Row, level: Level = 1, item?: string): Omit<UnitSpec, 'order'> => ({ charId, row, level, item });

export interface Preset {
  id: string;
  name: string;
  squad: UnitSpec[];
}

const P = (id: string, name: string, list: Omit<UnitSpec, 'order'>[]): Preset => ({ id, name, squad: list.map((x, order) => ({ ...x, order })) });

export const PRESETS: Preset[] = [
  P('opening', 'Opening crew', [u('hai_shu', 'front'), u('a_di', 'back')]),
  P('miaokou', 'Miaokou, chapter 1', [u('hai_shu', 'front'), u('a_di', 'back'), u('a_biao', 'front'), u('kun_bo', 'back'), u('gui_yi', 'back')]),
  P('molong', 'Molong, chapter 1', [u('hai_shu', 'front'), u('a_di', 'back'), u('a_jie', 'front'), u('a_gan', 'back'), u('xiao_zhen', 'back')]),
  P('yuejian', 'Yuejian, chapter 1', [u('hai_shu', 'front'), u('a_di', 'back'), u('a_jian', 'front'), u('lao_zhang', 'front'), u('coco', 'back')]),
  P('finale_mm', 'Finale: Miaokou + Molong', [
    u('hai_shu', 'front', 2, 'padded_jacket'),
    u('a_di', 'back', 2),
    u('a_biao', 'front', 3, 'steel_toe_boots'),
    u('kun_bo', 'back', 2, 'temple_flag'),
    u('a_jie', 'front', 2),
  ]),
  P('finale_my', 'Finale: Molong + Yuejian', [
    u('hai_shu', 'front', 2, 'hard_hat'),
    u('a_di', 'back', 2, 'energy_tonic'),
    u('a_jian', 'front', 2),
    u('a_gan', 'back', 3, 'steel_toe_boots'),
    u('lao_zhang', 'front', 2, 'chicken_soup'),
  ]),
];
