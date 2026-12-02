# Taipei Battler: notes for Codex

You handle asset generation for this game. Claude builds the game code.

## Scope
- Write art to `art/source/<category>/<id>.png`, named by the game id. Categories: `characters`, `sprites`, `crests`, `areas`, `scenes`, `items`, `mods`, `nodes`.
- You may add or adjust processing rules in `scripts/process-art.mjs` for art categories, then run `npm run art`.
- Record every file you import or generate in `art/PROVENANCE.md`.
- Don't edit game code in `src/` or the design docs unless the user asks. Inventory or art notes in `docs/roster-and-art.md` are yours.
- Never modify the sibling project `../kamuraocho1989`; copy from it instead.

## What to make
- **Battle sprites:** `art/SPRITES.md` has the spec, the approved references and the priority queue. Check the sibling project for already-finished sprites before generating.
- **Illustrated art** (portraits, scenes, crests, banners): attach `art/source/style/style_sheet.png` as the style reference. The shared style block and palette are in `../kamuraocho1989/art/BRIEF.md` §2.
- **Equipment and team-modifier icons:** `art/ICONS.md` has the spec and both queues (settled November 17). Map-node icons wait for the map screen.

## Rules
- No text, letters, numbers, logos, watermarks or frames in any art. The game renders all text.
- Comedy, not menace: likeable characters, comedic props only, no guns, knives or blood.
- Fictional only: no real brands, gangs or people.
- Mobile-first: art is seen small on a phone, so keep silhouettes and focal points clear.
