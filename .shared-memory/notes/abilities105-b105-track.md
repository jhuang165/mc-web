# abilities105 (batch 105): game type applied at S01/S07, allowEdit stored, void fog reads the flag

## Summary
- `src/ability-flags.js`: `gameTypeCapabilities(mode)`, `joinGameType(mode, s39)` (S01 then S39), `respawnGameType(mode)` (S07), `allowsEdit(modeAllows)`; `applyGameType` (S2B reason 3) now also rewrites allowEdit. allowEdit lives in its own module variable (S39 never carries it; `abilityFlags()` keeps its old shape).
- `src/multiplayer/abilities.js`: `abilityRecordFields(m, mode, respawn)`; the one-argument form is the old S39-only rule.
- `src/main.js` (shared, code-read only): import line; join and dimRespawn pass the mode to `abilityRecordFields` (S07 flag set); `client.onAbilities` calls `respawnGameType(survival.mode)` when the S39 carries a same-dimension respawn; the client's `mayHit` reads `allowsEdit(!survival.adventure)` then `adventureExempt`; the potion/fog view's `creative` is `isCreativeMode(mode === "creative")`.
- Test `src/abilities105-b105.test.js` (5 tests).

## Evidence
- Bytecode-read `bjb.a(hd)` (S01): builds `bje`, the world and the player, ends with `bao.c.a(hd.e())` (setGameType). `bjb.a(hs)` (S07): always builds a new `bjf` and (via `bao.a(int)`) a new `bjk`, then ends with `bje.a(hs.e())`. `bao.a(int)` also runs `bje.a(yz)` = `k.a(player.bE)` (the old game type on the new player) before that.
- Bytecode-read `ahk.a(yw)`: creative sets c, d, a (allowFlying, isCreativeMode, disableDamage) true; else clears those and b (isFlying); then `yw.e = !isAdventure()`. So allowEdit is written only by a game type, never by S39 (`hk` has four flag bits and two speeds).
- Bytecode-read bje `a(IIII)` / `b(IIII)`: Adventure gate (`k.c()` then `bjk.d(III)`, which reads allowEdit) and the Creative sword refusal read the MODE (`k.d()`); the port already matches (`player-edit-simulation.js`).
- Port-read: the server sends S39 before S07 (`server-survival.respawn`), so natively that S39 reaches the OLD player and S07's new player ends with the game type's rewrite of a fresh set (isFlying false). Before this batch the client kept the S39 flags after a respawn; with the server's own flags the end state is the same, so no observable change with this server, but a non-vanilla S39 is now wiped as natively.
- Port-read: allowEdit and `survival.adventure` both derive from the mode (S01 record mode, S07 record mode, S2B setGameMode), so Adventure break/place on the client already followed the mode; placing is gated by `canPlayerEdit` = allowEdit or a held stack, true for any held item in 1.7.10 (`right-click-swing.js`).
- Bytecode-read `blt.a(int, float)` (setupFog): `yw.d` (isCreativeMode) decides whether the void-fog term is skipped. The port passed the game mode: now the S39 flag. Executed in the test (voidFogFar with S39 flag vs mode).
- Bytecode-read scan of every class in the jar for `getfield yw.a..e` (see Follow-ups): the client-side readers are bao.ao/Y (batch 103/104), bey/bfq, blk.e/t (flight, FOV: `flying` already the isFlying copy), blt (fog, now fixed), item classes (batch 103) and server-side Block/Container classes.

## Verification
- `node --test --test-concurrency=2 src/abilities105-b105.test.js src/abilities100..104-b10x.test.js`: 27 pass at the first commit; after the fog commit `abilities105 + void-fog.test.js`: 10 pass.
- Fails without the fix: the new exports do not exist before; fog assertion differs (old code used the mode). Not run as a separate revert.
- No full `npm test`, no build (no new import reaches a `node:` module: `ability-flags.js` and `abilities.js` import only each other).

## Found wrong in the batch 104 list
- The lead's brief said "the server sends S39 after S07"; the code and the batch 104 note have S39 before S07 (pinned by tests). Followed the code.

## Follow-ups
- Not run in a browser: the main.js hunks, void fog in a creative/survival-flag mismatch, S07 respawn.
- `flying` (main.js local) is still taken from the S39 only; a native S07 clears isFlying, which the server's `flying: false` already provides.
- Server-side creative-flag reads (Block.onBlockHarvested drops, ItemStack.damageItem) belong to server code, which reads the server mode; not audited for the client.

## Jar scan result (completed after the first draft; Bytecode-read, all 1783 classes, `getfield yw.a..e`)
- Client-run readers beyond those above: `yz.q(sa)` (interactWith: restores/keeps the stack by `isCreativeMode`) - the port does not predict entity interaction on the multiplayer client (server decides, S2F follows), so nothing to fix; `yz.D()` (portal wait, disableDamage) and `sv.C()` / `yz.a(float)` (drowning, exhaustion) act on the server's player; `yz.g_`, `yz.aC`, `yz.as`, `yz.e`, `sv.e` read isFlying (the port's `flying` copy); `yz.b(float)` (fall) reads allowFlying; `yz.e(III)` / `yz.a(IIIIadd)` read allowEdit (consistent with the mode). `hk`, `jh` (S39 / C13 ctor), `nh` (server C13 handler) are the packets.
- Server-side only: item `a(add, ahb, yz)` classes (batch 103), Block harvest/activate classes, entity `c(yz)` / `a(yz)` interact handlers (leash, mounts), `zw` / `zc` (item entity pickup).
