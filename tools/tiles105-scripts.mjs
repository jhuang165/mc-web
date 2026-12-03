// b105 tiles105: scripts for tools/probes/Tiles105Probe.java. loadScript(): InventoryPlayer.readFromNBT (inv / wear entries) and InventoryEnderChest.loadInventoryFromNBT (ender entries)
// with the saved Count byte above, at and below the item maximum. playerScript(): the Tiles104Probe click script format plus `add` (addItemStackToInventory), `dropone` and `dropall`
// (EntityPlayer.dropOneItem) over a player-inventory stack of 65, 127, 0 or -3 that came from the NBT load path.
const ITEMS = { diamond: [264, 0], snowball: [332, 0], sword: [267, 0], pearl: [368, 0], planks: [5, 0] };
export const LOAD_COUNTS = [1, 16, 17, 63, 64, 65, 100, 127, 0, -1, -3, -128];
export function loadScript() {
  const out = []; let n = 0;
  for (const [name, [id, dmg]] of Object.entries(ITEMS)) for (const c of LOAD_COUNTS) {
    out.push(`case ${name}-${c}`, `inv 0 ${id} ${c} ${dmg}`, `inv 9 ${id} ${c} ${dmg}`, `wear 0 ${id} ${c} ${dmg}`, `wear 3 ${id} ${c} ${dmg}`, `ender 0 ${id} ${c} ${dmg}`, `ender 26 ${id} ${c} ${dmg}`, "end", ""); n++;
  }
  out.push("case mixed", "inv 0 264 127 0", "inv 1 332 65 0", "inv 2 267 3 0", "ender 5 368 99 0", "ender 6 264 -5 0", "ender 7 5 0 0", "end", ""); n++;
  return { script: out.join("\n"), count: n };
}
export function playerScript() {
  const out = []; let n = 0;
  const add = (name, lines) => { out.push(`case ${name}`, ...lines, "end", ""); n++; };
  for (const [iname, [id, dmg]] of Object.entries(ITEMS)) for (const size of [65, 127, 0, -3]) {
    const st = (c) => `${id} ${c} ${dmg}`, held = [`inv 0 ${st(size)}`];
    // pickup merging: the stack sits in the hotbar, a main slot, or both with room elsewhere; the picked-up stack joins it or not
    for (const k of [1, 5, 16, 64]) {
      add(`${iname}-${size}-add${k}`, [...held, `add ${st(k)}`]);
      add(`${iname}-${size}-add${k}-main`, [`inv 12 ${st(size)}`, `add ${st(k)}`]);
      add(`${iname}-${size}-add${k}-twin`, [...held, `inv 12 ${st(10)}`, `add ${st(k)}`]);
      add(`${iname}-${size}-add${k}-full`, [...Array.from({ length: 36 }, (_, i) => `inv ${i} ${i === 0 ? st(size) : "4 64 0"}`), `add ${st(k)}`]);
    }
    add(`${iname}-${size}-dropone`, [...held, "dropone"]);
    add(`${iname}-${size}-dropall`, [...held, "dropall"]);
    add(`${iname}-${size}-dropone-twice`, [...held, "dropone", "dropone"]);
    // hotbar swap with the number keys and pickups in the player container (hotbar container slots 36-44, main 9-35)
    for (const key of [0, 1, 8]) {
      add(`${iname}-${size}-swap${key}-hotbar`, [...held, `inv ${key} ${st(4)}`, `click 36 ${key} 2`, `click ${36 + key} 0 2`]);
      add(`${iname}-${size}-swap${key}-main`, [`inv 18 ${st(size)}`, `inv ${key} ${st(4)}`, `click 27 ${key} 2`]);
      add(`${iname}-${size}-swap${key}-empty`, [`inv 18 ${st(size)}`, `click 27 ${key} 2`]);
    }
    add(`${iname}-${size}-shift-hotbar`, [...held, `click 36 0 1`]);
    add(`${iname}-${size}-shift-main`, [`inv 18 ${st(size)}`, `click 27 0 1`]);
    add(`${iname}-${size}-shift-merge`, [`inv 18 ${st(size)}`, `inv 3 ${st(7)}`, `click 27 0 1`]);
    add(`${iname}-${size}-pickup-same`, [`inv 18 ${st(size)}`, `cursor ${st(9)}`, `click 27 0 0`, `click 28 1 0`]);
    add(`${iname}-${size}-pickup-right`, [`inv 18 ${st(size)}`, `click 27 1 0`, `click 28 0 0`]);
    add(`${iname}-${size}-cursor-onto`, [`inv 18 ${st(5)}`, `cursor ${st(size)}`, `click 27 0 0`, `click 28 1 0`]);
    add(`${iname}-${size}-cursor-outside`, [`cursor ${st(size)}`, `click -999 0 0`, `click -999 1 0`]);
    add(`${iname}-${size}-armour`, [`inv 18 ${st(size)}`, `click 27 0 1`, `click 5 0 0`]);
  }
  return { script: out.join("\n"), count: n };
}
// gridScript(): every way a stack above the maximum can meet the 2x2 crafting grid of the player container (slots 1-4): a pickup of the raw stack and a placement (both buttons),
// number-key swaps from a hotbar slot, shift-click from the main inventory and hotbar, double-click collect, drags and a Q drop. A grid slot already holding the item or another one included.
export function gridScript() {
  const out = []; let n = 0;
  const add = (name, lines) => { out.push(`case ${name}`, ...lines, "end", ""); n++; };
  for (const [iname, [id, dmg]] of Object.entries(ITEMS)) for (const size of [65, 127, 0, -3]) {
    const st = (c) => `${id} ${c} ${dmg}`;
    for (const gridHas of ["empty", "same", "other"]) {
      const pre = gridHas === "same" ? [`put 1 ${st(3)}`] : gridHas === "other" ? ["put 1 3 3 0"] : [];
      add(`${iname}-${size}-${gridHas}-cursor-left`, [...pre, `cursor ${st(size)}`, "click 1 0 0", "click 2 0 0"]);
      add(`${iname}-${size}-${gridHas}-cursor-right`, [...pre, `cursor ${st(size)}`, "click 1 1 0", "click 2 1 0"]);
      add(`${iname}-${size}-${gridHas}-pickup-place`, [...pre, `inv 18 ${st(size)}`, "click 27 0 0", "click 1 0 0", "click 3 0 0"]);
      add(`${iname}-${size}-${gridHas}-pickup-place-right`, [...pre, `inv 18 ${st(size)}`, "click 27 0 0", "click 1 1 0", "click 4 1 0"]);
      for (const key of [0, 4, 8]) {
        add(`${iname}-${size}-${gridHas}-key${key}`, [...pre, `inv ${key} ${st(size)}`, `click 1 ${key} 2`]);
        add(`${iname}-${size}-${gridHas}-key${key}-held`, [...pre, `inv ${key} ${st(size)}`, `click 3 ${key} 2`]);
      }
      add(`${iname}-${size}-${gridHas}-shift-main`, [...pre, `inv 18 ${st(size)}`, "click 27 0 1"]);
      add(`${iname}-${size}-${gridHas}-shift-hotbar`, [...pre, `inv 2 ${st(size)}`, "click 38 0 1"]);
      add(`${iname}-${size}-${gridHas}-double`, [...pre, `cursor ${st(2)}`, `inv 20 ${st(size)}`, "click 1 0 6"]);
      add(`${iname}-${size}-${gridHas}-drag`, [...pre, `cursor ${st(size)}`, "click -999 0 5", "click 1 1 5", "click 2 1 5", "click -999 2 5"]);
      add(`${iname}-${size}-${gridHas}-drag-main`, [...pre, `cursor ${st(size)}`, "click -999 4 5", "click 1 5 5", "click 2 5 5", "click 20 5 5", "click -999 6 5"]);
    }
    add(`${iname}-${size}-grid-q`, [`put 1 ${st(size)}`, "click 1 0 4", "click 1 1 4"]);
    add(`${iname}-${size}-grid-close`, [`put 1 ${st(size)}`, `put 2 ${st(size)}`, "close"]);
    add(`${iname}-${size}-grid-shift-out`, [`put 2 ${st(size)}`, "click 2 0 1"]);
  }
  return { script: out.join("\n"), count: n };
}
