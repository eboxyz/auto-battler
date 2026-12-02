# Taipei Battler (working title)

A phone-first, solo roguelike autobattler using original characters and assets from Taipei 2004.

Status: in development. Steps 1–3 of the [implementation plan](docs/plan.md) are done: the scaffold, imported art, a deterministic combat engine with tests and a balance sim, and the battle screen. The app currently opens a battle lab (pick a squad and an encounter) and a roster browser. In dev, `?fight=<preset>/<encounter>` jumps straight into a fight.

- Design (source of truth): [docs/design.md](docs/design.md)
- Implementation plan: [docs/plan.md](docs/plan.md)
- Roster and art inventory: [docs/roster-and-art.md](docs/roster-and-art.md)
- Battle sprite queue for Codex: [art/SPRITES.md](art/SPRITES.md)
- Art provenance: [art/PROVENANCE.md](art/PROVENANCE.md)

Original project: `../kamuraocho1989` (read-only; assets are copied, not referenced at runtime).

## Run it

```sh
npm install
npm run dev          # http://localhost:5173
npm run dev:phone    # also serves on your LAN for testing on a phone
npm test             # engine and content tests
npm run sim          # balance sim: win rates and fight lengths (add -- --chars, --items or --mods for more)
npm run sim:runs     # whole runs played by a simple bot (-- --events for event routes, -- --leader=lao_zhou)
npm run art          # process art/source into public/art and the manifest
```
