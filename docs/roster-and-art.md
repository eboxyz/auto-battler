# Roster and art inventory

> **Update, November 17 (Claude):** the gameplay roster is now confirmed in [design.md](design.md) §7, and the art listed below has been imported (see [art/PROVENANCE.md](../art/PROVENANCE.md)). The battle-sprite queue, in priority order, is in [art/SPRITES.md](../art/SPRITES.md). The rest of this file is the original inventory, kept for reference.

Checked against the sibling Taipei 2004 project, `../kamuraocho1989`, on November 17, 2026. Source HEAD at inspection was `8ca9917`. This inventory records existing identities and available art. [Design](design.md) governs Taipei Battler’s roster and gameplay decisions.

## Starting lineup and faction packs

All characters below have processed portraits. Use the source ID to look up `public/art/characters/<id>.webp` for portraits and `public/art/sprites/<id>.png` for sprites. The fallback is the portrait standee described in the design.

- **Opening crew.** Hai-shu `hai_shu` and A-Di `a_di` both have sprites.
- **Other agency characters.** A-Cai `a_cai` has a sprite. The Intern `intern` uses a portrait standee. Both are candidates for the core roster.
- **Miaokou.** Kun-bo `kun_bo` and A-Biao `a_biao` have sprites. Gui-yi `gui_yi` and A-Shun `a_shun` use portrait standees. Four existing recruits, one short of five.
- **Molong.** A-Gan `a_gan` and Street Punk `street_punk` have sprites. A-Jie `a_jie`, Xiao Zhen `xiao_zhen`, and A-Hao `a_hao` use portrait standees. Five existing recruits if Street Punk is recruitable, four if reserved for generic enemies or helpers.
- **Yuejian.** Yue-jie `yue_jie`, A-Jian `a_jian`, and Coco `coco` all use portrait standees. Three existing recruits, two short of five.

For a five-recruit target, filling out the three packs would need three additional assignments, or four if Street Punk stays outside shops. The design says *around* five per pack. Keep those assignments open until Claude confirms the gameplay roster. The existing portraits cover every named recruit for a first build using standees.

## Additional roster candidates

All of these have processed portraits and use portrait standees for battle.

- **Independents.** Bao-zhu `bao_zhu`, A-Tai `a_tai`, Jackpot `jackpot`, Chen Daishu `chen_daishu`, Lao Zhang `lao_zhang`, A-Xiong `a_xiong`, and Lao Zhou `lao_zhou`.
- **Jin Tangchi.** Jin-shao `jin_shao`, Da-kuai `da_kuai`, Vivi `vivi`, and Lao Liu `lao_liu`.
- **Tongtian.** Tian-dong `tian_dong`, Secretary Lin `secretary_lin`, and Tie-ge `tie_ge`.
- **Xiaoxiao.** Qiao-lin `xiaoxiao_agent`, A-Yin `a_yin`, and Xiao-dong `xiao_dong`. Qiao-lin’s file uses `xiaoxiao_agent` as the ID.

## Reusable art and source paths

Paths here are relative to `../kamuraocho1989`.

- `src/game/content/characters.ts` defines character IDs, English and Chinese names, original faction assignments, visual references, and source skill descriptions. `src/game/content/areas.ts` defines faction names and colors.
- `public/art/crests/<id>.webp` has seven crests, covering Agency, all three starting factions, and all three later-pack candidates. IDs are `agency`, `miaokou`, `molong`, `yuejian`, `jintangchi`, `tongtian`, and `xiaoxiao`.
- `public/art/areas_px/<district>_<time>.png` has day and night pixel backdrops for `wanhua`, `ximending`, `zhongshan`, `xinyi`, `east`, and `xindian`. `public/art/areas/` has illustrated WebP versions under the same IDs. `public/art/map/` and `public/art/events/` have supplemental art to review once routes and events are selected.
- `src/ui/battle/IsoStage.tsx` and `src/ui/battle/iso.css` contain the sprite and standee presentation. `src/ui/battlePlayback.ts` contains playback logic. `src/ui/art.ts` resolves files via `src/generated/art-manifest.json`, which is built by `scripts/process-art.mjs` from the source art.
- `art/SPRITES.md` records the original sprite style and per-character briefs. The existing files are 64×64 transparent pixel sprites facing southeast. The log records failed framing attempts for Gui-yi and Xiao Zhen. Both remain standees in this inventory.

When copying approved art into Taipei Battler, record the original relative path and source revision with the imported files. Verify selected images against the design’s text-free art requirement before using them in the UI. Crest availability in this inventory refers to file presence.

## Art to queue after the gameplay roster is set

### Shop and market backgrounds

Two new ImageGen backgrounds are available in Taipei Battler. The editable source PNGs are in `art/source/scenes/`. `npm run art` produces 900×1600 WebP files and registers them under `scenes` in the art manifest.

- `public/art/scenes/shop.webp` shows the regular shop under cool fluorescent light, with a half-raised shutter opening onto a rainy street.
- `public/art/scenes/market.webp` shows the special market under warm bulbs and canvas awnings.

Anchor the backgrounds at the top when using cover sizing. The lower part of each image has space for cards and controls. Check text contrast over the brighter lights once the screens are wired up.

### Battle sprites

Prioritize a confirmed boss or repeatedly seen enemy first. Yuejian has no sprite coverage, so its most visible confirmed character is a useful first candidate. Give Gui-yi and Xiao Zhen full-body briefs if they enter the queue, based on the framing misses above. Recheck the sibling repository before generating any replacement because its sprite work is ongoing.
