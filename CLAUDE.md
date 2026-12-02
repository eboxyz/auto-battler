# Taipei Battler

A phone-first, solo roguelike autobattler using the characters and art of Taipei 2004 (`../kamuraocho1989`, which stays untouched).

## Before you work
- **`docs/design.md` is the source of truth.** Read the sections you're touching. Don't re-propose settled decisions without a concrete problem.
- **`docs/rounds.md`** covers the second mode, "Build a monster" (12 rounds, TFT-like), being tried against the original run that `design.md` describes.
- **`docs/look-and-feel.md`** is the animation plan: pixel art, in batches, with a brief for Codex. The batches are proposed, not approved.
- **`docs/plan.md`** tracks the build steps and their status.
- **Design discussions:** one section at a time, recommendations plus a few questions. Don't recap what the user just decided. Build only when the user says go.
- **Git:** read-only commands only. The user commits.

## Hard rules
- **Free tiers only.**
- **Mobile first:** portrait layout, 44px minimum tap targets, primary actions near the bottom.
- **Language:** English conveys everything. Pinyin names and decorative Chinese may stay.
- **Fictional names only.** Search any new name for collisions before using it.
- **No text in art files.** All text is rendered in code.

## Tech
- TypeScript, Vite, React, Vitest. `npm run dev | test | build | sim | sim:runs | sim:plans | sim:rounds | art`.
- Combat is deterministic with no randomness (`src/game/battle/engine.ts`). Check balance changes with `npm run sim` and keep `npm test` green.
- Content (characters, helpers, items, modifiers, factions, plans, leaders, packs, encounters) lives in `src/game/content/` keyed by id; art is looked up by the same id via `src/ui/art.ts`.
- The run loop is a pure reducer in `src/game/run/` (seeded named streams, plain-JSON state); screens are in `src/ui/run/`.
- Saves are local, versioned and migrated (`src/game/profile/save.ts`), with the profile separate from the active run. When a saved shape changes, bump its version and add a migration step with a test.

## Art
- **Codex generates and imports art** (see `AGENTS.md`). Claude builds the game and doesn't generate art.
- Sources: `art/source/<category>/<id>.png` → `npm run art` → `public/art/` + `src/generated/art-manifest.json`. Missing art shows a placeholder.
- Record every imported or generated file in `art/PROVENANCE.md`.
