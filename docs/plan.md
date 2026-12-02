# Implementation plan

The first playable described in [design.md](design.md) §9, built in six steps. Each step ends in something checkable. Codex handles asset generation (see [AGENTS.md](../AGENTS.md)); Claude builds the game.

| # | Step | Status |
|---|---|---|
| 1 | Scaffold and asset import | Done (Nov 17) |
| 2 | Combat engine, tests and balance sim | Done, first pass (Nov 17) |
| 3 | Battle screen | Done (Nov 17) |
| 4 | Run loop | Done (Nov 17), playtest fixes Nov 18 |
| 5 | Saves and progression | Done (Nov 18), pending your playtest |
| 6 | First-run teaching and phone polish | — |
| 7 | Endless mode and online leaderboard | Endless done (Nov 18); leaderboard next, on Vercel |

## 1. Scaffold and asset import

Vite + React + TypeScript, Vitest, tsx. Portraits (33), sprites (7), crests (7), district banners (12) and the style sheet copied from Taipei 2004 with provenance in [art/PROVENANCE.md](../art/PROVENANCE.md). `npm run art` processes `art/source/` into `public/art/` and the manifest. The app is a placeholder roster browser.

## 2. Combat engine, tests and sim

- `src/game/battle/engine.ts`: deterministic, integer-millisecond ticks, row-only targeting, composable skill effects, shared helper spaces with a ready queue, overtime and timeout. Items and team modifiers apply as stat mods; rule-bending modifiers add side-wide rules (helper spaces, a trigger when an ally falls, overtime bonuses).
- `src/game/content/`: characters (all kits rewritten), helpers, items, team modifiers, packs and draft encounters.
- `npm test`: determinism, input-order independence, targeting and ties, taunt, helper cap and arbitration, overtime, timeout, revive, item hooks, content rules (first skill ≤ 5 s, first summon ≤ 3 s, opening fight safe).
- `npm run sim`: every 3-recruit squad around Hai-shu and A-Di at stage-typical levels, against each draft encounter. Reports win rate, duration quantiles, overtime share and time of the first knockout. `--chars` adds per-character impact, `--items` and `--mods` the equipment and modifier checks.

First-pass results (no equipment, so conservative): opening 7.5 s and safe; chapter 1 standards 100% wins in 5–14 s; win rates fall with depth to 35–59% against Tian-dong. With overtime moved to 20 s, 30–60% of late fights reach it (was 90–100%), but Jin-shao and shield fights run long (medians 24–29 s, up to 45% timeouts for weak squads). The character spread is about −23 to +19 points: front-row bodies and summoners strong, back-row healers and controllers weak, independent of overtime. Balance continues with the content list.

Items (settled Nov 17): `npm run sim -- --items` puts each item on whichever recruit wins with it across a sample of late fights. Regular items gain +2 to +19 points over no item, specials +14 to +20. The sim prints the gain per encounter theme. Counters work in their themes (Firecrackers +22 vs swarms, Red Plastic Stool +19 vs back-row pressure, Bolt Cutters takes shield fights from 93% to 100%). Bolt Cutters became a whole-shield strip on normal attacks, since a damage multiplier stayed weak. Temple Flag is weak in this measure because it only helps a summoner. Shield fights are long rather than dangerous (up to 22% timeouts in Expense Account); revisit when encounters are placed on nodes.

Team modifiers (settled Nov 17): `npm run sim -- --mods` applies each to the whole squad on the same sample. Ten of the twelve are battle modifiers, and nine of those gain +12 to +15 points, about one regular item. Temple Fair gains +8 on squads with a summoner, close to the best any modifier manages there, since those squads already win 91%. The third helper space itself adds almost nothing, because two helpers are rarely alive at once. Overtime Pay gained only +2 as a bonus from 20 s (even +100% damage gained +6, since losses are decided before 20 s), so its damage now starts at 10 s: +30%, gaining +14. Elites carry a fixed modifier: Velvet Rope (Back Door) wins 97/79/69% by pack against the chapter 1 standards' 100% and Jin-shao's 96/59/64%; Site Inspection (Rooftop Spotter) wins 90/85/63% against Tian-dong's 58/62/36%.

Yuejian pass (Nov 17): a scratch harness held rival kits fixed and measured pack win rates under kit variants. Moving Lao Zhang to the front row with sturdier stats was the only change that mattered: Yuejian went from 69% to 77%, level with Molong's 76%. Changes that didn't help: exposing the normal-attack target instead of the strongest enemy, bigger heals, and more health for back-row supports. Trimming A-Biao, A-Shun or A-Tai's numbers didn't dent Miaokou either. Its lead comes from front-row bodies. Night Shift and Site Inspection swapped their back-row Lao Zhang for Yue-jie to keep their difficulty.

## 3. Battle screen

Adapted from Taipei 2004’s stage (`src/ui/battle/`): two rows per side, stage zoomed 1.2× for phones, helpers dropping into the front row tinted in their summoner’s pack colour, level badges, health, shield and charge bars on both sides, small numbers for normal hits and larger ones for skills, an overtime banner. 1×/2× speed is remembered per device (4× in dev builds). Tapping any fighter pauses and opens an inspector with live stats, statuses, item and skill text generated from the effect data (`src/game/content/describe.ts`). Results: a brief win summary, or a defeat screen with the encounter’s mechanic and an optional damage/healing/shield breakdown; helpers’ damage counts toward their summoner. Playback pauses while the tab is hidden and can never change the outcome (tested). Missing sprites use portrait standees.

The app’s battle lab picks a preset squad and any draft encounter; in dev, `?fight=<preset>/<encounter>` (e.g. `?fight=miaokou/c1_swarm`) opens a fight directly. Checked at 390 px in headless Chrome: playback, inspect pausing, speed, win and loss screens, no console errors.

## 4. Run loop: done (November 17), pending your playtest

- **Run logic** (`src/game/run/`, no UI):
  - `run.ts` is a reducer, `act(run, action)`. The run state is plain JSON; every random draw comes from a named seeded stream (`rng.ts`), so no generator state is saved.
  - `map.ts` builds the fixed chapter shape. `shop.ts` handles the shop and market pack street, `squad.ts` copies, levels, slots, selling and equipment, and `events.ts` the eight events with lucky versions.
  - Modifier offers, the second-pack choice, "next fight" effects and results are covered as well.
- **Screens** (`src/ui/run/`): start (leader and first pack), house-rule picks, map, prep (rival squad plus formation and equipment), battle, shop and market, event, second pack, results.
  - The squad board (tap a recruit, then Move or Equip) is shared by the shop and prep.
  - Selection details dock above the primary button.
  - Team modifiers appear as "house rules" in the UI.
- **Tests:** `npm test` has 30 run tests. They cover map shape, determinism, the first-shop guarantee, offer distinctness and the owned bias, levels, the full-squad block, selling, the five-deployed rule, rerolls, the market, rewards by kind, the chapter 1 boss → modifier → pack → chapter 2 sequence, victory and defeat, every event, "next fight" effects, and whole runs on 90 seeds.
- **Whole-run bot:** `npm run sim:runs` plays complete runs with real battles (`--events` breaks event routes down by event). It found a real bug: a "next fight" effect with one bonus left unset made the engine add `undefined` and break that fight (no skills, or NaN health). The engine now skips undefined bonuses (tested).
- **Bot results** (60 seeds per pack and route): Miaokou wins 92–100%, Molong 60–68%, Yuejian 67–77%.
  - The event route roughly matches the fight route, and lucky events push runs up.
  - Elite and market routes come out about even: the elite kills 28–38% of Molong and Yuejian runs, while the market route dies more often at the chapter 1 boss.
  - By the final boss the bot averages about two level-3 recruits, more than "level 3 is a deliberate investment" suggests. Revisit the economy after real play.
- **Checked** at 390 px in headless Chrome: every screen, plus a tapped-through run (buy, equip, move, map, prep, fight, results) with no console errors.
- **Dev:** `?run=<seed>/<pack>/<stop>` jumps into a run (stops: `start`, `map`, `prep`, `shop`, `event`, `market`, `mod`, `pack`, `over`; `&gold=N`). The start screen links to the battle lab and roster.
- **Not yet:** first-run teaching, and shop offers that change as the run goes on.

**Playtest fix (Nov 18):** three runs died at node 2.
- **Cause:** the engine and the browser agree, so it wasn't a bug. Two fighters lose node 2 against three of the four chapter 1 standard fights (Company Men aside), and the first shop led with a copy of A-Di or Hai-shu.
- **First shop:** it now offers only new recruits.
- **New warnings:**
  - The shop counts open fighting slots, and leaving with fewer than three fighters asks once.
  - Prep says when you're outnumbered.
  - A defeat while outnumbered explains new recruits versus copies.

**Second playtest fix (Nov 18):** the playtester still couldn't get past node 2 while learning the shop.
- **Starter recruits:** each first pack now brings a free front-liner (`starter` in `packs.ts`), so node 2 wins with no purchases at all.
- **Bot win rates** rose to 80–100% (see design.md §3); revisit later difficulty after more play.

**Bigger level-ups (Nov 18, playtest):** level 2 is ×1.5 health and damage, level 3 ×2 (were ×1.2 and ×1.4); helpers match.
- **Copies:** two level-2 recruits now win all four chapter 1 standard fights; before, they lost Temple Procession.
- **Rivals:** they use levels too, so difficulty moved later.
  - Velvet Rope gets easier (96–100% in the fixed-level sim).
  - Jin-shao gets harder (44–92% by pack).
  - Chapter 2 standards drop to 35–63% at the sim's assumed levels (two level-2 recruits, no items).
- **Whole-run bot:** 62–98% by pack and route. Molong on market routes is weakest, mostly dying at Jin-shao.
- **Fight lengths:** barely change.

**Later shops (Nov 18):** once the second pack joins, the first offer is a pair (two copies, 5 gold), and about one shop in three adds a special (`lateShop` in `shop.ts`; `Offer.copies`). The shop UI shows pairs as part of the visual rebuild.

**Faction bonuses, bonus strip and team plans (Dec 2):** rules in design.md §7.
- **Logic:**
  - `content/factions.ts` (tiers) and `content/plans.ts` (plans). `battleFor` adds the bonuses to your side.
  - `run/bonuses.ts` lists everything helping a side, for the screens.
  - The `plan` and `target` actions only change guidance, so they're left out of the replay history.
- **Saves:** runs are now version 3 (`plan`, `targets`). Older runs migrate without a plan and lose their replay history, because their recorded fights were fought without bonuses.
- **Screens:** `components/BonusChips.tsx` (chips), `run/Plans.tsx` (strip, plan and faction sheets, star). The second-faction pick lists each faction's bonuses.
- **Whole-run bot** (100 seeds per faction and route, same seeds before and after): Miaokou 93–98% → 97–99%, Molong 62–83% → 85–96%, Yuejian 79–94% → 93–100%. The campaign is now easy for the bot, so revisit later difficulty after real play. Endless medians barely move (floors 19–23).
- **Helpers** use their own sprites (Troupe Runner, Festival Dancer) and are no longer tinted.

## 5. Saves and progression: done (November 18), pending your playtest

- **Logic** (`src/game/profile/`, no UI):
  - `profile.ts` holds Rep, achievements, the journal, records, pack purchases, the unlock snapshot, and `recordRun`. `recordRun` pays once per run id, so reloads never pay twice.
  - `save.ts` stores the profile and the run under separate keys, each with a version and a table of migration steps. A save from a newer build, damaged JSON or a failed migration is set aside under `.broken`. If storage is blocked, the game carries on in memory.
- **Run changes:**
  - Runs have an `id` and an unlock snapshot. The second-pack choice and Drop-In draw from the snapshot, so unlocks earned mid-run wait for the next run.
  - A `fight` phase locks the squad, so a reload replays the same deterministic battle.
  - `abandon` ends a run, which is recorded like a defeat.
  - `used` tracks who fought, at their best level, for the journal.
- **Screens:**
  - Start: pick from unlocked leaders. Locked ones show how to earn them, and packs for sale link to the pack shop.
  - Results: Rep earned and achievements earned this run.
  - Journal: business cards for recruits and bosses, plus records, achievements and pack pairings.
  - Packs: Jin Tangchi for 20 Rep, with a confirmation.
  - Achievement toasts appear, and are held back during fights.
  - "Give up this run" (`GiveUpRun` in `src/ui/run/profileUi.tsx`) goes in the House Rules panel. It's wired into the Hud as part of the shop and prep UI rebuild.
- **Unlocks:**
  - Leader: Lao Zhou and The Intern, from beating Jin-shao. Cram School perk: skills charge 15% faster. Opening gold 8.
  - `npm run sim:runs -- --leader=lao_zhou` puts them about level with Hai-shu.
  - The opening stays safe for both leaders (600 of 600 seeds each).
- **Tests:** 15 for progression and saves: Rep paid once, Rep kept on defeat and giving up, unlock timing, the journal, purchases, the fight lock, round trips, set-aside saves and migration steps.
- **Checked** in headless Chrome at 390 px:
  - A reload keeps the shop and its offers, and a reload mid-fight replays the battle.
  - After a defeat, the results show Rep and survive a reload.
  - The journal and a pack purchase work.
  - The East District toast appears.
  - Dev links leave the saved run alone.
  - No console errors.

## 6. First-run teaching and polish

Guaranteed-safe opening without a prep screen, brief contextual teaching skipped by returning players, 44 px targets, primary actions near the bottom, reduced motion, and a pass on a real phone (`npm run dev:phone`).

## 7. Endless mode and online leaderboard

**Endless (done, Nov 18):**
- `src/game/run/endless.ts` covers floors, the score (`scoreFor`, `floorsCleared`, `fightTime`) and generated chapters (`makeEndlessChapter`). Generated squads are stored on the map node (`MapNode.rival`), and the template id stays in `encounter`, so names and themes still resolve.
- Elites' extra rules and the depth boost reach battles through `rivalMods` in `encounters.ts`.
- The reducer adds a `victory` phase with `finish` and `endless` actions. An endless loss or give-up ends the run as a win.
- `fight_result` carries the battle length, and every accepted action is appended to `run.history`.
- Runs moved to save version 2. Version 1 runs migrate with `endless: false` and `history: null`, so they can't be replayed for the leaderboard.
- `src/game/run/replay.ts` (`replay`, `recordOf`) rebuilds a run from its seed and actions, re-runs every battle, and throws on a faked result or length.
- Tests: `endless.test.ts` (floors and score, the victory choice, generation, endless endings, replay and tamper checks, the v1→v2 migration).
- `npm run sim:runs -- --endless` reports floors reached and scores. Dev links gained `victory` and `endless` stops.
- A new achievement, Deep End, is clearing floor 20.

**Leaderboard (next):**
- A Vercel deployment of the game, plus a serverless function that replays each submission (`replay`) before storing it in a free database.
- Display names, no accounts.

## 8. Rounds mode: first version built (December 2), first playtest done

Rules, balance and code map are in [rounds.md](rounds.md). The question it has to answer: after one run, do you want another? If yes, it replaces the original mode and gets leaders, more monsters, sound and progression. If no, find out why before building more.

**First playtest (December 2):** "fine", and "definitely better than before". Whether they wanted another run wasn't answered, so the original mode stays for now.

## 9. Look and feel: animation plan proposed (December 2)

Pixel art, in five batches, starting with Hai-shu from start to finish. The full list, the batches and the first brief for Codex are in [look-and-feel.md](look-and-feel.md). Pixel and "in batches" are decided; the batches themselves await approval.
