/**
 * The roster. Identities and looks come from Taipei 2004; kits and numbers are new and are
 * first-pass playtest values (see docs/design.md §7 and scripts/sim.ts).
 *
 * Base archetypes at level 1 (hp / atk / ms between attacks):
 *   Tank 160 / 6 / 1400 · Bruiser 120 / 9 / 1200 · Skirmisher 85 / 5 / 700
 *   Striker 75 / 10 / 1300 · Support 80 / 5 / 1400 · Grunt 60 / 5 / 1300
 */
import type { CharacterDef, PerLevel, Stats } from './types';

const TANK: Stats = { hp: 160, atk: 6, interval: 1400 };
const BRUISER: Stats = { hp: 120, atk: 9, interval: 1200 };
const SKIRMISHER: Stats = { hp: 85, atk: 5, interval: 700 };
const STRIKER: Stats = { hp: 75, atk: 10, interval: 1300 };
const SUPPORT: Stats = { hp: 80, atk: 5, interval: 1400 };

const L = (a: number, b: number, c: number): PerLevel => [a, b, c];
const ms = (s: number): PerLevel => [s, s, s];

const c = (d: CharacterDef) => d;

const LIST: CharacterDef[] = [
  /* ---------- Core: dependable basic roles, always in the pool ---------- */
  c({
    id: 'hai_shu', name: 'Hai-shu', nameZh: '海叔', pack: 'core', role: 'Tank', row: 'front', stats: TANK,
    skill: {
      name: 'Anchor', text: 'Draws enemy attacks; the front row takes less damage', charge: 6000, start: 0.5,
      effects: [
        { kind: 'status', to: 'self', status: 'taunt', ms: ms(2500) },
        { kind: 'status', to: 'allies_front', status: 'guard', ms: ms(3000), value: L(0.2, 0.3, 0.4) },
      ],
    },
  }),
  c({
    id: 'a_di', name: 'A-Di', nameZh: '阿弟', pack: 'core', role: 'Skirmisher', row: 'back', stats: SKIRMISHER,
    skill: {
      name: 'Errand Run', text: 'Three quick hits', charge: 4000, start: 0.25,
      effects: [{ kind: 'damage', to: 'enemy', amount: L(6, 9, 13), hits: 3 }],
    },
  }),
  c({
    id: 'a_cai', name: 'A-Cai', nameZh: '阿財', pack: 'core', role: 'Striker', row: 'back', stats: STRIKER,
    skill: {
      name: 'Sweet Deal', text: 'One heavy hit', charge: 4500, start: 0.2,
      effects: [{ kind: 'damage', to: 'enemy', amount: L(22, 33, 46) }],
    },
  }),
  c({
    id: 'intern', name: 'The Intern', nameZh: '實習生', pack: 'core', role: 'Support', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Flyer Storm', text: 'Hits every enemy', charge: 5000, start: 0.2,
      effects: [{ kind: 'damage', to: 'enemies', amount: L(8, 12, 17) }],
    },
  }),
  c({
    id: 'lao_zhou', name: 'Lao Zhou', nameZh: '老周', pack: 'core', role: 'Tank', row: 'front', stats: TANK,
    skill: {
      name: 'Off-Duty Badge', text: 'Shields himself and draws enemy attacks', charge: 6000, start: 0.4,
      effects: [
        { kind: 'shield', to: 'self', amount: L(35, 55, 80) },
        { kind: 'status', to: 'self', status: 'taunt', ms: ms(3000) },
      ],
    },
  }),
  c({
    id: 'jackpot', name: 'Jackpot', nameZh: '頭獎哥', pack: 'core', role: 'Striker', row: 'back', stats: STRIKER,
    skill: {
      name: 'Big Win', text: 'Heavy hit on the healthiest enemy', charge: 5000, start: 0.2,
      effects: [{ kind: 'damage', to: 'enemy_healthiest', amount: L(30, 45, 64) }],
    },
  }),

  /* ---------- Miaokou 廟口幫: protection and reinforcements ---------- */
  c({
    id: 'kun_bo', name: 'Kun-bo', nameZh: '坤伯', pack: 'miaokou', role: 'Summoner', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Procession', text: 'Calls a troupe runner into the front row', charge: 6000, start: 0.6,
      effects: [{ kind: 'summon', helper: 'troupe_runner' }],
    },
  }),
  c({
    id: 'a_biao', name: 'A-Biao', nameZh: '阿彪', pack: 'miaokou', role: 'Bruiser', row: 'front', stats: BRUISER,
    skill: {
      name: 'Firecracker String', text: 'Hits every enemy', charge: 5000, start: 0.2,
      effects: [{ kind: 'damage', to: 'enemies', amount: L(9, 14, 20) }],
    },
  }),
  c({
    id: 'gui_yi', name: 'Gui-yi', nameZh: '桂姨', pack: 'miaokou', role: 'Support', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Hush Money', text: 'Shields the most hurt ally', charge: 4000, start: 0.2,
      effects: [{ kind: 'shield', to: 'ally_weakest', amount: L(28, 42, 60) }],
    },
  }),
  c({
    id: 'a_shun', name: 'A-Shun', nameZh: '阿順', pack: 'miaokou', role: 'Bruiser', row: 'front', stats: BRUISER,
    skill: {
      name: 'War Drum', text: 'The front row, helpers included, hits harder for a while', charge: 5000, start: 0.3,
      effects: [{ kind: 'status', to: 'allies_front', status: 'power', ms: ms(4000), value: L(0.25, 0.35, 0.5) }],
    },
  }),
  c({
    id: 'a_tai', name: 'A-Tai', nameZh: '阿太', pack: 'miaokou', role: 'Summoner', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Third Prince', text: 'Calls a festival dancer into the front row', charge: 6000, start: 0.55,
      effects: [{ kind: 'summon', helper: 'festival_dancer' }],
    },
    onHelperDown: {
      text: 'Whenever an allied helper falls, hits every enemy',
      effects: [{ kind: 'damage', to: 'enemies', amount: L(4, 6, 9) }],
    },
  }),

  /* ---------- Molong 墨龍會: rapid attacks and disruption ---------- */
  c({
    id: 'a_jie', name: 'A-Jie', nameZh: '阿杰', pack: 'molong', role: 'Bruiser', row: 'front', stats: BRUISER,
    skill: {
      name: 'Scooter Crew', text: 'All allies attack faster for a while', charge: 6000, start: 0.4,
      effects: [{ kind: 'status', to: 'allies', status: 'haste', ms: ms(4000), value: L(0.3, 0.4, 0.5) }],
    },
  }),
  c({
    id: 'xiao_zhen', name: 'Xiao Zhen', nameZh: '小針', pack: 'molong', role: 'Disruptor', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Bad Ink', text: 'The strongest enemy deals less damage, then takes a hit', charge: 5000, start: 0.3,
      effects: [
        { kind: 'status', to: 'enemy_strongest', status: 'weak', ms: ms(5000), value: L(0.3, 0.4, 0.5) },
        { kind: 'damage', to: 'enemy_strongest', amount: L(16, 24, 34) },
      ],
    },
  }),
  c({
    id: 'a_gan', name: 'A-Gan', nameZh: '阿桿', pack: 'molong', role: 'Skirmisher', row: 'back', stats: SKIRMISHER,
    skill: {
      name: 'Combo', text: 'Rapid five-hit flurry', charge: 4000, start: 0.2,
      effects: [{ kind: 'damage', to: 'enemy', amount: L(4, 6, 9), hits: 5 }],
    },
  }),
  c({
    id: 'a_hao', name: 'A-Hao', nameZh: '阿豪', pack: 'molong', role: 'Skirmisher', row: 'back', stats: SKIRMISHER,
    skill: {
      name: 'Wheelie', text: 'Dashes past the front row to hit the back row', charge: 4500, start: 0.3,
      effects: [{ kind: 'damage', to: 'enemy_back', amount: L(20, 30, 42) }],
    },
  }),
  c({
    id: 'a_xiong', name: 'A-Xiong', nameZh: '阿雄', pack: 'molong', role: 'Disruptor', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Tip-off', text: 'Exposes, stuns and hits a back-row enemy', charge: 5000, start: 0.3,
      effects: [
        { kind: 'status', to: 'enemy_back', status: 'exposed', ms: ms(5000), value: L(0.3, 0.4, 0.5) },
        { kind: 'status', to: 'enemy_back', status: 'stun', ms: ms(1000) },
        { kind: 'damage', to: 'enemy_back', amount: L(15, 22, 30) },
      ],
    },
  }),

  /* ---------- Yuejian 月見會: healing and control ---------- */
  c({
    id: 'yue_jie', name: 'Yue-jie', nameZh: '月姐', pack: 'yuejian', role: 'Healer', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Last Call', text: 'Heals every ally and stuns the strongest enemy', charge: 6000, start: 0.3,
      effects: [
        { kind: 'heal', to: 'allies', amount: L(12, 18, 25) },
        { kind: 'status', to: 'enemy_strongest', status: 'stun', ms: ms(1500) },
      ],
    },
    onStart: {
      text: 'Charms the strongest enemy at the start of each fight',
      effects: [{ kind: 'status', to: 'enemy_strongest', status: 'stun', ms: L(1000, 1500, 2000) }],
    },
  }),
  c({
    id: 'a_jian', name: 'A-Jian', nameZh: '阿健', pack: 'yuejian', role: 'Tank', row: 'front', stats: TANK,
    skill: {
      name: 'Last Orders', text: 'Draws enemy attacks and takes less damage', charge: 6000, start: 0.5,
      effects: [
        { kind: 'status', to: 'self', status: 'taunt', ms: ms(3000) },
        { kind: 'status', to: 'self', status: 'guard', ms: ms(3000), value: L(0.3, 0.4, 0.5) },
      ],
    },
  }),
  c({
    id: 'coco', name: 'Coco', nameZh: '可可', pack: 'yuejian', role: 'Disruptor', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Fine Print', text: "Tears up every enemy's shield, then exposes and hits the target", charge: 5000, start: 0.3,
      effects: [
        { kind: 'break_shield', to: 'enemies', amount: L(30, 45, 65) },
        { kind: 'status', to: 'enemy', status: 'exposed', ms: ms(4000), value: L(0.25, 0.35, 0.5) },
        { kind: 'damage', to: 'enemy', amount: L(15, 22, 30) },
      ],
    },
  }),
  c({
    // Front-row healer: Yuejian's second front-line body (balance pass, November 17).
    id: 'lao_zhang', name: 'Lao Zhang', nameZh: '老張', pack: 'yuejian', role: 'Healer', row: 'front',
    stats: { hp: 140, atk: 8, interval: 1300 },
    skill: {
      name: 'Night Market Feast', text: 'Heals every ally', charge: 4500, start: 0.2,
      effects: [{ kind: 'heal', to: 'allies', amount: L(15, 22, 30) }],
    },
  }),
  c({
    id: 'chen_daishu', name: 'Chen Daishu', nameZh: '陳代書', pack: 'yuejian', role: 'Controller', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Official Seal', text: 'Stuns and exposes the strongest enemy', charge: 6000, start: 0.3,
      effects: [
        { kind: 'status', to: 'enemy_strongest', status: 'stun', ms: L(1500, 2000, 2500) },
        { kind: 'status', to: 'enemy_strongest', status: 'exposed', ms: ms(4000), value: L(0.25, 0.35, 0.45) },
      ],
    },
  }),

  /* ---------- Jin Tangchi 金湯匙集團: purchasable pack; Jin-shao is the chapter 1 boss ---------- */
  c({
    id: 'jin_shao', name: 'Jin-shao', nameZh: '金少', pack: 'jintangchi', role: 'Support', row: 'back', stats: SUPPORT,
    skill: {
      name: "Daddy's Money", text: 'Shields the front row', charge: 6000, start: 0.2,
      effects: [{ kind: 'shield', to: 'allies_front', amount: L(15, 22, 30) }],
    },
    onStart: {
      text: 'The front row starts every fight shielded',
      effects: [{ kind: 'shield', to: 'allies_front', amount: L(25, 35, 50) }],
    },
  }),
  c({
    id: 'da_kuai', name: 'Da-kuai', nameZh: '大塊', pack: 'jintangchi', role: 'Tank', row: 'front',
    stats: { hp: 190, atk: 6, interval: 1500 },
    skill: {
      name: 'Human Wall', text: 'Draws enemy attacks and takes much less damage', charge: 6000, start: 0.5,
      effects: [
        { kind: 'status', to: 'self', status: 'taunt', ms: ms(3000) },
        { kind: 'status', to: 'self', status: 'guard', ms: ms(3000), value: L(0.35, 0.45, 0.55) },
      ],
    },
  }),
  c({
    id: 'vivi', name: 'Vivi', nameZh: '薇薇', pack: 'jintangchi', role: 'Support', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Company Card', text: 'Shields the back row', charge: 5000, start: 0.2,
      effects: [{ kind: 'shield', to: 'allies_back', amount: L(18, 28, 40) }],
    },
  }),
  c({
    id: 'lao_liu', name: 'Lao Liu', nameZh: '老劉', pack: 'jintangchi', role: 'Support', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Getaway Car', text: 'Revives the first fallen ally, once per fight', charge: 4000, start: 0, once: true,
      effects: [{ kind: 'revive', amount: L(0.4, 0.55, 0.7) }],
    },
  }),
  c({
    id: 'bao_zhu', name: 'Bao-zhu', nameZh: '寶珠', pack: 'jintangchi', role: 'Support', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Old Money', text: "Tops up every other ally's skill charge", charge: 6000, start: 0.3,
      effects: [{ kind: 'charge', to: 'allies_other', amount: L(0.25, 0.35, 0.5) }],
    },
  }),

  /* ---------- Tongtian 通天建設: later pack; Tian-dong is the chapter 2 boss ---------- */
  c({
    id: 'tian_dong', name: 'Tian-dong', nameZh: '田董', pack: 'tongtian', role: 'Support', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Permits', text: 'Every ally hits harder for the rest of the fight, stacking', charge: 5000, start: 0.2,
      effects: [{ kind: 'status', to: 'allies', status: 'power', ms: ms(Infinity), value: L(0.08, 0.1, 0.12), stack: true }],
    },
  }),
  c({
    id: 'secretary_lin', name: 'Secretary Lin', nameZh: '林秘書', pack: 'tongtian', role: 'Controller', row: 'back', stats: SUPPORT,
    skill: {
      name: 'Zoning Change', text: 'Stuns and hits the strongest enemy', charge: 6000, start: 0.3,
      effects: [
        { kind: 'status', to: 'enemy_strongest', status: 'stun', ms: L(1500, 2000, 2500) },
        { kind: 'damage', to: 'enemy_strongest', amount: L(8, 12, 17) },
      ],
    },
  }),
  c({
    id: 'tie_ge', name: 'Tie-ge', nameZh: '鐵哥', pack: 'tongtian', role: 'Bruiser', row: 'front', stats: BRUISER,
    skill: {
      name: 'Rebar Swing', text: 'Heavy hit that briefly stuns', charge: 5000, start: 0.3,
      effects: [
        { kind: 'damage', to: 'enemy', amount: L(24, 36, 50) },
        { kind: 'status', to: 'enemy', status: 'stun', ms: ms(800) },
      ],
    },
  }),

  /* ---------- Rivals only ---------- */
  c({
    id: 'street_punk', name: 'Street Punk', nameZh: '街頭小弟', pack: 'rivals', role: 'Grunt', row: 'front', enemyOnly: true,
    stats: { hp: 60, atk: 5, interval: 1300 },
    skill: {
      name: 'Brawl', text: 'A wild swing', charge: 6000, start: 0.2,
      effects: [{ kind: 'damage', to: 'enemy', amount: L(10, 15, 21) }],
    },
  }),
];

export const CHARACTERS: Record<string, CharacterDef> = Object.fromEntries(LIST.map((d) => [d.id, d]));

/** The balanced opening: Hai-shu leads with A-Di. */
export const BALANCED_LEADER = { leader: 'hai_shu', partner: 'a_di' } as const;
