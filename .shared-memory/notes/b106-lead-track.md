# b106 lead track (batch 106, 2026-12-03)

Lead branch `batch106-lead` in `../wt106-lead`, cut from b5ab318b7 (0.134.0). Released as 0.135.0. Does not claim full parity.

## Merges
spcopy106, credit106, mpobjects106, abilities106, mpperf106, path106, console106, mobrec106, entnbt106, tiles106, all `--no-ff`, with no conflicts. These files were touched by more than one track and auto-merged: `src/main.js` (spcopy106, abilities106, console106), `src/entities.js` (mpperf106 `pushOutOfBlocks`, tiles106 equipment drops), `src/multiplayer/server-mob-entries.js` and `server-mobs.js` (mpobjects106, console106). Rules: `../artifacts/b106-lead/track-rules.md` (the batch 105 rules plus the batch 105 changes tracks may meet). Scopes: `../artifacts/b106-lead/scopes.md`. path106 replaced the horse track: riding is well covered, and the move checks wait on the user's decision.

## Verification
- One full `npm test` on the merged tree: 11449 of 11452 pass. The three failures were old tests:
  - `villager.test.js` "iron doors and open or missing doors are left alone". Villagers set `setBreakDoors(true)`, and `ayg.a` applies that flag only to `Blocks.wooden_door`. On main the port treated the iron door as a door, so the villager's path ran into the closed iron door's cell and stopped there; a trace on b5ab318b7 shows the path through `[66,0,64]`. With path106 the iron door blocks, and the villager walks round the end of the wall. The test now asserts that it never enters the door cell. The meta and doorUpdate assertions are unchanged.
  - `regionimport76-b76.test.js` expected an orb of Age 6000 to be lost at import. entnbt106's executed rows show that it loads.
  - `cmd-exec-b83.test.js` was a flake already on main: it also fails on b5ab318b7 in game/. A tagless Ozelot summon makes two kittens one time in seven, and they join the list ahead of the ocelot (command-host.js), so `entities[0]` was a kitten with no `air`. The test now reads the summoned mob, which is last.
- Rerun of the fixed files: 27 of 27 pass, and `cmd-exec-b83` passed 10 runs in a row.
- `npm run build` ok; bridge tests ok. Logs are in `../artifacts/b106-lead/`. No browser checks.

## Review notes
- `main.js` hunks are code-read only:
  - spcopy106: `giveStashDeathBody(active, body)` at the end of `giveDeathBody`.
  - abilities106: `flyingFromS39`, and `flying = false` in `respawnPlayer`.
  - console106: `xpLostAtDeath` empties the experience at the respawn.
  - `node --check` ok.
- `server/server.js` hunk (console106) is code-read only: at an `abilities` respawn message, the respawner's mob, item and orb rows are written to `/netstat` and not sent.
- `TrackerEntry.dryStart` collects through `emit`. `ObjectEntry.emit` and `SharedEntry.emit` both reach the `dry` check, and the item metadata row is caught as well. The last-sent fields are put back afterwards.
- credit106 imports `KillCredit` from `server-combat-tracker.js` into `stats-live.js`. That module imports nothing, so it is safe in the browser.
- path106 imports `toOriginal` from `block-registry.js`, which imports only `world.js`, so there is no cycle. `defaultClassify` results are cached per id.
- mobrec106: every hit's knockback reaches the server copy through `survival.serverPlayer` (`player-knockback.js`), so the S12 copy motion holds for player and projectile hits as well as mob hits.
- tiles106's `stackCount` reaches `dropMob` because every consumer passes the event as its last argument (`living-simulation.js`, `server-mobs.js` `spawnLoot`, the replay). `toLiveStack` carries the count.
- Old tests edited by tracks:
  - `mphealth-b60`: the client's experience at death.
  - `mpstats2-b64`: a state the server never produces.
  - `mpobjects105-b105`: the status inside the mob's update.
  - `tiles99-b99`: an id 0 Item is dead on load.
  - `entnbt105-b105`: `KNOWN_OPEN` is now empty.
  - 11 mpperf mode regexes.
- New reference files:
  - path106: 696 KB.
  - tiles106: 532 KB.
  - entnbt106: 96 KB and 128 KB.
  - mobrec106 skeleton: 1.3 MB.

## Open
"Still open from batch 106" in `public/research/remaining-gaps.md`.
