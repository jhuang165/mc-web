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
