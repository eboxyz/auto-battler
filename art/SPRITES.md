# Battle sprites

Fighters on the isometric battle stage: one still image each; code does all the motion. Until a sprite exists, the game shows the portrait as a standee, so sprites can arrive in any order. The roster is settled in `docs/design.md` §7.

## Before generating anything

The sibling project `../kamuraocho1989` is still generating sprites with PixelLab from its own `art/SPRITES.md`, in that file's order. **Check `../kamuraocho1989/art/source/sprites/` first.** If a sprite listed below already exists there and is marked `done` in its `art/SPRITES.md`, copy it into `art/source/sprites/<id>.png`, add a row to `art/PROVENANCE.md`, and mark it `imported` here instead of generating a new one. Don't edit anything in the sibling project.

## Spec (match the existing seven)

- 64×64 PNG, transparent background, exactly that size (`npm run art` warns otherwise). Pixel art with crisp pixels: if the generator works at a larger size, downscale with nearest-neighbour.
- Align the lowest visible foot pixel of each new sprite to row 62 on the 64×64 canvas, counting from zero. This leaves row 63 transparent and matches Hai-shu and A-Biao. Check the PNG's alpha bounds after resizing and shift vertically as needed.
- Low top-down view, facing south-east (toward the viewer and to the right). The game mirrors rivals.
- Single-colour black outline, medium detail, moody shading, limited palette.
- Realistic adult proportions, not chibi; cool, gritty 2000s Taipei. Full body from head to shoes, nothing cropped.
- No text, letters, logos or weapons; only the comedic props named in each line.
- References to attach: `art/source/sprites/a_biao.png` and `hai_shu.png` (the approved look) and `art/source/characters/<id>.png` (the character's portrait).
- Shared opening for every description: *full body pixel art character, realistic adult proportions (not chibi), cool gritty 2000s Taipei*. End every description with: *, standing, whole body visible from head to shoes, moody shading, limited palette*. The framing words matter: two sibling-project attempts whose lines ended on a face cue came out as portraits.

Save to `art/source/sprites/<id>.png`, run `npm run art`, and check: one full-body character, not cut off, not chibi, no text, facing roughly toward the viewer and to the right, recognizably the portrait's look.

## Queue (in priority order)

Status: `todo`, `imported`, `done`, or `retry: <note>`.

| # | id | Why now | Description (after the shared opening) | Status |
|---|---|---|---|---|
| 1 | intern | Core | nervous agency intern: a young man around 22, suit two sizes too big, lanyard ID badge, clutching a folder, terrified expression | done |
| 2 | lao_zhou | Core | retired detective: Lao Zhou, a man in his 60s, beige trench coat, grey slacks, toothpick in his mouth, hands in pockets, world-weary expression | done |
| 3 | jackpot | Core | betel-nut stand owner who won the lottery: Jackpot, a man in his 40s, gold chains, gold watch, gold-rimmed sunglasses, flashy gold shirt, cheeky grin | done |
| 4 | a_jian | Yuejian | head bartender and bouncer: A-Jian, a broad man in his 40s, slicked hair, black vest, white shirt and bow tie, holding a cocktail shaker, stern unflappable stance | done |
| 5 | yue_jie | Yuejian | lounge mama-san: Yue-jie, an elegant woman in her 50s, silver-streaked updo, indigo qipao, folding fan held up, poised commanding stance | done |
| 6 | coco | Yuejian | office-lady fixer: Coco, a woman in her late 20s, sleek bob, fitted grey skirt suit, a charm-covered pink flip phone in one hand and a clipboard in the other, sly smile | done |
| 7 | lao_zhang | Yuejian | night market king: Lao Zhang, a stocky man in his 50s, white tank top, stained apron, towel on one shoulder, holding a giant wok, grinning | imported |
| 8 | chen_daishu | Yuejian | land scrivener: Chen Daishu, a woman in her 50s, short practical hair, glasses, beige cardigan over a blouse, holding a carved seal stamp and a red ink pad, precise look | imported |
| 9 | a_jie | Molong | scooter crew leader: A-Jie, a 22-year-old man, bleached spiky hair, sleeveless top showing dragon tattoo sleeves on both arms, ripped jeans, boots, scooter key on one finger, fierce look | imported |
| 10 | xiao_zhen | Molong | tattoo artist: Xiao Zhen, a woman in her late 20s, half-shaved head with long black hair on one side, tattooed arms, black tank top, black inked latex gloves, holding a tattoo machine. The sibling attempt came out waist-up: stress full body, legs and shoes visible | imported |
| 11 | a_hao | Molong | scooter runner: A-Hao, a young man around 20, sticker-covered open-face helmet, windbreaker, cargo pants, sneakers, scooter key in hand | imported |
| 12 | a_xiong | Molong | taxi driver: A-Xiong, a man in his 40s, aviator sunglasses, loud patterned short-sleeve shirt, CB radio handset in hand, toothpick, laid-back swagger | imported |
| 13 | gui_yi | Miaokou | gang accountant: Gui-yi, a sharp woman in her 60s, tight curly perm, reading glasses on a chain, floral blouse and cardigan, holding a wooden abacus. The sibling attempt came out head-and-shoulders: stress full body, legs and shoes visible | imported |
| 14 | a_shun | Miaokou | temple procession drummer: A-Shun, a muscular man in his 30s, red headband, sleeveless tunic, drumsticks in both hands, energetic stance | imported |
| 15 | a_tai | Miaokou | temple festival performer: A-Tai, a young man in a Techno Third Prince deity costume with a big painted festival head, glow sticks in both hands, dancing pose | imported |
| 16 | troupe_runner | Kun-bo's helper (new) | temple procession runner: a wiry young man, plain red festival vest over a white t-shirt, white headband, black pants, cloth shoes, carrying a small blank triangular temple flag, eager stance | done |
| 17 | festival_dancer | A-Tai's helper (new) | festival dancer: a young woman in a glittery temple-festival dance outfit, small painted festival mask pushed up on her head, a glow stick in each hand, mid-dance pose | done |
| 18 | jin_shao | Chapter 1 boss | spoiled rich heir: Jin-shao, a man in his late 20s, pastel pink suit, popped collar, sunglasses pushed up on styled hair, gold watch, arrogant smirk | imported |
| 19 | da_kuai | Chapter 1 boss squad | giant bodyguard: Da-kuai, a huge man, black suit, white shirt, black tie, sunglasses, coiled earpiece cord, hands folded, intimidating bulk | imported |
| 20 | vivi | Chapter 1 boss squad | rich heir's assistant: Vivi, a woman in her 20s, oversized sunglasses, pastel blouse and pencil skirt, a PDA in one hand and a fan of credit cards in the other, bored expression | imported |
| 21 | lao_liu | Chapter 1 boss squad | chauffeur: Lao Liu, a man in his 50s, black chauffeur uniform, peaked cap, white gloves, holding car keys, dignified stance | imported |
| 22 | tian_dong | Chapter 2 boss | property developer chairman: Tian-dong, a man in his 60s, swept silver hair, double-breasted navy suit, a white hard hat under one arm, gold cufflinks, powerful smug stance | imported |
| 23 | tie_ge | Chapter 2 boss squad | construction site foreman: Tie-ge, a burly man in his 40s, yellow hard hat, orange reflective vest over a work shirt, work boots, a length of steel rebar over his shoulder, tough scowl | imported |
| 24 | secretary_lin | Chapter 2 boss squad | political aide: Secretary Lin, a woman in her 30s, sharp black bob, thin glasses, dark pantsuit, a briefcase in one hand and two flip phones in the other, cold efficient look | imported |
| 25 | bao_zhu | Jin Tangchi pack | legendary property flipper: Bao-zhu, a woman in her 50s, huge permed hair, jade bangles, bright floral blouse, cash-stuffed fanny pack, confident laugh | imported |

Not needed for the first playable: Xiaoxiao (`xiaoxiao_agent`, `a_yin`, `xiao_dong`).

Troupe Runner and Festival Dancer have dedicated battle sprites, used by `src/game/content/helpers.ts`.

## Other art

Equipment and team-modifier icons are tracked in `art/ICONS.md`. The Wanhua and Zhongshan route symbols are in `art/source/nodes/`.
