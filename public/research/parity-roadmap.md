# Vanilla Java 1.7.10 parity roadmap

**Revised 13 December 2026 · baseline `3a05399b5` · app 0.138.0 plus subsequent fixes**

The target is the behavior of unmodified Java Edition 1.7.10 in a browser. Preserve its rules, timing, quirks and save semantics. Use the supplied Java reference to settle disagreements. Changes to balance, modern Minecraft mechanics and Forge compatibility are outside this plan.

**Start with the three failing entity replays.** Then preserve the time spent in each chunk in singleplayer and compare the same world across an uninterrupted run, a reload and a dimension trip. A reproducible player-reported blocker or data-loss bug takes priority at any point.

[Immediate backlog](#immediate-backlog) · [Milestones](#dependency-ordered-milestones) · [Acceptance runs](#integrated-acceptance) · [Reference catalogues](#catalogue-evidence-and-regeneration) · [Batch history](remaining-gaps.md)

## What changed since the original plan

The original 14 milestones remain the scope. The old sequence started with registry enumeration and building foundations. Most of those foundations now have working paths. The highest risk is that individually correct pieces behave differently when combined, unloaded or restored.

| Earlier assumption | Evidence at this revision | Remaining decision or test |
| --- | --- | --- |
| Enumerate vanilla content | Eleven [catalogues](#catalogue-evidence-and-regeneration) cover registrations, variants and UI surfaces. Several status columns date to batch 19. | Audit actual acquisition, use, rendering and persistence by variant. A mapping only proves identity. |
| Build streaming, structures and dimensions | [Streaming](streaming.md), [structure population](structure-population-world.md), [Nether and End travel](dimensions.md) and [dragon behavior](dragon.md) have implementations and scoped tests. | Compare terrain, residency and return-trip state across exploration orders. Prove the complete Survival route. |
| Build Java save import | The browser imports folders and exports Java ZIPs. `whole-save-import.test.js` and `imported-whole-save-dims.test.js` exercise synthetic saves. | Open edited saves in Java itself, continue playing, then reimport. Account for every conversion loss. |
| Start the Survival and browser pass | [Browser checks](#repeatable-checks) cover startup, failed saves, recovery, a fresh shelter, sleep, hunger and carrot farming. [FoodStats](foodstats-reference.json) matches 40 values in ten snapshots. | The night test supplies setup items and uses bone meal. Natural growth, a full unassisted playthrough and long-term saves remain separate tests. |
| Multiplayer is a future implementation | A [dedicated server and web client](multiplayer.md) exist. The current menu disables multiplayer. The transport is custom. | Keep it paused. Local server tests, browser interoperability and compatibility with a stock Java client are three separate claims. |

Batch 109 is the last numbered [gap report](remaining-gaps.md#done-in-batch-109). Subsequent changes include startup and recovery (`19a05bc69`), pointer-lock fallback and the Survival opening (`86e592d74`, `e1d72809c`), then sleep and hunger (`3a05399b5`). The last full local run at this baseline passed 11,703 tests with one skip. That skip covers three records excluded from the main replay assertion.

## Immediate backlog

Work in this order. R1 and R2 are confirmed replay differences. S1 is a confirmed storage simplification. Collect evidence before changing the behavior covered by S2, B1 and B2.

| ID and state | First comparison | Exit condition |
| --- | --- | --- |
| **R1 · Divergent** | In `src/mobrec109-b109.test.js`, both `b97mr-rider109-player-10967` and `b97mr-rider109-player-flame-10968` first differ in pitch at tick 1. Compare rider position, mounting order and the replay's player copy before changing simulation code. | Both complete traces match. Explain whether the fixture, the running app or both were wrong. Retain a regression for the first differing tick. |
| **R2 · Divergent** | `b97mr-thorns109-pigman-0-10926` first differs in X at tick 177. Compare earlier random draws, AI decisions and movement in order. | All 45 records pass in the ordinary replay loop. Remove the exceptions and obsolete skipped assertion. Keep the original expected outputs. |
| **S1 · Partial** | `src/main.js` uses one inhabited-time counter. `src/inhabit109-b109.test.js` documents a mean for region imports and a separate server implementation. Import adjacent chunks with 3,600,000 and 0 ticks, visit only one, then unload, save and return. | Compare each chunk's value and [local difficulty](difficulty.md) with Java in all dimensions. Test paused daylight, changed world time, whole-save import and export. Migrate older scalar saves explicitly, documenting any history that cannot be recovered. |
| **S2 · Needs evidence** | Compare a working furnace, hopper, scheduled fluid update and a growing crop across a chunk boundary. Run continuously, reload, then repeat with a portal trip. Record which chunks Java actually ticks. | First differing tick, if any, has a reduced fixture. Inventory counts, remaining delays, weather, light and entity ownership match Java at each checkpoint. No lost or duplicated state. |
| **B1 · Needs evidence** | Extend the [night check](bed.md) with a normal generated world. Observe crops through dusk, rain, a full night awake and a separate sleep run. Include a loaded control and an unloaded plot. | Compare growth ages, moisture, light and random-tick eligibility against Java. Distinguish world time skipped during sleep from actual simulation ticks. Verify the respawn point after a reload. |
| **B2 · Partial** | Repeat the existing browser runs on clean profiles. Investigate the intermittent wait for the Apple label in `tools/browser-smoke.mjs`. Record selected stack, command response and label lifetime separately. | The test distinguishes failed delivery from a missed transient label. Document browser versions and repeated results before adding the two longer runs to CI. |

**Reproduce R1 and R2** from the repository root. This runs the comparator on every record, including the ones the normal test omits. At the baseline 42 match and three differ. Both R1 records report Java pitch −3.24330 versus web replay −0.36988. R2 reports Java X 113.47330 versus web replay 113.49973. These are rounded observations. The comparator prints full values.

```sh
node --input-type=module <<'JS'
import { reference109, replayEndermanWolf, firstDivergence } from './src/enderman-wolf-replay.js'
for (const row of reference109.records) {
  const diff = firstDivergence(row, replayEndermanWolf(row))
  if (diff !== null) console.log(row.name, diff)
}
JS
```

## Dependency-ordered milestones

Use the original milestone numbers to find earlier work. **Partial** means code exists and the stated exit still needs proof. **Open** means the integrated comparison is missing. A milestone can contain verified cases without being complete.

After the immediate backlog, take a single world through the following checkpoints. Keep a copy at each one for later comparison.

1. **World continuity.** Generate, explore, save, reload and exchange the world with Java. Resolve state loss before relying on longer runs.
2. **Singleplayer completion.** Use that world to trace ordinary play through progression and return from the End. Reproduce each failure in a smaller scenario, then rerun the original journey.
3. **Client and network completion.** Compare the same scenes and actions visually and audibly throughout development. Once multiplayer resumes, repeat the world transitions with a second player. Keep network differences separate from local simulation differences.

### Carry forward from batch 109

These are leads from the [last batch report](remaining-gaps.md#done-in-batch-109). Reproduce them on the current revision before assigning fixes.

| Area | Next fixture | What to compare |
| --- | --- | --- |
| Player copy | Let a burning player enter water while another dimension is active. | Fire duration and health on the simulated copy and on return. Compare a run that never leaves the dimension. |
| Random ticks | Pair the existing empty-world fire case with a player close enough to keep the chunk ticking. | Eligible chunks, tick selections and resulting state. Keep the empty-world result as the negative control. |
| Redstone and paths | Two entities cross a plate beside a door on the same tick. Repeat with their update order reversed. | First power transition, door state and the second entity's path. Change ordering only if the reference outcome differs. |
| Client | Load a damaged item beyond normal durability into an anvil. Transfer it, close the screen and reopen. | Display, cost, stack count and saved Damage against the [item data](item-parity-catalogue.md) and Java fixture. |
| Dedicated server | Rejoin while carts and boats enter a column that has yet to stream. Then unload and revisit it. | One identity and one update per entity, correct passenger order and no duplicate spawns. Check the reported End terrain cutoff separately with edge seeds. |

### 1. Establish repeatable comparisons and world continuity

| Original milestones and packages | Current state | Required evidence to close |
| --- | --- | --- |
| 1 · Coverage · PLAN-01–03i | Partial. Registries and scoped probes exist. | Reconcile the [coverage index](parity.md) with current tests. Give each behavior and variant a status, reference, test and known exception. Record unsupported entries explicitly. |
| 2 · Simulation · WORLD-01/02, SIM-01, SAVE-01–08 | Partial. Streaming and tick persistence exist. Start with S1–S2. | Compare negative coordinates, chunk edges, scheduled update order, randomness, entity transfer and the singleplayer server copy. Exercise save failure, recovery and migration alongside ordinary reloads. |
| 8 · Generation · GEN-01–06 including GEN-05a–i | Partial. [Generation](generation.md), [decoration](biome-decoration-audit.md) and [Superflat](superflat.md) have reference cases. | For every world type, compare biome, block, metadata, light, structure pieces and loot on fixed seeds. Replay each exploration order against Java with that same order, including partly populated imports. |
| 11 · Saves · WORLD-03a–g | Partial. [Anvil](region-file.md), [level.dat](level-dat.md) and [region conversion](region-import.md) exist. Start paired save tests immediately. | Pass the interchange run below. Cover player state, inventories, tags, maps, stats, scoreboards, entities, tiles, pending ticks and all dimensions. No silent truncation or replacement of unknown data. |

### 2. Verify connected gameplay

Start these comparisons on small fixtures while world work proceeds. Repeat them in streamed worlds once S1–S2 pass.

| Original milestones and packages | Current state | Required evidence to close |
| --- | --- | --- |
| 3 · Player · PLAYER-01 | Partial. [Beds](bed.md), [difficulty](difficulty.md), [Adventure](adventure-mode.md) and [Hardcore](hardcore.md) have scoped evidence. | Replay movement, collision, swimming, damage attribution, effects, hunger, recovery, XP, death and respawn across modes and difficulties. Compare HUD, inventory and saved state. |
| 4 · Content · RECIPE-01, PLAN-03 | Partial. Creative listings and fixed recipe samples exist. | Test acquisition, placement, use, drops, metadata and storage. Cover special recipes, damaged items, NBT, invalid grids, Creative search, pick-block and stack transfers. |
| 5 · Automation · REDSTONE-01–04, STORAGE-02 | Partial. [Live circuits](redstone-live.md), [pistons](piston-live.md) and [hoppers](hopper.md) exist. | Compare per-tick power, neighbor order, moving blocks, inventory transfer and cooldowns in clocks, sorters and sensors. Repeat at borders and after reload. |
| 6 · Progression · PROG-01–04b, BREW-01 | Partial. Batch 109 fixed several unusual [inventory](inventory.md) cases. | Compare enchanting offers, anvil costs, brewing, effects and beacon ranges. Replay raw Damage and unusual counts in the browser, including shift-click, closing and reopening. |
| 7 and 10 · Entities and transport · ENTITY-01, VILLAGE-01, VEHICLE-01/02, RAIL-02 | Partial. R1–R2 remain open. | Compare [spawn populations](natural-spawning.md), paths, doors, breeding, taming, trades, equipment, drops and despawn. Include boats, carts, mounts, passenger order, fishing, hanging entities and transfer between chunks. |
| 9 · Dimensions and endgame | Partial. Portal and boss code exists. Depends on 2, 6–8 and 11. | Verify portal search, scaling and cooldown, fortresses, strongholds, End arrival, boss state, credits and return. Compare saves before travel, during a stay and on return. Pass the unassisted run below. |

### 3. Verify the client and multiplayer separately

Start reference captures now. Keep singleplayer usable throughout. Multiplayer remains part of the full target even while public access is disabled.

| Original milestone | Current state | Required evidence to close |
| --- | --- | --- |
| 13 · Interface and commands | Partial. [Controls](controls.md), [inventory](inventory-player.md), [commands](commands.md) and [stats](stats.md) have scoped tests. | Compare every reachable screen, tooltip, focus transition, shortcut, setting, language, chat action and debug overlay. Test selectors, permissions, game rules, teams, scoreboards and achievements separately for integrated and dedicated profiles. |
| 13 · Presentation · FX-01 | Partial. [Models](models.md), [lighting](light-engine.md), [sound](sound.md), [music](music.md) and [resource packs](resource-packs.md) exist. Native pixel comparison remains open. | Match fixed scenes by camera, FOV, GUI scale, time, weather, assets and graphics settings. Compare geometry, animation, particles, overlays, transparency and text. Compare audio event, position, timing, pitch and volume. Publish the captures and explain remaining differences. |
| 12 · Multiplayer | Paused. Local custom server behavior has tests. Stock-client interoperability is open. | First verify two local clients across join, prediction, corrections, inventory, tracking, travel, death, reconnect and restart. Then test protocol, session, permissions, server list and LAN behavior against a stock 1.7.10 counterpart in each claimed direction. Document required browser transport or companion software. |
| 14 · Integrated acceptance | Open. Shorter browser runs exist. | Complete every run below on one recorded revision, resolve outstanding differences and publish a scope and exceptions report. |

## Integrated acceptance

Keep command-assisted fixtures separate from normal play. Record checkpoint saves and the first differing tick or frame. For nondeterministic cases, record the inputs and compare repeated outcomes against the Java distribution. Do not force independently random runs to have identical histories.

1. **Survival.** Start a fresh Default world with no commands, item grants, teleports or runtime changes. Gather, build, farm, survive a night, travel, complete the Nether and End progression, return through credits and verify the Wither encounter. Quit and reopen at each major transition. Compare inventory, XP, stats, world changes and respawn.
2. **Creative and other modes.** Build a reference world from the Creative inventory. Include all major block families, containers, moving mechanisms and entity interactions. Reload and revisit it. Verify Adventure restrictions and Hardcore death in separate copies.
3. **Interchange.** On disposable copies run Java → browser → Java and browser → Java → browser. Open and advance each save in both runtimes. Compare decoded state, future updates and conversion reports. Distinguish native omissions from browser losses.
4. **Client and endurance.** Repeat fixed scenes and long exploration on named browser and hardware profiles. Compare input, rendering and audio against Java. Log frame times, heap after revisiting areas, storage growth, recovery and lost-context behavior. Treat speed as a separate measurement from simulation correctness.
5. **Network.** Once resumed, run the same save with two clients, disconnect one during a transfer, restart, rejoin and compare both views with authoritative state. Record custom and stock interoperability results separately.

**Completion rule.** Each claimed behavior needs a reproducible reference, a passing regression and an integrated observation where visible. Mark differences as divergent, missing, untested or browser-limited. Record platform substitutions such as file pickers, pointer lock and browser permissions. Track unavailable external services and demo-only behavior explicitly. Any unresolved exception limits the claim to the tested scope. A passing singleplayer release leaves the full multiplayer target open.

## Repeatable checks

Run from the canonical `game/` checkout after `npm ci`.

| Command | What it establishes |
| --- | --- |
| `npm test` and `npm run test:bridge` | Port regressions, checked-in Java replays and collaboration tooling. Inspect exclusions and skipped cases. |
| `npm run build` then `npm run test:browser` | Production startup, movement, resource fallback, storage failure, backup, retry and reload. |
| `npm run test:survival` and `POINTER_LOCK=missing npm run test:survival` | Default world opening through a lit shelter and reload. The driver fixes spawn and drop randomness and aims the camera. |
| `npm run test:night` | Controlled Superflat sleep, food and farming cases with commands and initial hunger values. |
| `MC_RESEARCH=../tools/research node tools/verify-food-stats.mjs` | Re-executes the supplied Java class with a local JDK and rewrites the reference file. Review any changed expectations before accepting them. |

The current CI workflow runs the Node, bridge, build and production browser checks. The two longer playthroughs are local checks. Keep original-class execution, bytecode inspection, port-only regression tests and browser observations separately labeled. Pin the Java client to SHA-1 `e80d9b3bf5085002218d4be59e668bac718abbc6`. Record the JRE version for any order-sensitive result.

## Catalogue evidence and regeneration

Use these as audit lists. Counts describe the reference inventories, never the fraction of the game finished.

| Surface | Reference scope |
| --- | --- |
| [Blocks](block-parity-catalogue.md) and [metadata](block-metadata-catalogue.md) | 171 base registrations and 2,736 raw ID/metadata combinations. Distinguish valid states, aliases and invalid values. |
| [Items](item-parity-catalogue.md) and [recipes](recipe-parity-catalogue.md) | 315 item registrations, 606 Creative search entries, 317 ordered crafting entries and 22 furnace inputs. |
| [Entities](entity-parity-catalogue.md), [biomes](biome-parity-catalogue.md) and [structures](structure-parity-catalogue.md) | 57 numeric registrations, 61 occupied biome slots, five structure start IDs and 48 piece IDs. |
| [Commands](command-parity-catalogue.md), [rules](gamerule-parity-catalogue.md), [GUI](gui-parity-catalogue.md) and [settings](settings-parity-catalogue.md) | 48 command registrations across profiles, nine rules, 58 GuiScreen classes including bases, 44 options and 32 key bindings. |

Each catalogue names its generator. Regenerate the relevant tables with the corresponding `tools/build-*-catalogue.mjs` script. Refresh original evidence separately with the named verifier and pinned local inputs. Keep the original JAR, mappings and extracted classes out of the web build.

## Maintaining the roadmap

For each change, update the active row and link the detailed result from [coverage](parity.md) or the [batch log](remaining-gaps.md). Record the revision, Java hash and runtime, browser, seed, mode, rules, starting state, actions, expected and observed values, first difference, test command and remaining exceptions. Move closed work to history. Preserve old IDs for cross-reference.

The owner-approved sequence dates to 1 November 2026. The original execution tracker, including its version-specific notes and dependency IDs, remains available with `git show 3a05399b5:public/research/parity-roadmap.md`.
