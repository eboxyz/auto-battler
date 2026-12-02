# Look and feel: animation plan

December 2. **Decided:** pixel art for fighters, effects and everything that moves. TFT and Honkai: Star Rail's Currency Wars are the references for how readable a fight is and how big its special moments feel, not for their actual look. We build it in batches, not all at once. **The batches below are proposed, not approved.** Painted portraits, shops and maps stay as they are unless we decide otherwise.

## What we measured
From late fights (round 8 on) in the rounds mode, at 1× speed:
- **7 attacks a second, and each dash takes about a second.** So around seven fighters are running across the stage at any time. 18 of the 26 recruits belong in the back row, and they run too. That's most of the clutter.
- **11 damage numbers a second**, each on screen for 1.6 s: nearly 20 at once.
- **The star casts about twice a fight**, so their moment can afford nearly a second of everyone's attention.
- **26 recruits need only 11 kinds of skill effect**, so shared effects cover everyone.

## Two rules
1. **The star is loud, everyone else is quiet.** Only a star's level 3 skill stops the fight.
2. **Front row steps up and hits. Back row stays put and throws something.** Comedic props only: a slipper, flyers, a takeaway cup.

## Everything we'd animate

| What | Who or when | Pixel art (Codex) | Code (Claude) | Batch |
|---|---|---|---|---|
| Hai-shu: idle, attack, cast, hit, down | Hai-shu | 2 + 3 + 3 + 1 + 1 frames, 64 × 64 | Frame player | 1 |
| Earthquake | Hai-shu, level 3 | Cracked ground (6 frames), dust puff (4) | Star moment: 0.8 s pause, push in, others dim, skill name, street shakes | 1 |
| Back row throws | 18 recruits | 4 props, 16 × 16 | Arc, spin, small hit | 2 |
| Damage numbers | Every hit | – | Hits on one fighter merge into one number; the star's are bigger | 2 |
| Status words | Stun, guard, power and so on | 7 icons, 12 × 12 | Replace the words | 2 |
| Health bars | Everyone | – | Thin for most, full for the star and bosses | 2 |
| Fight screen frame | Top bar, buttons, result | – | Street look | 2 |
| Fight backdrops | Wanhua first, then the rest | Redrawn at a finer pixel size | Swap in | 2 |
| A-Gan, Kun-bo, Jackpot frames | Each star | 10 frames each | Reuse the frame player | 3 |
| Nobody Is Safe | A-Gan, level 3 | Slash streaks (4 frames) | Blur between rivals, a hit on each | 3 |
| Grand Procession | Kun-bo, level 3 | Runner walk (2 frames), banner line | Runners march in together | 3 |
| All or Nothing | Jackpot, level 3 | Coin burst (5 frames) | Three slams, each number larger | 3 |
| Shared skill effects | All 26 recruits | Heal, shield, shield break, ally boost, draws attacks, stun, weakened, heavy hit, area hit, flurry, helper arrives, revive (about 4 frames each) | One player, coloured per faction | 4 |
| Temple Guardian | 4 Miaokou | His own sprite, 96 × 96 | Lands hard | 5 |
| Scooter Charge | 4 Molong | Side-on rider (2 frames) | Crosses the stage, rivals knocked back | 5 |
| Moonlight | 4 Yuejian | Moon and beam | Sweeps the crew | 5 |
| Shop | Hiring, combining items, a faction switching on, level 2 | Sparkle (4 frames) | Coins fly, recruit walks over, two items become one | 5 |
| Everyone else's frames | The rest of the roster | Idle and attack only | – | Later, if batches 1 and 3 prove worth it |

Sound goes in beside these, starting with batch 1's Earthquake.

## Batches
1. **Hai-shu, start to finish.** One star looking exactly how we want, before anything else is drawn. It also tests whether the art tools can keep a character the same across frames.
2. **Calmer fights.** Mostly code. Every fight benefits.
3. **The other three stars.**
4. **Everyone's skills,** from shared effects.
5. **Factions and shop moments.**

After each batch, play it on a phone and decide whether the next one still makes sense.

## The main risk: consistent frames
All 32 sprites are single stills, and making the same character in several poses is the hard part. PixelLab can pose an existing 64 × 64 sprite, but its free allowance is small and we only use free tiers. So batch 1 decides it:
- **If Hai-shu's frames hold up,** do the other stars the same way.
- **If they don't,** keep still sprites, add squash and stretch in code, and spend the art effort on effects.

## Brief for Codex: batch 1 only
- **Hai-shu's frames:** `art/source/anim/hai_shu.png`, one row of ten 64 × 64 cells, transparent, in this order: idle 1–2, attack 1–3, cast 1–3, hit, down. Same palette, size and facing as `art/source/sprites/hai_shu.png`, with feet on row 62 in every standing frame. The cast is a two-armed slam into the ground.
- **Cracked ground:** `art/source/fx/quake.png`, one row of six 128 × 64 cells, flat on the street at the stage's angle, spreading outward and then fading.
- **Dust puff:** `art/source/fx/dust.png`, one row of four 32 × 32 cells.
- **Processing:** copy `anim` and `fx` as pixel PNGs, unscaled. Record them in `art/PROVENANCE.md`.
- **Check first:** make idle 1 and cast 3 and compare them side by side with the current sprite. If it isn't clearly the same man, stop and say so before making the rest.

## Always
- Animation only shows what the battle already decided. It never changes a result.
- Pauses shrink at 2× speed. A run should still take 10–15 minutes.
- It runs smoothly on a phone, and every effect has a reduced-motion version.
- No text in art files.
