# Equipment icons

Sixteen item icons for the shop, the equipment bag and the battle inspector, then twelve team-modifier icons. Both lists are settled (`docs/design.md` §4 and §7, `src/game/content/items.ts` and `modifiers.ts`). Map-node icons come later.

## Spec

- Generate at 1024×1024, **transparent PNG**, one object centred with about 8% margin. Save to `art/source/items/<id>.png`; `npm run art` trims the margin and makes 256 px WebP.
- Attach `art/source/style/style_sheet.png` as the style reference and use the shared style block from `../kamuraocho1989/art/BRIEF.md` §2.
- Add to every prompt: *Small game item icon of a single object. Cute miniature view from a 3/4 top-down angle, as if seen from the south-east, with the same camera angle for every icon. Chunky simplified shapes, thick dark outlines, flat cel shading, a few large details instead of many small ones. It must still read clearly at 48 pixels wide. Transparent background, no ground shadow, no scenery, no border, no white sticker outline.*
- **Reads at 48 px:** one clear silhouette, 2–4 main colours.
- **No text anywhere:** no characters, letters, numbers or logos, including on paper, labels and envelopes. Where real objects carry print, show blank panels or abstract squiggle lines.
- Comedic props only; no weapons. Specials can carry a little extra sparkle or a gold rim, but no frames: the game adds rarity styling in code.
- Log each file in `art/PROVENANCE.md` and set its status below.

## Queue

| # | id | Item | Description | Status |
|---|---|---|---|---|
| 1 | hard_hat | Hard Hat | a scuffed yellow construction hard hat | approved style sample |
| 2 | padded_jacket | Padded Jacket | a puffy quilted winter jacket in navy blue, zipped up | done |
| 3 | plastic_stool | Red Plastic Stool | a classic red plastic stool of the kind used at night-market stalls | done |
| 4 | steel_toe_boots | Steel-Toe Boots | a pair of heavy brown work boots with a glint of steel at the toes | done |
| 5 | energy_tonic | Energy Tonic | a small brown glass tonic bottle with a blank cream label and a gold cap | done |
| 6 | bolt_cutters | Bolt Cutters | long red-handled bolt cutters, jaws slightly open | done |
| 7 | pager | Pager | a black 1990s pager with a small green-lit blank screen and a belt clip | done |
| 8 | red_envelope | Red Envelope | a plain red envelope with a simple gold border pattern and no characters, a corner of a banknote-shaped blank paper peeking out | done |
| 9 | herbal_tea | Herbal Tea | a steaming clay cup of dark herbal tea on a small saucer | done |
| 10 | chicken_soup | Chicken Soup | a steaming bowl of chicken soup with a porcelain spoon | done |
| 11 | temple_flag | Temple Flag | a small blank triangular temple procession flag on a pole, red with a yellow scalloped edge | done |
| 12 | firecrackers | Firecrackers | a looped string of small red firecrackers with a short lit fuse sparking | done |
| 13 | jade_bangle | Jade Bangle *(special)* | a glossy green jade bangle with a soft glow | done |
| 14 | lucky_cat | Lucky Cat *(special)* | a white beckoning lucky cat figurine with a raised paw and a blank gold coin | done |
| 15 | eviction_notice | Eviction Notice *(special)* | a sheet of paper covered in illegible squiggle lines with a big red circular seal stamp mark, curling at one corner | done |
| 16 | gold_chain | Gold Chain *(special)* | a thick, flashy gold chain necklace, coiled | done |

The user approved `hard_hat` as the style sample. All 16 exports were visually checked at 48 px on light and dark backgrounds.

## Team-modifier icons

Same spec and style as the items so the two sets sit together, saved to `art/source/mods/<id>.png` (`npm run art` treats `mods` like `items`). Start these after the item set is approved. Until they exist the game shows pack crests.

| # | id | Modifier | Description | Status |
|---|---|---|---|---|
| 1 | scooter_barricade | Scooter Barricade | a small scooter parked sideways behind a red-and-white striped traffic barrier | todo |
| 2 | rain_ponchos | Rain Ponchos | a bright yellow plastic rain poncho, hood up, as if hanging on an invisible hook | todo |
| 3 | back_door | Back Door | a weathered green metal back door, slightly ajar, with warm light spilling out | todo |
| 4 | rooftop_spotter | Rooftop Spotter | a pair of chunky black binoculars | todo |
| 5 | morning_tai_chi | Morning Tai Chi | an open red folding tai chi fan with plain gold edges | todo |
| 6 | late_night_coffee | Late-Night Coffee | a tall can of iced coffee with a blank label and condensation droplets | todo |
| 7 | early_bird_special | Early Bird Special | a classic red twin-bell alarm clock with a blank face and no numerals | todo |
| 8 | temple_fair | Temple Fair | a round red paper lantern with a yellow tassel, plain with no characters | todo |
| 9 | sworn_brothers | Sworn Brothers | two fists bumping, with a small burst of sparkle where they meet | todo |
| 10 | overtime_pay | Overtime Pay | a round office wall clock with no numerals, hands near midnight, a small crescent moon beside it | todo |
| 11 | side_hustle | Side Hustle | a small open tin cash box with a few blank gold coins and folded blank bills | todo |
| 12 | regulars_discount | Regulars' Discount | a small paper loyalty card with a row of red circle stamps and one empty circle | todo |
