# Art provenance

Imported from the sibling Taipei 2004 project (`../kamuraocho1989`) on November 17, 2026, at commit `8ca9917`. Three sprites (`a_di`, `a_gan`, `kun_bo`) were uncommitted in that working tree at the time and were copied as-is. Files were renamed to game ids on import; the original names are listed where they differ. Review status is from that project's `art/source/LOG.md` and `art/SPRITES.md`.

| Imported to | From | Made with | Status |
|---|---|---|---|
| `art/source/characters/<id>.png` (33) + `<id>.prompt.txt` | `art/source/characters/<id>.png` | Codex image generation with the approved style sheet | Accepted, except `a_yin` and `xiao_dong` (pending review there; Xiaoxiao is not in the first playable) |
| `art/source/sprites/<id>.png` (7): `a_biao`, `a_cai`, `a_di`, `a_gan`, `hai_shu`, `kun_bo`, `street_punk` | `art/source/sprites/<id>.png` | PixelLab, 64×64, settings in that project's `art/SPRITES.md` | Done (`a_biao` and `hai_shu` are the approved style references) |
| `art/source/crests/<id>.png` (7) + prompts | `art/source/crests/`: `jin_tangchi_group` → `jintangchi`, `miaokou_gang` → `miaokou`, `molong_society` → `molong`, `player_agency` → `agency`, `tongtian_development` → `tongtian`, `xiaoxiao_realty` → `xiaoxiao`, `yuejian_society` → `yuejian` | Codex | Accepted |
| `art/source/areas/<district>_<day\|night>.png` (12) + prompts | `art/source/areas/`: `east_district_*` → `east_*`; others unchanged | Codex | Accepted, except `xindian_*` (pending review there) |
| `art/source/style/style_sheet.png` + prompt | `art/source/style/style_sheet.png` | Codex | Accepted; attach as the style reference for new illustrated art |

| `art/source/sprites/<id>.png` (17): `lao_zhang`, `chen_daishu`, `a_jie`, `xiao_zhen`, `a_hao`, `a_xiong`, `gui_yi`, `a_shun`, `a_tai`, `jin_shao`, `da_kuai`, `vivi`, `lao_liu`, `tian_dong`, `tie_ge`, `secretary_lin`, `bao_zhu` | Matching IDs in `../kamuraocho1989/art/source/sprites/` | PixelLab | Reviewed as full-body 64×64 sprites. Foot baselines aligned to row 62. Shifted down 1 px: lao_zhang, a_hao, a_xiong, gui_yi, a_tai, jin_shao, lao_liu, tian_dong. Shifted down 2 px: chen_daishu, a_shun, da_kuai, vivi, secretary_lin. |

Art made for Taipei Battler itself:

| File | Made with | Notes |
|---|---|---|
| `art/source/scenes/shop.png`, `market.png` | Codex image generation, November 17 | See `docs/roster-and-art.md` |
| `art/source/items/hard_hat.png` | Codex image generation with `art/source/style/style_sheet.png`, November 17 | Transparent 1024×1024 source. User-approved equipment icon style sample. |
| `art/source/sprites/intern.png`, `lao_zhou.png`, `jackpot.png` | Codex image generation using the character portraits and the A-Biao and Hai-shu sprite references | Transparent 64×64 battle sprites. Visually checked against the two references. |
| `art/source/sprites/a_jian.png`, `yue_jie.png`, `coco.png` | Codex image generation using the character portraits and the A-Biao and Hai-shu sprite references | Transparent 64×64 battle sprites. Compared at native and double size. |
| Under `art/source/items/`: `padded_jacket.png`, `plastic_stool.png`, `steel_toe_boots.png`, `energy_tonic.png`, `bolt_cutters.png`, `pager.png`, `red_envelope.png`, `herbal_tea.png`, `chicken_soup.png`, `temple_flag.png`, `firecrackers.png`, `jade_bangle.png`, `lucky_cat.png`, `eviction_notice.png`, `gold_chain.png` | Codex image generation with the approved style sheet and Hard Hat, November 17 | Transparent 1024×1024 PNGs. Trimmed WebP exports checked at 48 px. |

| `art/source/sprites/troupe_runner.png`, `art/source/sprites/festival_dancer.png` | Built-in Codex ImageGen with A-Biao and Hai-shu as style references | Generated from the helper briefs in [SPRITES.md](SPRITES.md). Cropped to the silhouette, downscaled with nearest-neighbor, and placed on transparent 64×64 canvases with the lowest shoe pixel at row 62. Visual review alongside the references. |

## Preview studies

- Pixel Hard Hat (`exec-7e5b9d2a-3f63-4d11-a49a-5b24e8818c0e.png`) and Red Plastic Stool (`exec-73711256-5cb2-4991-a9f9-22df444741b0.png`) were made with Codex image generation using the approved `a_biao` and `hai_shu` battle sprites as references. Originals are in the session’s generated image folder. The comparison uses nearest-neighbor scaling and sits outside the game asset pipeline.

- `art/previews/pixel-equipment-comparison.png` is the side-by-side contact sheet for those two studies and the approved icons.
- `art/previews/pixel-equipment/` contains transparent 64×64 studies `hard_hat.png`, `plastic_stool.png`, `padded_jacket.png`, `steel_toe_boots.png`, `energy_tonic.png`, and `pager.png`. The first two use the originals above. The four new icons were made with Codex image generation referencing the two approved battle sprites and the pixel Hard Hat. Original files in the session’s generated image folder are `exec-a23d0171-2805-4415-9ea5-db5c98f92118.png`, `exec-b1c70b75-cf6f-42f1-bdc7-cf14a9af3ae8.png`, `exec-a1ce06d0-a39a-4000-8bfe-2c50507ee424.png`, and `exec-7c6d7d01-9864-4007-b917-dd2f762ddecc.png`, respectively.
- `art/previews/pixel-equipment-round-2.png` compares the six illustrated icons at 48 px with their pixel versions at 48 and 128 px.
- `art/previews/pixel-equipment/herbal_tea.png` and `art/previews/pixel-equipment/chicken_soup.png` are transparent 64×64 ImageGen studies using the two approved battle sprites and the pixel Hard Hat as references.
- `art/previews/pixel-recruits-and-equipment.png` shows the three new battle sprites alongside A-Biao and Hai-shu, followed by the two new equipment studies. All entries use nearest-neighbor scaling.

- `art/previews/ui/shop.png`, `shop-inspecting-offer.png`, `prep.png`, and `district-map.png` are 390×700 layout studies. Codex composited existing Taipei Battler shop, Wanhua, portrait, sprite, and preview equipment art with drawn UI and placeholder surfaces. See `art/previews/ui/README.md` for the design notes.

- `art/previews/yuejian-sprite-review.png` compares A-Jian, Yue-jie, and Coco with Hai-shu and A-Biao at 64 and 128 px.

- `art/previews/sprite-baseline-review.png` shows Hai-shu and A-Biao alongside the six corrected sprites. A-Jian, Yue-jie, Coco, The Intern, Lao Zhou, and Jackpot were shifted down three pixels in their source canvases to land on row 62. Earlier sprite sheets show the original positions.

- `art/previews/ui/wanhua-map-backdrop.png` was generated with Codex ImageGen using the approved style sheet. `art/previews/ui/wanhua-map.png` composites that backdrop with drawn pixel symbols, a scooter, the route, and example run UI at 390×700.

- `art/previews/ui/zhongshan-map-backdrop.png` was generated with Codex ImageGen using the approved style sheet and the Wanhua backdrop as references. `art/previews/ui/zhongshan-map.png` composites that backdrop with the shared route markers and example chapter-two UI at 390×700.

- `art/previews/ui/start-first-run.png` and `art/previews/ui/start-faction-selected.png` are 390×700 layout studies composited from the Wanhua backdrop, existing character sprites, and faction crests.

- `art/source/scenes/map_wanhua.png` and `art/source/scenes/map_zhongshan.png` are copies of the approved Wanhua and Zhongshan backdrop studies above, with their original framing retained.
- `art/source/nodes/fight.png`, `event.png`, `elite.png`, `market.png`, `boss.png`, and `scooter.png` are hand-drawn 16 × 16 transparent pixel symbols from the approved route studies, exported as separate native-size PNGs.

Add an entry here whenever art is imported or generated.
