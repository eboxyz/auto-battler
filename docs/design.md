# Taipei Battler — Design

Working title. Decisions from the project discussion, November 2026. Numeric values are initial playtest targets, not proven balance. This is a separate game from Taipei 2004.

> **December 2:** a second mode with a different shape is being tried. See [rounds.md](rounds.md). This document still describes the original run.

## 1. Direction

A solo, mobile-browser roguelike autobattler. Branching chapter maps lead through fights, events and markets. Players recruit, combine, equip and arrange a squad; combat plays automatically. Defeat ends the run. Permanent unlocks and earned progression survive.

Target: roughly 10–15 minutes for a first complete run, with faster experienced runs welcome. No decision timers. Save after encounters and important decisions so phone sessions can be short.

Reuse Taipei 2004’s original characters, portraits, battle sprites, faction crests, district banners and battle presentation. Super Auto Pets is a shared reference, not a template to copy. No property economy, idle income, gacha, separate commanders or permanent stat grind.

Free tiers only. Portrait-first UI, 44px minimum targets, primary actions near the bottom. English conveys all necessary information; existing Pinyin names and decorative Chinese can remain. Search any new fictional names for collisions before adoption. Art contains no text; render text in code.

## 2. Run and map

Initial scope: two chapters, each with four encounter steps and a boss. Branches rejoin at a midpoint before the boss. Paths have comparable lengths. The opening fight is included in the run budget.

Topology (decided November 17): each chapter is one node, a choice of two, a single midpoint node, a choice of two, then the boss. Ten nodes and roughly eight fights per run. Chapter 1’s first node is the opening fight; chapter 2’s first node follows the second-pack choice.

Node contents (settled November 17), the same shape in both chapters:
- First node: chapter 1 opens with the opening fight (Street Punks); chapter 2 opens with a standard fight.
- First choice: a standard fight or an event.
- Midpoint: a standard fight.
- Second choice: an elite or a market.
- Then the boss.

That gives 6–10 fights per run (usually 8) and 2–4 modifier picks. Standard-fight themes are drawn per run with no repeats inside a chapter. The map shows each fight's theme and each elite's modifier before you commit. A balance pass for Yuejian comes before the run loop.

Bosses: chapter 1 is Jin-shao (Jin Tangchi; front-row shields that keep coming), chapter 2 is Tian-dong (Tongtian; his squad’s damage stacks up every few seconds). Fighting Jin-shao previews the purchasable Jin Tangchi pack.

Show chapter node types, enemy themes and boss mechanics in advance. Selecting a node commits the route. Inside a combat encounter, inspect the full enemy squad and freely change formation and equipment before starting. No numerical win probability initially.

Every successfully completed node leads to the regular shop and awards baseline gold. No ordinary post-fight reward selection screen: gold and the shop are the reward. Defeat goes to run results, not a shop.

- Standard fight: reliable extra gold; a recognizable enemy mechanic.
- Elite: clearly signposted tougher matchup; extra gold and a choice of team modifier. Not always the best route for every build.
- Event: brief choices with visible trades, including training, gold and equipment. Avoid lengthy exposition.
- Market: discounts or specialist stock, followed by the regular squad-management flow. It replaces a conventional shop-only node.
  - Settled November 17: a market is a pack street, drawn from your own packs. In chapter 1 it's always your first pack; in chapter 2 it's one of your two, shown on the map.
  - It has four recruit offers, all from that pack, at 2 gold each, biased toward owned recruits like the regular shop. Rerolls stay within the pack.
  - The item slot shows two specials (6 gold) alongside the regular item. It pays the usual 6 gold.
  - It's set in that pack's district: Wanhua, Ximending, Zhongshan, or the East District for Jin Tangchi.
  - Elites give breadth (a modifier) and markets give depth (levels). When built, tune the price and the number of offers so a street is worth about as much as an elite.
- Boss: fixed per chapter in the prototype, with an advertised signature mechanic and a substantial reward. First boss also opens the second faction-pack choice.

Events (settled November 17): on average worth about as much as a standard fight, with a small chance of a much better one. Each event has a free choice and one or two trades. Every outcome is shown before you choose, with no dice. The luck is in which version you meet: about one event in six arrives in a lucky version, revealed only on arrival. Normal versions sit slightly below a fight, and lucky ones are worth several. Events never give team modifiers. Each appears at most once per run, and gold amounts grow slightly in chapter 2. Each shows a roster character's portrait over a district scene, with one or two sentences of text. "Next fight" effects are allowed, with at most one pending at a time. First pool (lucky version in brackets):

- Temple Sweep (Kun-bo): one recruit gains a copy; or 4 gold for three recruits gaining a copy each. [Festival day: one recruit gains three copies, free.]
- Night Market Shift (Lao Zhang): +1 gold and +10% health for your squad in the next fight; or +4 gold, but a recruit of your choice sits out the next fight. [His birthday: +6 gold, nobody sits out.]
- Gui-yi's Books (Gui-yi): sell one item at full price; or invest 4 gold and get 7 back after your next fight. [Get 12 back.]
- Expense Report (Coco): a free regular item, one of two; or a special item for 4 gold, one of two. [A free special, one of two.]
- Paperwork (Chen Daishu): +2 gold; or one recruit leaves and its copies go to another recruit. [Transfer, plus 4 gold.]
- Stakeout (Lao Zhou): +2 gold; or 2 gold for your skills starting 50% charged in the next fight. [Fully charged, free.]
- Delivery Run (A-Hao): the next shop's first two rerolls are free; or 2 gold for two extra recruit offers in the next shop. [Both, free.]
- Drop-In, a rare treat (a recruit from a pack you didn't pick): +2 gold; or recruit them free, with no further copies in shops, so they stay at level 1. [They join at level 2.]

Exact values are set when events are built with the run loop.

Endless mode (settled November 18):
- **Entry:** beating Tian-dong offers "Start over", which ends the run as a win, or "Keep going". Keep going adds a house-rule pick, then the shop, then chapter 3.
- **Floors:** every stop is a floor. The campaign is floors 1–10, and endless starts at 11.
- **Shape:** endless chapters keep the usual five steps. Events may repeat once all eight have appeared.
- **Rivals:** generated per run, from seeded streams.
  - Each fight remixes a chapter 2 squad of its style, swapping about 40% of members for others of the same role and row. Jin-shao and Tian-dong are never swapped.
  - Levels are 2–3 in chapter 3 and 3 after that.
  - Health, damage and skill damage rise by 20% per endless chapter (+20% in chapter 3, +40% in chapter 4, and so on).
  - Elites carry one extra house rule per endless chapter, up to five in all.
  - Bosses alternate between Jin-shao's squad (odd chapters) and Tian-dong's (even).
- **End:** the run ends at the first loss, and still counts as a win.
- **Score:** every cleared floor is worth its floor number; elites count double and bosses triple. Ties go to less total battle time.
- **Measured:** with these numbers, the run bot clears floors 18–23 at the median, and its luckiest tenth of runs gets to 23–29. Deaths cluster at chapter starts and endless elites. At +10% per chapter it reached floor 40 or more.
- **Leaderboard:** online, on Vercel. Runs record every action, so the server can replay a submission with the same game code and reject faked results. Players enter a display name; there are no accounts.

No rest sites initially: recruits fully recover after battle. Difficulty follows chapter depth, never the player’s current squad strength. Ordinary encounters teach one mechanic; elites combine mechanics. Initial themes: frontline wall, back-row pressure, summon swarm and shield squad.

## 3. Opening and leaders

Choose a leader and first faction pack, then one of three starting modifiers. Begin in combat, with no pre-fight shop. The first-run opening fight is guaranteed safe for every starting crew and needs no preparation screen. Brief contextual teaching appears afterward; returning players skip teaching.

A leader brings two opening recruits and a modest crew perk. Balanced opening: Hai-shu leads with A-Di as partner and an extra-gold perk. Leader is an ordinary deployed recruit: can be upgraded, equipped, knocked out, sold or replaced. The crew perk remains for the run. No special leader-death penalty.

First shop guarantees one recruit from the chosen faction. Later unlockable leader concepts: skill-focused and summoner openings. Exact characters, perks and achievement thresholds remain open.

Playtest change (November 18): the first shop offers only new recruits, no copies. Three straight playtest runs died at node 2. Hai-shu and A-Di alone win 0–38% against three of the four chapter 1 standard fights (Company Men aside), while any squad with one more recruit wins 88–100%, and the first shop used to lead with a copy of A-Di or Hai-shu. The shop now says how many fighting slots are open, leaving it with fewer than three fighters asks once, prep warns when you're outnumbered, and a defeat while outnumbered explains new recruits versus copies.

Second playtest change (November 18): each first pack brings a free starter recruit, so a run opens with three fighters. The playtester bought nothing in one run and one thing in another, and couldn't yet judge what to buy. The starters are sturdy front-liners: A-Biao (Miaokou), A-Jie (Molong), Lao Zhang (Yuejian) and Da-kuai (Jin Tangchi). Like the leader's pair, they sell for nothing. Node 2 is now won 100% of the time with any spending, including none. The whole-run bot's win rate rose to Miaokou 95–100%, Molong 80–88% and Yuejian 93–97%, so later difficulty (elites, bosses) may need raising once players are past the early game.

First unlockable leader (November 18, a default; change freely): Lao Zhou and The Intern, unlocked by beating Jin-shao. Perk Cram School: skills charge 15% faster. Opening gold 8, since 9 included the balanced crew's bonus. The whole-run bot puts them about level with Hai-shu (74% against 77% averaged over packs and routes; stronger with Molong, weaker with Yuejian). A 10% skill head start was far too weak (about 55%).

## 4. Squad, copies and equipment

Five deployed recruits across three front and three back slots; one slot remains empty at full squad size. Two reserve slots. Front/back is the only positional distinction: slots within a row are equivalent. No lanes, adjacency bonuses or effects referring to the ally directly behind.

One instance of each character in the roster. Purchased duplicates feed directly into that character’s upgrade progress without reserve space. Three levels: level 2 at three total copies; level 3 at six total copies. Levels improve signature skills and stats. Since November 18 (playtest), health and damage are ×1.5 at level 2 and ×2 at level 3 (were ×1.2 and ×1.4), with summoned helpers matching, so a level-up is worth its copies. Several level-2 units should be attainable by the finale; level 3 is a deliberate optional investment.

Recruits sell for half their total gold investment, rounded up; show the value. Copies count toward investment. Upgrade progress stays with the sold character and does not transfer. Equipment returns to the bag. Selling the last copy removes owned-recruit shop bias for that character. No sell-trigger abilities initially.

Equipment: one item per recruit, freely movable in shops and battle preparation. Shared bag without a tight initial limit. No merging or item upgrades. Duplicate items allowed. Show fixed resale values.

Start with about twelve mostly equal-strength sidegrades, plus a few special elite items. Categories: survival, basic attacks, shield-breaking, skill timing, healing and summons. Early purchases should remain useful through the finale.

Settled November 17: twelve regular items at 3 gold, all proportional effects: Hard Hat, Padded Jacket, Red Plastic Stool (less skill damage), Steel-Toe Boots, Energy Tonic, Bolt Cutters (normal attacks remove the target's whole shield, then land in full), Pager, Red Envelope, Herbal Tea, Chicken Soup, Temple Flag, Firecrackers (extra damage to helpers). Several answer one encounter theme, since equipment can be swapped after inspecting the rivals. Four rule-bending specials at 6 gold, found in markets and some events: Jade Bangle (survive the first knockout at 30% health), Lucky Cat (first skill fires twice), Eviction Notice (normal attacks ignore taunt and rows), Gold Chain. Items resell for half their price, rounded up (2 and 3 gold). Numbers live in `src/game/content/items.ts`; `npm run sim -- --items` checks them.

## 5. Combat

Deterministic simulation: identical initial battle state produces identical results. No randomness in combat at all: no damage variance or chance crits, and attack timers are staggered by stable order. Fully automatic attacks and time-based skill charging. No manual skill activation. First signature skills should generally appear within five seconds.

Stable order is when a recruit joined the squad (rivals: their listed order); helpers come after every recruit. Time runs in fixed 50 ms steps; the side that acts first alternates every step.

Battle-duration targets, excluding player decisions and at normal speed: early fights 5–15 seconds; later fights 15–20 seconds. Fast-forward is optional, not required to meet targets.

Normal attacks prioritize the front-row enemy with the lowest current health, then the back row when no frontline remains. Ties use stable internal order independent of slot position. Skills explicitly state exceptions. Test whether weakest-first excessively exposes fragile frontliners.

Sim finding (November 17): it does. With skirmishers in the front row, the first recruit fell at about 2.6 s against back-row pressure; defaulting skirmishers to the back row moved it to about 8 s. Weakest-first also makes low-health helpers soak most attacks, which strengthens summoners.

Summons are targetable frontline bodies, with two shared temporary helper spaces per side: at most five recruits plus two helpers alive. First summon arrives around 2–3 seconds. Helpers can be replaced after falling. A summon cast waits ready when no space is available instead of being wasted. When a space frees, waiting summoners are served in the order they became ready, then by stable order. Summoning does not interrupt an attack already underway.

Helpers scale with their summoner’s level and explicit summon bonuses, rather than inheriting all equipment effects. No persistent roster entry; helpers disappear after combat. Multiple summoners share the cap and should offer complementary summon, support and on-helper-defeat effects.

No movement between formation slots during combat initially. Adapt positional protection skills to row-wide or explicit stat-based targets.

Overtime begins at 20 seconds (moved from 15 on November 17 so later fights, targeted at 15–20 s, mostly finish before it): reduce healing and new shielding while increasing damage to end defensive stalemates. Initial rates: damage +15% per second of overtime, healing and new shields halved. Hard stop at 30 seconds: the side with the larger share of its recruits’ health wins; an exact tie, or both sides falling at once, is the player’s loss. Tune with simulations (`npm run sim`), especially for late fights expected to reach overtime.

Presentation: reuse/adapt the isometric stage. Always show health, separate shields and skill-charge bars. Clear skill, summon and knockout effects; restrained damage numbers. Tap a unit to pause and inspect. Remember 1×/2× speed. Brief win summary leads to the shop. Optional defeat breakdown shows damage, healing, shields and the encounter’s main mechanic.

## 6. Shop and run economy

Initial balance values:

- Recruit or duplicate: 3 gold.
- Equipment: 3 gold initially, with later special-item pricing to specify.
- Reroll: 1 gold, unlimited while affordable.
- Every completed node: 6 gold baseline.
- Standard fights: +1 gold; elites: +3 gold.
- Opening shop: 9 gold total, including the balanced crew’s bonus, not 9 plus normal rewards. Other leader opening budgets remain to specify.

Gold carries forward. No interest. Later recruits cost the same; unlock more specialized choices without making upgraded early recruits obsolete.

Each regular refresh shows three recruit offers and one equipment offer. One recruit offer is biased toward an owned, upgradeable character; two draw from the available pool. Handle max-level recruits and unavailable candidates explicitly: max-level characters leave the pool, and the biased slot falls back to a normal draw when nothing owned can upgrade. A new character can’t be bought while deployed and reserve slots are full; copies of owned characters always can. First shop guarantees a selected-faction recruit; offer-slot overlap rules remain open.

Shop offers progress gradually through the run. Settled November 18: once the second pack joins, starting with the shop after Jin-shao:
- The first offer comes as a pair, two copies for 5 gold, whenever two more copies fit.
- About one shop in three adds a special item at 6 gold alongside the regular item.
- Effect on the whole-run bot: win rates rise slightly (62–98%), and level 3 becomes common, about three level-3 recruits by the finale on elite routes. Weigh this alongside endless mode.

No freezing in the first prototype. Equipment swaps and squad management share this screen. Preserve reasonable duplicate access when the second faction expands the pool.

## 7. Factions and modifiers

Core roster provides dependable basic roles. Three faction packs available initially; each adds around five recruits with a clear theme. Assignments decided November 17 after the roster audit (independents fill the small packs):

- Core: Hai-shu, A-Di, A-Cai, The Intern, Lao Zhou, Jackpot.
- Miaokou: protection and reinforcements. Kun-bo, A-Biao, Gui-yi, A-Shun, A-Tai.
- Molong: rapid attacks and disruption, including back-row pressure. A-Jie, Xiao Zhen, A-Gan, A-Hao, A-Xiong.
- Yuejian: healing and control. Yue-jie, A-Jian, Coco, Lao Zhang, Chen Daishu.
- Jin Tangchi (the purchasable pack in the first playable): Jin-shao, Da-kuai, Vivi, Lao Liu, Bao-zhu.
- Tongtian (later; three members, needs two more before it ships): Tian-dong, Secretary Lin, Tie-ge.
- Xiaoxiao (later; three members, needs two more): Qiao-lin, A-Yin, Xiao-dong.
- Street Punk is a rival-only grunt.

Kits are rewritten for row-only rules: no commander auras, adjacency or grunt-buyout effects. Current kits and numbers live in `src/game/content/characters.ts`.

Choose one pack before the run; choose a second after the first boss from eligible unlocked packs, excluding the first. The second pack enters future shop refreshes; do not rewrite current units or existing offers. Leaders and their guaranteed partners can be used with any pairing even when their faction is not selected.

Potential later unlocks: Jin Tangchi, Tongtian and Xiaoxiao. Shared equipment pool.

**Faction bonuses** (decided December 2, replacing "no faction-count bonuses initially"): fielding 2 or 4 different fighters from a faction gives the whole crew a bonus. The higher tier replaces the lower. Only fighters on the field count, not the reserve or anyone sitting out. The core crew has no bonus, and rivals never get them.

| Faction | 2 fighters | 4 fighters |
|---|---|---|
| Miaokou | start shielded for 8% of max health | 20% |
| Molong | attack 15% faster | 40% |
| Yuejian | heal 1.5% of max health per second | 3.5% |
| Jin Tangchi | deal 20% more damage | 75% |

Why: in the simulator, going deep in Molong, Yuejian or Jin Tangchi made a team weaker. With the bonuses, an average team wins about 50% of the 30 test fights with two from any faction and about 60% with four. Jin Tangchi's numbers are the largest because its fighters deal very little damage. Numbers live in `src/game/content/factions.ts`; `npm run sim:plans` checks them.

**Team plans** (decided December 2): recommended crews of five, two per faction ("basics", which keeps the opening crew, and "all-in", with four from the faction) and one for each pair of factions. A plan is guidance only and never changes what shops offer.
- A new run starts on the plan that uses most of its opening crew.
- Shops frame plan members in green with a star. Any recruit can be starred or unstarred by hand.
- After the second faction joins, the shop points to the plans that use both.
- The plans were picked by simulation from every legal team (`src/game/content/plans.ts`). Re-run `npm run sim:plans` when kits or bonuses change.

**Bonus strip:** active bonuses show as chips above the crew in the shop and prep, with faction progress like 1/2. In fights, yours are on the left and the rivals' rules on the right; money rules are left out. A rule flashes with its name when it kicks in. Tapping a chip explains it, and pauses the fight.

Team modifiers are visible automatic run-long rules. Choose one of three at the start, with useful opening choices, and after elites/bosses. Target around three to five during a complete run, subject to route design. No modifier leveling or inventory limit initially. Existing crests can provide art. Effects must respect row-only positioning; earlier adjacency examples are superseded.

Settled November 17: modifiers are permanent and broadly useful, never counters (counters are items, swapped after inspecting the rivals). Each is worth about one to one-and-a-half regular items, checked with the sim. A pool of twelve:

- Front row: Scooter Barricade (+15% max health), Rain Ponchos (start each fight shielded for 15% of max health).
- Back row: Back Door (attacks 20% faster), Rooftop Spotter (skills deal 25% more damage).
- Whole team: Morning Tai Chi (heal 1.5% of max health per second), Late-Night Coffee (skills charge 10% faster), Early Bird Special (skills start 15% charged).
- Rule-benders: Temple Fair (a third helper space; helpers get +60% health and +30% damage), Sworn Brothers (when an ally is knocked out, the rest deal 20% more damage for 5 s), Overtime Pay (from 10 s, your side deals 30% more damage; in overtime your healing and shields aren't halved).
- Economy, starting offer only: Side Hustle (+1 gold after every completed node), Regulars' Discount (the first reroll in every shop is free).

The starting offer is one economy, one row and one whole-team or rule-bender modifier. Offers skip modifiers already owned and ones that would do nothing for the current squad (e.g. Temple Fair with no summoner). Elites carry one visible modifier from the same pool, fixed per encounter (Velvet Rope: Back Door; Site Inspection: Rooftop Spotter); bosses don't, since they have signature mechanics. Numbers live in `src/game/content/modifiers.ts`; `npm run sim -- --mods` checks them. Pack crests stand in as icons until Codex makes modifier icons in the item-icon style.

## 8. Profile and metaprogression

Separate persistent profile from active run, with versioned local saves and migrations. Save independently from rendering and support deterministic simulation.

Profile: unlocked leaders/packs, permanent currency, achievements, collection journal and records.
Active run: starting unlock snapshot, leader/perk, selected packs, squad/copy progress, equipment, modifiers, gold, generated map, committed node, shop offers and deterministic state.

At run creation, snapshot eligible unlocks. Anything earned or purchased afterward applies next run, including eligibility for the second-pack checkpoint. Show “Unlocked for your next run.” Do not mutate ongoing recruitment pools with new profile unlocks. The scheduled second-pack choice is an explicit run mechanic.

Permanent progression expands options rather than base stats:

- Achievements unlock leaders directly, usable next run; no extra purchase requirement.
- Earn currency primarily through encounters cleared, with boss bonuses. Keep earned currency on defeat.
- Spend currency on known faction packs with visible contents; no random permanent unlocks.
- Collection journal records recruits used, combinations discovered and bosses defeated using the business-card presentation.

Progression defaults (November 18, set while building step 5; change freely):
- **Rep** is the permanent currency. Each cleared node pays 1, an elite 2, Jin-shao 5 and Tian-dong 10, so a win is worth about 23–25. It's paid once when the run ends, by win, defeat or giving up, and kept on defeat.
- **Jin Tangchi** costs 20 Rep: about one good run, or two or three shorter ones. Starting packs aren't for sale.
- **Achievements:**
  - Full Crew: fight with five recruits.
  - East District: beat Jin-shao. Unlocks Lao Zhou and The Intern.
  - Headliner: get a recruit to level 3.
  - The City Is Yours: win a run.
  - Every Street: win a run starting with each of Miaokou, Molong and Yuejian.
  - Achievements are checked after every action and announced as they happen. A leader they unlock is usable from the next run.
- **Journal:**
  - Records: runs, wins, furthest node and best Rep.
  - Achievements.
  - A business card for every recruit in the core roster, the three starting packs and Jin Tangchi: runs fought, wins and best level. Recruits you haven't met yet are greyed out.
  - Bosses beaten.
  - Pack pairings: runs and wins.
  - "Combinations discovered" is read as pack pairings for now.
- **Giving up:** you can give up a run from the House Rules panel. It's recorded like a defeat.
- **Saves:**
  - The profile and the run are saved separately in local storage. The run is saved after every accepted action, which covers every decision.
  - Starting a fight locks the squad, so a reload replays the same battle instead of allowing a re-prep.
  - A save that can't be read is set aside, never overwritten.
  - Runs from dev links are never saved.

No extra pack slots sold through progression. Persist/award outcomes once, avoiding duplicate rewards on reload. Defeat closes the active run after results are durably recorded.

## 9. First playable and reuse

Implement only after explicit user go-ahead. First playable: one complete two-chapter run, balanced leader, three starting packs, core roster, about twelve items, a small modifier pool, shops, several events, elites, two bosses, victory/defeat and local persistence. Include one achievable leader unlock and one purchasable later pack to test the complete progression loop; final counts follow the roster audit.

Reuse candidates from ../kamuraocho1989:

- src/game/battle.ts, types.ts and rng.ts: inspect and extract battle foundations; remove economy, commander, positional and random-combat dependencies as needed.
- src/game/content/characters.ts and skills.ts: identity and skill inspiration, not existing balance values.
- src/ui/battle/IsoStage.tsx, iso.css and battlePlayback.ts: adapt presentation and playback.
- src/ui/art.ts, scripts/process-art.mjs, art/source and public/art: audit available assets and pipeline before copying.
- Local-save, mobile layout and accessibility patterns where independently useful.

Copy selected assets/code into the new project when implementation begins; avoid runtime dependence on the original folder. Original project stays untouched. Retain provenance for reused assets. Missing sprites use readable portrait placeholders. No new art generation is needed for the initial design phase.

Stack: TypeScript, Vite and React, matching the reusable foundation. Implementation began November 17; see [plan.md](plan.md). Hosting and accounts are outside the first playable scope.

## 10. Next design work

Settled November 17: roster assignments, map topology and battle count, targeting tie rules, summon arbitration, overtime timeout, special-item placement and the listed economy edge cases.

Settled later the same day: items, team modifiers and events (§4, §7, §2).

Yuejian balance pass (November 17): Lao Zhang became a front-row healer (140 health, 8 damage every 1.3 s), giving Yuejian a second front-line body. The Night Shift and Site Inspection rival squads use Yue-jie as their back-row healer instead. With rival kits held fixed, pack win rates went from 82 / 72 / 69% (Miaokou / Molong / Yuejian) to 84 / 76 / 77%.

Run-loop defaults (November 17, set while building step 4; change freely):
- **Gold:**
  - The opening fight pays a flat 9 gold, Side Hustle adds 1. The balanced leader's perk, Pocket Money, is +1 gold per won fight.
  - Bosses pay +5 on top of the 6 baseline.
- **Shop offers:** offers in one refresh are always different characters. The first offer leans toward an owned recruit who can still level, and the first shop includes a recruit from your pack.
- **Squad:**
  - You can't sell your last recruit, and a fight needs at least one deployed recruit.
  - Copies gained from events don't add to resale value.
- **Events:**
  - Every event has a "Walk away" choice.
  - An event is never placed on the map twice in a run, whether or not you visited it.
  - Delivery Run boosts the shop right after the event.
  - When something is already lined up, Night Market's free bowl pays only the gold.

Still open:
- Further leaders, including a summoner opening, and more achievements.
- Rival levels after the level change: chapter 2 standard fights (all level-2 rivals) are harder in the fixed-level sim (35–63%), and Jin-shao is 44% for Molong; the whole-run bot still wins 62–98%. Revisit after playtests reach chapter 2. Balance notes from the sim (see plan.md): front-row bodies (bruisers, tanks, summoners' helpers) decide most fights. Miaokou leads because it has the most of them. Back-row controllers and disruptors are the weakest recruits (Chen Daishu −21, A-Xiong −16, The Intern −15, Xiao Zhen −13 points). Shield-heavy fights now hit the 30 s limit more often (up to 45% of weak squads against Jin-shao). Discussion continues one section at a time; do not reopen settled choices without identifying a concrete problem.
