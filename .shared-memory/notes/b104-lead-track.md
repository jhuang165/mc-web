# b104 lead track (batch 104, 2026-11-29)

Lead branch `batch104-lead` in `../wt104-lead`, cut from e1d083b9e (0.132.0). Released as 0.133.0. Does not claim full parity.

## Merges
spcopy104, abilities104, mpobjects104, console104, credit104, horse104, tiles104, mpperf104, entnbt104, mobrec104, all `--no-ff` with no conflicts. Rules: `../artifacts/b104-lead/track-rules.md` (batch 103 rules plus the mount S08 ack, zsh word-splitting and Math.random pinning). mpperf104 was resumed once after the Mac slept.

## Verification
One full `npm test` on the merged tree: 11268/11269. The failure was `region-import.test.js` expecting the old clamp of an imported 99-diamond chest stack to 64 (and `clamped: 1`); tiles104 keeps the raw Count as `loadItemStackFromNBT` does, so the test now expects 99 and `clamped: 0` (8/8). `npm run build` ok, bridge tests ok. Logs in `../artifacts/b104-lead/`. No browser checks.

## Review notes
- `main.js` gets five small code-read hunks (abilities104 anvil/enchant creative getter and entity pick, credit104 `playerHitBox`, horse104 `setLook`, spcopy104 `placerBody`, entnbt104 armour slot by raw type); `node --check` ok and the pick line's identifiers exist.
- Old tests edited by tracks: `horse95-b95` (immediate seat), `console103-b103` (op-based S1F mark), `tiles103-b103` (portLimit off), `entnbt103-b103` (slime byte -128), `flyturn-b51` (absent player instead of creative), 11 mpperf regex lines.
- New references: ghast 700 KB, tiles104 652 KB, mobrec104 hurt order 160 KB, horse104 12 KB.

## Open
"Still open from batch 104" in `public/research/remaining-gaps.md`.
