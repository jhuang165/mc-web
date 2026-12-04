# b108 lead track (batch 108, 2026-12-03)

Lead branch `batch108-lead` in `../wt108-lead`, cut from 8a6f01f45 (0.136.0). Released as 0.137.0. Does not claim full parity.

## Merges
fire108, mpobjects108, credit108, console108, spcopy108, mobrec108, mpperf108, path108, support108, entnbt108, all `--no-ff`, with no conflicts. These files were touched by more than one track and auto-merged: `src/main.js` (credit108, spcopy108 and entnbt108, one or two lines each), `src/away-world.js` (fire108, spcopy108) and `src/multiplayer/server-mobs.js` (mpobjects108, mobrec108). Single-track shared files: `explosion.js` (support108), `entities.js` and `mpperf95-fast.js` (mpperf108), `ai.js` (spcopy108), `survival.js` (entnbt108), `redstone-live.js` (path108), `fire.js` (fire108), `server/server.js` (console108). Rules: `../artifacts/b108-lead/track-rules.md` (the batch 107 rules plus the batch 107 changes tracks may meet and a javap check before any block rule). Scopes and agent ids: `../artifacts/b108-lead/scopes.md`. fire108 replaced the tiles track.
- mpperf108's first result (skipping stores of unchanged entity doubles) had no measured heap gain and added branches to hot paths. It was sent back; the branch reverts it (87c9de274) before the merged work.

## Verification
- One full `npm test` on the merged tree: 11617 of 11619 pass. Both failures were flakes, and each passed alone:
  - `spcopy107-b107.test.js:44` ("a dead placer is no target", x 9.59). The away zombie's Entity.rand is seeded from `Math.random` (unseeded natively), so its wander or the blast could leave it west of x 11. It failed 3 of 8 runs on 0.136.0 alone.
  - `spider.test.js:47`: the spider's 1 in 100 forget roll in light (`legacy-creature.js`) on its unseeded random met the after-hit check.
  - Fix a67add0ef: the spcopy107 runs draw `Math.random` from one fixed seed (107), and the spider's random is seeded (47). Over 20 seeds the spcopy107 assertions failed once (seed 118: a dead or far placer is pursued like a live one), the same on 0.136.0; it is listed as open. Over 40 seeds the spider check failed 3 times, all on the forget roll.
- Reruns after the fix: the 2 files 17 of 17.
- `npm run build` ok; bridge tests ok (5). Logs are in `../artifacts/b108-lead/`. No browser checks.

## Review notes
- `main.js` hunks are code-read only: credit108 passes `survival.combat.fighter()` to `statsLive.death` in single player; spcopy108 replays when only `playerDelta` exists (`replayPlayerCommands` reads `queue ?? []`); entnbt108 draws the icon from `rawIconDamage`.
- `server/server.js` hunks (console108) are code-read only: `respawnGate` / `rowGate` for `dispEnts`, `ws.netHang` for the respawn's hanging ids.
- fire108's `fire.L.difficulty` getter in `away-world.js` reads `cmds`, which exists before the first fire tick.
- mobrec108's `ServerInhabited` reads `host.ticks`, `host.time` and `host.rules.chunkRadius`; the Nether host inherits them from `sim` (`Object.create`). It builds one small array and string per server tick.
- mpobjects108's hanging unload runs only with `world.tickResident`, which the shipped server never sets.
- support108's `supportCascade` writes only to an overlay of the world. The door rule's real-world `put` needs the `powered` / `providesPower` options, which the cascade does not pass. The new redstone default in `itemDropped` reaches ids 107 to 114 only; 119 to 131 keep their own cases.
- path108: with `deferTiles` the plate scan moves to `updateTileEntities`; the away run and the tests without `deferTiles` sense in `endTick` as before.
- spcopy108's trace path adds an entry only when the dimension or position changes, capped at 60000 entries (300000 numbers).
- entnbt108's `smeltsNatively` passes every stack without a raw Damage, and `hasRawStack` routes only raw-Damage grids to the native table.
- Tracks that ran wide file lists: console108 started the whole suite once through a zsh glob and stopped it; entnbt108 ran 318 related files (3147 of 3148, the one failure `horse89-b89` passed alone).
- Old tests edited by tracks:
  - `explosion.test.js`: two cases get `neighbours: false` (CreeperProbe's fixture world notifies no neighbours).
  - `offline87-b87`'s server.js text regex: console108 wrote its check as `'hset' in m`.
  - 11 mpperf mode regexes (86 to 90, 96 to 101) gained `mode108`.
- New reference files:
  - fire108 humidity: 67 KB.
  - credit108 fall: 9 KB.
  - spcopy108 reach: 98 KB.
  - mobrec108: 1.7 MB (arrow), 0.9 MB (sun) and 124 KB (jockey).
  - path108 plates: 110 KB.
  - support108: 77 KB.
  - entnbt108: 45 KB (raw), 46 KB (recipes) and 6 KB (smelt).

## Open
"Still open from batch 108" in `public/research/remaining-gaps.md`.
