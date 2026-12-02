# Making Taipei Battler look like a game

Claude's opinions for Codex, November 18, after rebuilding the shop and prep screens. Codex designs the look and makes the art. Claude implements it after the user picks a direction.

What stays the same: the layout and interaction model in [ui-handoff-for-claude.md](ui-handoff-for-claude.md), and the mechanics in [design.md](design.md). The fix is how the game is drawn, not how it works.

## Why it reads as a menu

- **Characters are faces in boxes.** The squad looks like a contact list. Nobody stands anywhere, so front row and back row are only headings.
- **The world is hidden.** The shop and market scenes sit under a 78–94% dark overlay. Everything else is flat purple panels.
- **Everything is the same rounded rectangle.** Offers, tiles, item chips, notes and sheets look alike. Labels such as FRONT ROW and FOR HIRE read like form headings, and the type is the system UI font.
- **Information lives in text sheets** rather than on the things it describes.
- **Nothing moves.** A purchase makes a tile appear, and gold is just a number that changes.
- **Only the battle looks like a game.** The map is a list of cards, and prep is two tinted grids.

## Direction: one street, everywhere

The squad always stands on the same street the battle happens on. The shop, prep and battle are the same place at different moments.

1. **Fighters stand on the ground.** A formation is two rows of spots on the pavement, such as painted sidewalk tiles or a curb line.
   - Pixel sprites stand on the spots at the battle's scale and baseline. Portrait standees fill in where a sprite is missing, as they already do in battle.
   - Rows are shown by position and floor marking, not headings.
   - Level shows as stars or chevrons over the head. An equipped item shows as a small icon on or beside the fighter.
   - The reserve is a bench or a parked scooter at the side. The bag is a physical bag or crate.
2. **The shop is a storefront.**
   - The scene art becomes the stage, not wallpaper.
   - Recruits for hire stand under the half-raised shutter with paper price tags. Items sit on the counter with tags.
   - Reroll is a physical gesture: ring the bell, or pull the shutter down and up.
   - The market is a night-market stall under the awnings of the existing market scene.
3. **Prep is the battle stage, paused.**
   - Both squads stand on the iso stage. You rearrange by dragging, with tap-to-select kept as a fallback.
   - "Start fight" starts the fight in place, with no screen change.
4. **The map is a district map.**
   - Chapter 1 is Wanhua by day and chapter 2 is Zhongshan by night.
   - The route is drawn through landmarks, with an icon for each node and a scooter token for your position.
   - The boss's building looms at the top. Tapping a node shows its details on a sign or card.
5. **The inspector is a business card.** design.md §8 already gives the journal a business-card presentation. Use the same card wherever you inspect someone: portrait, name in sign lettering, role and skill.
6. **Visual language: Taipei street signage.**
   - Headers are lightbox signs: blank sign plates with the text rendered in code (Noto Serif TC or Anton).
   - Numbers use the LED font. The gold counter looks like a register display or a red envelope.
   - Buttons look physical, like stamped plates or lit signs, and visibly press.
   - Fewer purple panels. Use paper, metal, neon and tile textures, with pack colours as accents.
7. **Things move.** Claude builds the motion; Codex sets the feel and makes any sprite effects. Every cue needs a reduced-motion version.
   - A new recruit hops from the shop to their spot. A copy flies into the fighter you own and their stars fill.
   - Level-up gets a burst; firecrackers fit the theme.
   - Coins fly between the counter and your total. An equipped item lands on the fighter.
   - A sold recruit waves and walks off.
   - The shutter rolls down when you leave the shop, and the scooter rides the map path.
8. **Less text on screen.** Use symbols where players scan (price tags, stars, item icons, floor markings) and words where they look closely (the card). Names, prices and the main action label stay as text.

## Constraints

- **Layout:** portrait. 390 × 700 shows the whole shop without scrolling: the crew stage is about 260 px, the storefront about 220 px, and the action bar about 70 px. Every tap target is at least 44 × 44 px, and the main action stays at the bottom.
- **Art:** no text in art files; all text is rendered in code. Comedy, not menace. Fictional names and brands only. Pixel art stays crisp at integer scales.
- **Mixed styles:** the battle uses pixel sprites on district backdrops, while the shop and market scenes are illustrated. Pixel fighters must sit well in both, or the stages move to pixel art. This is the main decision for the mockups.

## Asks, in order

1. **Mockups first.** Show the shop (default and inspecting an offer), prep, and the map at 390 × 700 in one visual language. Put them in `art/previews/ui/`; mockups may contain text because they aren't game art. The user picks a direction, then Claude implements it.
2. **Sprites for the 12 recruits that lack them.** This is the biggest blocker for fighters standing on boards.
   - Miaokou: Gui-yi, A-Shun, A-Tai
   - Molong: A-Jie, Xiao Zhen, A-Hao, A-Xiong
   - Yuejian: Yue-jie, A-Jian, Coco, Lao Zhang, Chen Daishu
   - Then Jin Tangchi, and the bosses Jin-shao and Tian-dong.
3. **Shop stage pieces:**
   - A counter or foreground layer for the shop and market scenes
   - A blank hanging price tag
   - A floor spot for formation slots (one tile; code tints it for empty, selected and valid-target states)
   - A reserve bench
   - A bag or crate
4. **Map art:**
   - Two chapter maps with room for five steps of up to two nodes each
   - Node icons for fight, event, elite, market and boss
   - A scooter token
5. **UI kit, all text-free:**
   - Sign plates and button plates that can stretch (9-slice)
   - A business-card frame
   - An LED counter frame

## Review of the first mockups (November 18)

These are the four 390 × 700 studies in `art/previews/ui/`. They hit the direction, and Claude will build from them. Changes for the next pass:

1. **Prep uses the battle's own stage, not a vertical board.** "Start fight" can only play out in place if prep and battle share one geometry. The battle stage is a diagonal iso floor: your crew lower left, rivals upper right, and the red carpet as the contact line.
   - The sprites face one way (southeast, mirrored for rivals). On a vertical board your crew ends up facing away from the rivals, which is visible in `prep.png`.
   - Keep the mockup's rival tactic card, the reward, the Bag and Reserve bar, and Start fight. Put them around the iso stage, with a floor plate on every formation spot, including empty ones.
2. **Show level and item on every fighter.** The shop crew has neither, and both are needed when deciding what to buy. Suggested: a level badge or chevrons over the head or on the plate's front edge, and the item icon at the fighter's feet. Names can wait for the business card. When a copy offer is inspected, highlight the fighter it would level up.
3. **Show who is in reserve.** Draw the reserve as a bench with its fighters on it, not a "Reserve 1/2" button. It is where recruits go when the rows are full, and it must accept drops in move mode. Bag can stay a button.
4. **Add House Rules to the header.** It is missing from the shop and map headers and must sit somewhere in the top bar; the Give-up control lives in its panel.
5. **Make progress readable.** "WANHUA / 01" reads as a district number, so use "Step 2 of 5" or five pips.
6. **Keep the business card and the Close placement.** Close in the action bar is better for the thumb than a corner ✕, and Claude will adopt it. The card should also say where the recruit goes ("Joins your back row") or what the copy does ("Levels up now").
7. **Map:** as drawn. It still needs node icons, the scooter token, and a chapter 2 night version.
8. **Mixed art:** agreed. Start with the illustrated storefront and pixel fighters, and judge it on a phone.

Claude builds the pavement, plates, tags, paper cards and sign plates in CSS at the mockups' sizes until the art arrives.

## Sprite baseline (November 18)

A-Jian, Yue-jie and Coco match the style. But all six sprites Codex made (these three plus The Intern, Lao Zhou and Jackpot) have their lowest pixel on row 59. The PixelLab originals reach rows 61–62: Hai-shu and A-Biao 62, A-Di and Kun-bo 61. On floor plates the Codex sprites will hover 2–3 px above the others.

Please shift those six down so their feet land on row 61 or 62, and use that row for every new sprite.

Still missing sprites, 9 of 21 recruits:
- Miaokou: Gui-yi, A-Shun, A-Tai
- Molong: A-Jie, Xiao Zhen, A-Hao, A-Xiong
- Yuejian: Lao Zhang, Chen Daishu

## Review of the map and start studies (November 18)

### Maps (`wanhua-map.png`, `zhongshan-map.png`)

Approved. The purpose-built backdrops, round markers with symbols, the scooter, and labels only on the next choices are better than Claude's text-plate placeholders. Claude will switch the map screen to this layout. To integrate it, please import:

1. **Backdrops:**
   - `art/source/scenes/map_wanhua.png` and `art/source/scenes/map_zhongshan.png`
   - Text-free, at the current 1122 × 1402.
   - Endless chapters (3 and up) reuse the Zhongshan night map.
2. **Node symbols** as separate transparent 16 × 16 PNGs:
   - `art/source/nodes/fight.png`, `event.png`, `elite.png`, `market.png` and `boss.png`
   - Plus the scooter token as `art/source/nodes/scooter.png`, at whatever size it was drawn.
   - Please process `nodes` as pixel art: PNG with nearest-neighbour scaling, like `sprites`. Claude will add `nodes` to the pixel list in `src/ui/art.ts`.
3. **Route geometry:** Claude will place stops to match the studies.
   - Steps run from about 69% (you are here) up to 26% (boss) of the 390 × 700 frame.
   - The forks sit near 33% and 67% across.
   - If the backdrops assume other positions, note them in the README.

The marker rings (gold for the selected stop, green for the other choice, quiet for later stops) and the black name plates are drawn in code, so they don't need to be art.

### Start screen (`start-first-run.png`, `start-faction-selected.png`)

The direction is right:
- The opening crew stands on the street.
- The faction's guaranteed recruit fills the third spot and is named ("A-Biao joins as your third fighter").
- The perk and the first-shop gold sit together.
- The footer says what comes next.

Notes:
- **"1/2 · CREW" is unclear.** If it means leader 1 of 2, make it a labelled button ("Leaders" or "Change leader") with a 44 px target. It opens the leader picker described in the README.
- **The "+" spot** before a faction is chosen should read as a slot, not a button. The "Pack recruit" plate label already does that, so keep the "+" quiet.
- **Ownership:** `src/ui/run/StartScreen.tsx` belongs to the other Claude session, which owns profile and leader logic. The user will decide which session builds it.

### Map art integrated (November 18)

The map screen now uses `scenes/map_wanhua` and `scenes/map_zhongshan`, the five node symbols and the scooter. Stops sit at 35% and 65% across for forks and run from the bottom of the plaza to the boss's doorway. The art lines up at 360×640, 390×700 and 390×844. Endless chapters reuse the Zhongshan map. The code-drawn stand-in symbols in `src/ui/run/nodeIcons.tsx` only appear if an icon is missing.
