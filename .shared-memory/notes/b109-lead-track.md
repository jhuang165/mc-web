# b109 lead track (batch 109, 2026-12-03)

Lead branch `batch109-lead` in `../wt109-lead`, cut from e43a60b4d (0.137.0). Released as 0.138.0. Does not claim full parity.

## Merges
fire109, path109, console109, inhabit109, mpperf109, spcopy109, entnbt109, mpobjects109, support109 and mobrec109, all `--no-ff`. Rules: `../artifacts/b109-lead/track-rules.md`. Scopes and agent ids: `../artifacts/b109-lead/scopes.md`. inhabit109 replaced the credit track.

One conflict: in `src/explosion.js`, the return line of `explosionOutcome`. mpperf109 had changed the flaming loop to indexed reads, and support109 had added `pops`. Both were kept (4011d2e70). The explosion and support tests pass in mode on and in mode verify (64 of 64).

Auto-merged shared files:
- `simulation.js`: fire109 and inhabit109.
- `server-mobs.js`: inhabit109, mpobjects109 and support109.
- `server-vehicles.js`: console109 and mpobjects109.
- `server-support-loss.js`: mpperf109 and support109.

Lead commit 600e0ede5: `spcopy108-b108`'s run seeds `Math.random` with `JavaRandom(108)`, as `spcopy107-b107` does. spcopy109 found the test flaky: it failed 5 of 14 runs. A seed sweep found that seeds 108, 1 to 8 and 11 pass 9 of 9. Seed 9 fails 2 tests and seed 10 fails 1.

Lead commit c83537e26 seeds `corpse81-b81`'s live dragon test (see Verification).

## Verification
- One full `npm test` on the merged tree: 11696 of 11698 pass, 1 skipped (mobrec109's three documented open records). The one failure was `corpse81-b81` "live dragon: the part takes no Sharpness ..." (197 against 192: the hit landed on a body part in one world and the head in the other). The test fails 1 of 40 runs on 0.137.0 and 1 of 30 on the merged tree, and passes alone 5 of 5. Its dragon's own Entity.rand comes from Math.random (`setDragonRandom` seeds only the AI). Lead commit c83537e26 seeds Math.random for both worlds from one seed (`CORPSE81_SEED`, default 81). Seeds 81 and 1 to 9 pass, the default passes 40 of 40 runs, and the file passes 5 of 5.
- `npm run build` ok (`projectiles.js` now imports `horse.js`; no cycle). Bridge tests: 5 ok.
- Logs: `../artifacts/b109-lead/full-test.log`, `build.log`, `bridge.log`. No browser checks.

## Review notes
- **fire109:** `hardcoreTick(this)` runs after `this.hardcore` is set in the simulation constructor. `setDifficulty` keeps 3 on a hardcore server.
- **console109:** the `server/server.js` hunks are code-read only. `mobWatch(ws).mob` is a function. `holdMessage` only drops packets from a message, so the wire bytes are unchanged; only the `/netstat` counts change.
- **inhabit109:** `ServerInhabited.tick` is idempotent within a tick (`villageStep` and `tick` both call it). The whole inhabited map is saved in world.json.
- **mpperf109:** every `explosionOutcome` caller passes array rows. `fast109` defaults to on in the browser too. The heap figures were measured before mobrec109 added three per-move fields (`preMoveX/Y/Z`). They copy existing number references, but no one re-measured.
- **spcopy109:** the wear replay rolls Unbreaking on the live player's own random. The shadow's fire burn-down ignores water.
- **entnbt109:** `itemFromOriginalRaw` and `validRawDamage` exist. The brewing transfer change also applies to normal stacks.
- **mpobjects109:** `minecarts.js` and `boats.js` have `tickOne`. `mobs.tick()` runs before `vehicles.tick()` in the simulation. `afterRiders` only ticks vehicles the walk did not reach. `blockers()` is rebuilt per vehicle.
- **support109:**
  - `PopulationBlocks.neighbours` now queues a nested call instead of dropping it, for every caller, not only explosions. Vine faces and cocoa removal use `world.put` (no `onChange`), as natively with flag 2.
  - The pops are held only around the callers' apply loops (`server-mobs.js`, `explosion-simulation.js`, and the support108 test replay).
- **mobrec109:**
  - `projectiles.js` now imports `horse.js`; the build passed.
  - A legacy rider runs `mobThink` only when `ridden` gets `t`; the walk passes it.
  - Self-Thorns from a mob's own arrow sets the mob as its own attacker, as natively (executed record).

Tracks that ran wide or wrong file lists:
- inhabit109 started a full `node --test` once through an empty file list and stopped it at once.
- spcopy109 ran 54 files (503 of 504; the one failure was the spcopy108 flake).
- mpobjects109 ran 69 files (714 of 714).
- mobrec109 ran 71 files. Two failed: one real, which it fixed, and `horse89-b89` once, which then passed 5 times.

Old tests edited by tracks:
- `mobrec108-b108` first test: now radius 3, because native clamps the radius to 3 and up.
- 11 mpperf mode regexes (86 to 90, 96 to 101) gained `mode109`.
- `horse90-b90`: a `carts.tickOne` hook.
- `boatray88-b88`: a regex for the walk's `tickOne` call.
- `mpriding2-b62`: the cart stops once on picking up the cow, as in the batch 47 `cart-cow-mount-ba` note.
- `support108-b108`: hold and release around its apply loop.

New reference files:

| Track | Files |
|---|---|
| path109 | 688 KB (walks), 192 KB (door) |
| console109 | `console109-reference.json` |
| spcopy109 | 124 KB (hits), 245 KB (legacy) |
| entnbt109 | about 1 MB jsonl |
| mpobjects109 | order and chunk hang |
| support109 | 1278 records |
| mobrec109 | five `enderman-wolf-b109mr-*` files, each under 2 MB |

## Open
See "Still open from batch 109" in `public/research/remaining-gaps.md`.
