# path106 track note, batch 106

## Summary
1. PathFinder cell classification sweep (all Executed, see Evidence).
   - `tools/probes/PathProbe106.java` (copy of `PathProbe`, the old one is untouched) + `tools/verify-path106.mjs` write `public/research/path106-reference.json` (700 KB, 3147 records): 2800 `cell` records (the unchanged `ayg.a` static cell test, one cell footprint, every registered original id 1..175 x metadata 0..15, five flag combinations: default, avoidsWater, openDoors false, breakDoors, breakDoors + openDoors false; doors carry their upper/lower half) and 347 `path` records (PathFinder on original ids and metadata; a 3 high wall with a 2 high gap holding the block at y 1, every registered id at meta 0, 100+ named states, both door ids with 8 lower metas x 2 hinge halves and the four door flag combinations, trapdoor/fence gate/rail walls and rows).
   - `src/pathfinding.js`: `defaultClassify` now maps the port id to its original id (`toOriginal`) and answers from the executed sweep: `PASSABLE_ORIGINAL` (46 original ids) and `RAIL_ORIGINAL` (27, 28, 66, 157 -> `{passable: true, renderType: 9}`, so the existing -3 branch for a mob not on a rail is now reachable). The iron door is classified `ironDoor` without the `door` flag: native `ayg.a` names only `ajn.ao` (wooden door) for the openDoors and breakDoors flags.
   - `src/path106-b106.test.js`: replays all cell records (2720 of 2800, the rest are the unregistered ids 165-169) and 335 of 347 path records through `getVerticalOffset` / `PathFinder`, plus a named-rules test.
2. Walking-mob door, gate, trapdoor and rail rules: compared against the same records; the door open/closed/hinge/flag, trapdoor (closed passable, open -4), fence gate (open bit) and fence/wall (-3, no jump) rules already matched; the divergences were the iron door flags and rails (below). `PathNavigate` flag wiring was bytecode-read (`vv.a/b/c/e` = avoidsWater/breakDoors/enterDoors/canSwim, defaults true/false/false/false, passed to `ahb.a(...)` in the order `ayg(e,f,g,h)`) and matches `PathNavigate` in the port. No `ai.js`, `entities.js` or `main.js` change.

Fixed (port diverged from native):
- Passable natively, walls in the port: pressure plates 70, 72, 147, 148; signs 63, 68; nether portal 90; end portal 119; fire 51; redstone wire 55; repeaters 93/94; comparators 149/150; redstone torches 75/76; levers 69; buttons 77, 143; tripwire 132 and hook 131; lily pad 111; cocoa 127; flower pot 140; skulls 144; carpet 171; vines 106; stems 104/105; nether wart 115; carrots/potatoes 141/142; double plants 175; saplings 6 (rest of `PASSABLE_ORIGINAL` already matched through the old plant test).
- Rails (27, 28, 66, 157): native -3 for a mob not standing on or above a rail (renderType 9 tested before getBlocksMovement); the port treated rails as solid walls (0), so only the jump rule differed, now identical.
- Iron door: native ignores it for the breakDoors and openDoors-false flags (closed iron door stays 0 for a door breaker; an open iron door stays passable for a mob that may not use wooden doors). Port treated it like the wooden door.

## Evidence
- Executed: every code above (path106-reference.json, `ayg` and the real `aji.b(ahl,III)`).
- Bytecode-read, `b(ahl,III)Z` overrides in the jar (all classes that declare it): `aji` (default `!material.blocksMovement`), `ajd` (true; BlockBasePressurePlate: stone/wood plates `amu`, weighted plates `aol`), `ank` (true; signs 63, 68), `akn` (BlockDoor: `(g(...) & 4) != 0`, g reads the lower metadata, the upper half asks the lower), `akz` (false; fence 85, nether fence 113), `ala` (fence gate: open bit), `alw` (liquids: `material != lava`), `aoe` (trapdoor: `!d(meta)`, closed passes), `aoi` (false; cobblestone wall 139). Class identities come from the executed `cls` field of each record.
- Bytecode-read, `ayg.a` static: Material.air continue; trapdoor sets the water-like flag; water (`ajn.i`, `ajn.j`) -1 when avoiding; `!openDoors && block == ajn.ao` -> 0; renderType 9 branch (entity cell or the cell below a rail continues, else -3); `b(ahl,III)` true continue; `breakDoors && block == ajn.ao` continue; renderType 11, `ajn.be` (fence gate), 32 -> -3; `ajn.aT` (trapdoor) -> -4; lava -2 unless the entity is in lava.
- Port-read: `defaultClassify`/`cachedClassify` shape, `PathNavigate` flags.

## Verification
- `node --test --test-concurrency=2 src/path106-b106.test.js`: 3 pass. Without the `pathfinding.js` fix (copied aside, `git checkout`): 2 of 3 fail.
- 32 files naming pathfinding, defaultClassify, PathNavigate, zombie/golem/mpperf8x, mobrec105: 337 tests, 337 pass.
- `npm run build` once: ok (pathfinding.js now imports `block-registry.js`, already in the bundle via world users).
- Ran the probe: `node tools/verify-path106.mjs` (JDK, jar and libs as the other probes; output dir `tools/research/path106-probe/`).

## Found wrong in the batch 105 list
- Nothing wrong. The follow-up ("a sweep over those materials is open") was right: 46 passable ids, not just snow.

## Follow-ups
- Path records skip the unregistered ids 165-169 and compare inexactly stored blocks (wall torch, some fixed-meta ids) by class only; the cell test itself is metadata-independent for them.
- Only the planner is compared. Opening and breaking doors while walking (`EntityAIOpenDoor`, `EntityAIBreakDoor`) and the move helper over rails or trapdoors are unchanged and not re-proven here.
- Mobs now path through pressure plates and signs, so a plate step by a mob (zombie on a pressure plate triggering it) depends on the entity-in-plate logic of the redstone track; not touched.
- Browser-only: none checked.
