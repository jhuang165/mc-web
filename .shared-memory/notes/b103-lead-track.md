# b103 lead track (batch 103, 2026-11-29)

Lead branch `batch103-lead` in `../wt103-lead`, cut from 4cb4ca6b9 (0.131.0). Released as 0.132.0. Does not claim full parity.

## Merges
horse103, mpobjects103, console103, abilities103, credit103, mpperf103, tiles103, spcopy103, mobrec103, entnbt103, all `--no-ff` with no conflicts. Track rules: `../artifacts/b103-lead/track-rules.md` (batch 102 rules plus a names section, the posLook gate note and WIP commits).

## Verification
One full `npm test` on the merged tree: 11195/11200. Fix commit (test files only):
- `horse90-b90` (two tests): horse103's mount S08 gates the sneak input until the C06; the tests ack after mounting, as horse103 did for horse98/mphorse76/mphorserules77/mpriding2.
- `blastcover86-b86`: source regex follows credit103's `ctx.tntPlacer = a.ownerBody ?? this.ownerOf(a)` line.
- `mpnether3-b63` orbs: a flake on main too (1 of 30 runs, 4 of 30 on the merged tree with 3 runs at once). EntityXPOrb's Math.random spawn motion sometimes leaves the orb about 7.6 blocks off, where the homing pull is too weak; the test now zeroes vx/vz after the spawn (18 of 18 parallel runs pass). Behaviour unchanged.
- `mpnether-b61` over the wire: timed out at 120 s only under the full suite; 1.9 s alone on both main and the merge, 16 of 16 pass with 4 runs at once. Load flake, not changed.
`npm run build` ok, bridge tests ok. Logs in `../artifacts/b103-lead/`. No browser checks.

## Review notes
- horse103's new test fails 2 of 2 with its four server files reverted (lead-checked).
- console103 and abilities103 `server/server.js` / `main.js` hunks are code-read only.
- mpobjects103 and console103 edited old tests that encoded the same-tick hanging S13 and the old `dimRespawn` records; entnbt103 edited `mob-gear-nbt.test.js` (default gear with no Equipment is not native).
- mobrec103 adds a 1.49 MB reference (`enderman-wolf-b103mr-ocelot-reference.json`); spcopy103 and tiles103 add probes under `tools/probes/`.
- tiles103's second commit briefly reverted two source files; its third commit restores them (merged tree checked).

## Open
"Still open from batch 103" in `public/research/remaining-gaps.md`.
