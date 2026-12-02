# Rounds mode: "Build a monster"

First version, December 2. A second mode beside the original street run, which is unchanged. The playtester reached floor 24 of the original, said nothing drew them in, and asked for something closer to TFT or Currency Wars: build one big character, or hit a build and play it out. **If this mode wins, it replaces the original, and `design.md` is rewritten around it.**

**The goal:** every run, you turn one fighter into a monster. A run should take 10–15 minutes.

## A run
- **Rounds:** twelve, with bosses at 4 (Jin-shao), 8 (Site Inspection) and 12 (Tian-dong). One shop screen, then a fight. No map.
- **Health:** you start with 20. A loss costs 1, 2 or 3 (by third of the run) plus 1 per rival left standing, and the run goes on. The last boss must be beaten, but you can retry while health lasts.
- **Money:** 6 a round, +1 for a win, +1 or +2 for a streak of either kind, and interest of 1 per 8 saved (up to 3). Rerolls cost 1.
- **Crew:** three fighters at first, up to six. Pay 4 gold for progress, or wait for the free progress each round. A bigger crew also brings more expensive recruits to the shop. Three reserve seats.
- **Recruits** cost 1–5 gold, and pricier ones are stronger. Every faction has one fighter at each price. All unlocked factions are in the shop from the start.
- **Levels:** 3 copies for level 2, 6 for level 3.

## Monsters
- **Four fighters grow for the whole run:** Hai-shu (fights survived), A-Gan (knockouts), Kun-bo (fights joined, for his helpers) and Jackpot (knockouts, which also pay gold).
- **Their level 3 skill is a different skill.** Everyone else's numbers just grow for now.
- **Items:** one free choice of three after every fight. Two basics on one fighter combine into one of ten finished items. Bosses give a finished item. A fighter holds three.
- **They look it:** levels, items and growth make a fighter bigger on the board and in fights.

## Builds
Pick a star at the start: The Giant, The Flurry, The Procession or The High Roller. The star is in your first shop. After that, the first shop slot is someone you've starred 60% of the time, the star most often. Unlike team plans in the original mode, this does change what you're offered: it makes a build something you can actually hit.

## Factions
| Faction | 2 fighters | 4 fighters |
|---|---|---|
| Miaokou | start shielded for 12% of max health | the Temple Guardian joins every fight |
| Molong | attack 18% faster | scooters charge through the rivals every 4 s |
| Yuejian | heal 1.8% of max health per second | moonlight every 5 s: heals everyone, puts the strongest rival to sleep |
| Jin Tangchi | +20% damage | +60% damage, and knockouts pay gold |

## House rules
One of three after rounds 2, 4 and 8, all big and some with a catch, such as Skeleton Crew (field only three, each with double health and damage). The list is in `src/game/rounds/content.ts`.

## Balance
`npm run sim:rounds` plays whole runs with bots. At 120 runs each:
- **Build bots** win 85% (Giant), 70% (High Roller), 57% (Procession) and 53% (Flurry).
- **Without a build:** 6% for a steady player who spreads items around, 14% for random play.
- **Level 3:** the star gets there around rounds 6–8 in 83–94% of build runs, and does 61–85% of the damage late on.
- **Length:** fights total about 1.5–3.5 minutes at 1× speed. Shop time hasn't been measured with real players.

## Code
- **Rules:** `src/game/rounds/`: `content.ts` (costs, growth, items, factions, rules, builds), `rivals.ts` (who you face and how strong), `rounds.ts` (the reducer and fight builder), `bot.ts`, `save.ts` (own key and version).
- **Screens:** `src/ui/rounds/`, plus `src/ui/Home.tsx` for picking a mode.
- **Engine:** the battle engine gained optional extras (per-fighter bonuses and skills, growth, timed side effects). The original mode doesn't use them, and its fights were checked to be identical event for event.
- **Dev link:** `?rounds=<seed>/<build>/<round>`, e.g. `?rounds=1/flurry/7`.

## Not yet
Sound, more growing fighters and level 3 changes, leaders, Rep and achievements, events, and continuing past round 12.

**Art wanted from Codex:** a Temple Guardian sprite (A-Tai's costume stands in) and a side-on scooter rider for the charge (the map's scooter symbol stands in).
