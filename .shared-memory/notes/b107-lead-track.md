# b107 lead track (batch 107, 2026-12-03)

Lead branch `batch107-lead` in `../wt107-lead`, cut from a0dd7ff27 (0.135.0). Released as 0.136.0. Does not claim full parity.

## Merges
mpobjects107, console107, path107, spcopy107, tiles107, mobrec107, mpperf107, credit107, entnbt107, support107, all `--no-ff`, with no conflicts. These files were touched by more than one track and auto-merged: `src/entities.js` (mpperf107, spcopy107) and `src/multiplayer/server-mobs.js` (console107, mpobjects107). Single-track shared files: `src/main.js`, `explosion.js` and `simulation.js` (support107), `ai.js` (spcopy107), `survival.js` (credit107), `server-mob-entries.js` (mpobjects107), `server/server.js` (console107). Rules: `../artifacts/b107-lead/track-rules.md` (the batch 106 rules plus the batch 106 changes tracks may meet). Scopes and agent ids: `../artifacts/b107-lead/scopes.md`. support107 replaced the abilities track: the batch 106 jar scan closed the capability readers, and the server had no double plant rule.

## Verification
- One full `npm test` on the merged tree: 11529 of 11530 pass. The one failure was `bonemeal2-b66.test.js:92` (expected `[175,2]`, got `[0,0]`).
  - Cause: support107 had added a rule in `watchSupportLoss` that removed a double plant half set with no partner or soil, as an onBlockAdded rule. javap shows that neither `ako` (BlockDoublePlant) nor `ajr` (BlockBush) declares `b(ahb,int,int,int)`, so there is no such native rule. The server's bone meal on tall grass sets the lower half before the upper one, and the rule removed the lower half in between.
  - Fix 8ce3ad759: the line is removed and a comment gives the bytecode reason. The double plant support rule for neighbour changes stays.
- Reruns after the fix: the 2 affected files 9 of 9; 80 related files 682 of 682.
- `npm run build` ok; bridge tests ok (5). Logs are in `../artifacts/b107-lead/`. No browser checks.

## Review notes
- `main.js` hunk (support107) is code-read only: fluid writes now reach the neighbour rule through `populationBlocks`, which is in scope there. `node --check` ok.
- `server/server.js` hunk (console107) is code-read only: a respawner's spawn rows wait for their chunk's S26, and the `hset` records are counted in `/netstat`. console107 found that paintings, frames and knots were never counted there, in normal tracking either.
- mpobjects107 uses `orderSeqs`, `isActive` and `ServerVehicles.all` / `cartTrack`; all exist on the merged tree.
- path107's `touch` mode in `entitiesIn`: every older caller passes no mode and keeps the old behaviour.
- mpperf107: the reference and fast paths are equivalent by code read and by the `verify` mode; hashes unchanged.
- credit107: `Survival.tick` still returns the same value; the clearing moved to the end of the update.
- entnbt107: `sameStackItem` compares `rawDamage`, so a raw-Damage stack merges only with the same raw Damage.
- support107 started a full suite once by an empty test file list and stopped it within about 2 minutes.
- Old tests edited by tracks:
  - `entnbt106-items-b106`: `KNOWN_OPEN` is now empty.
  - 11 mpperf mode regexes (86 to 90, 96 to 101).
- New reference files:
  - support107 double plant: 25 KB.
  - path107 door: 575 KB.
  - credit107 timing: 4 KB.
  - spcopy107 revenge: 164 KB.
  - tiles107: 285 KB.
  - entnbt107: 14 KB (damage) and 193 KB (hanging).
  - mobrec107: 1.6 MB (bow) and 1.9 MB (jockey).

## Open
"Still open from batch 107" in `public/research/remaining-gaps.md`.
