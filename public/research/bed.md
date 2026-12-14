# Beds (1.7.10)

Ported from BlockBed (`ajh`), ItemBed (`abg`), EntityPlayer sleep/wake (`yz`), World (`ahb`) and WorldServer (`mt`). Code: `src/bed.js` (pure rules, `Beds` watcher, `BedSleep` state), wired in `src/main.js`, `src/player-edit-simulation.js`, `src/block-break-simulation.js`, `src/block-textures.js` and `src/scene.js`.

## Ids

Internal block 138 = Bed (`138: same(26)` in the block registry); item 355 maps to internal item 472. Creative tab: Decoration. Recipe: three wool over three planks gives one bed. Metadata: bits 0-1 facing, bit 2 occupied, bit 3 head.

## Rules

- Hardness 0.2, height 9/16, light opacity 0, stone sound, not opaque; explosion resistance 0.2.
- Placement: top face only, facing from yaw; both cells must be replaceable with solid tops below. Breaking either half removes the other; one bed drops from the foot half, the head drops nothing.
- Sleeping: status messages, 0.2 x 0.2 lying box, "Leave Bed" button, sleepTimer to 100. On the next world tick, time skips to morning only if `doDaylightCycle` is enabled. Weather clears in either case (WorldServer.tick, `mt.b`). Leaving early with Escape or Leave Bed sets the bed spawn and keeps the wake fade (NetHandlerPlayServer, `nh.a(jj)` action 3). The spawn point is verified on respawn; otherwise "Your home bed was missing or obstructed" and world spawn. Spawn and sleeping state are saved.
- Lying render (bytecode-read RenderPlayer, RenderGlobal and EntityRenderer): the player model lies on its back with its feet 1.8 from the entity position (`func_71013_b`), turned `bK` (90/0/270/180 by bed direction), 90 about z and 270 about y, drawn at posY - 0.2. RenderGlobal draws the sleeper in first person too. The bed view sits at posY + 0.12 (0.3 lift, -0.42 offset), looking level towards the bed foot. F5 has no back-off while sleeping. The head keeps the yaw and pitch frozen at bed entry (`isMovementBlocked` skips the old-AI `rotationYawHead` copy, GuiSleepMP releases the mouse, and `renderYawOffset` stays inside its 75 degree clamp), so ModelBiped turns it by `rotationYawHead - renderYawOffset` and `rotationPitch`. The sleeper casts its shadow in every view (`RenderManager.func_147939_a` calls `doRenderShadowAndFire` for each rendered entity): at the entity position, shadow size 0.5, centre `posY + height / 2` = posY + 0.1 for the 0.2 box. Over a bed it lands on the floor cell inside the bed, so it is mostly hidden. Not native: clicking a bed glides the camera into place.
- Zombie-villager cure boost: `BOOST_BLOCKS` includes the bed.

## Native evidence

`tools/probes/BedProbe.java`, run by `tools/verify-beds.mjs` (needs `MC_RESEARCH`), drives the unchanged classes of `minecraft-1.7.10.jar` and writes `bed-reference.json` (1,298 records). `src/bed.test.js` replays them.

## Limits

The local Chrome check (`npm run test:night`) covers daytime refusal, voluntary exit, frozen night and normal dawn in singleplayer. Villages and mob sleeping have no bed logic. Full parity remains unfinished.

Batch 73 (docs sweep, 2026-11-14): checked: the sleep, spawn-point and missing-bed message rules still stand; the server mirror is `multiplayer/server-sleep.js` (batch 66), and the sleeper box and eye are `BedSleep.boxY` and `sleeper-eye.js`.
