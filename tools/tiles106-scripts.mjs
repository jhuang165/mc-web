// b106 tiles106: scripts for tools/probes/Tiles106Probe.java.
// mobScript(): EntityList.createEntityFromNBT over an Equipment list whose Count byte is above the item maximum, 0 or negative (zombie, skeleton, pigman, creeper), then the NBT
// write, EntityLiving.dropEquipment (death) and the canPickUpLoot pickup loop (sw.e) over one EntityItem.
export const MOB_KINDS = ["zombie", "skeleton", "pigman", "creeper"];
export const MOB_COUNTS = [65, 100, 127, 0, -1, -128];
// slot, item id, and a better candidate for the pickup: the held iron sword vs a diamond sword, an iron chestplate (307) vs a diamond one (311), a helmet slot holding planks (5) vs a diamond helmet (310)
export const MOB_ITEMS = { sword: [0, 267, 276], chest: [3, 307, 311], planks: [4, 5, 310] };
export function mobScript() {
  const out = []; let n = 0;
  const add = (name, lines) => { out.push(`case ${name}`, ...lines, "end", ""); n++; };
  for (const kind of MOB_KINDS) for (const c of MOB_COUNTS) for (const [iname, [slot, id, better]] of Object.entries(MOB_ITEMS)) {
    const base = (extra = [], pickup = 0) => [`mob ${kind}`, `eq ${slot} ${id} ${c} 0`, ...extra, `pickup ${pickup}`, "load"];
    const key = `${kind}-${iname}-${c}`;
    add(`${key}-load`, base());
    add(`${key}-die-whole`, base(["chance 1 1 1 1 1", "seed 3"]).concat(["die 1 0"]));
    add(`${key}-die-over`, base(["chance 2 2 2 2 2", "seed 3"]).concat(["die 0 0"]));
    for (const seed of [1, 2, 3, 4]) add(`${key}-die-${seed}`, base(["chance 0.5 0.5 0.5 0.5 0.5", `seed ${seed}`]).concat(["die 1 1"]));
    add(`${key}-die-low`, base(["seed 5"]).concat(["die 1 0"]));
    for (const cc of [1, 127, -1, 0]) for (const seed of [1, 2]) {
      add(`${key}-pick${cc}-${seed}`, [`mob ${kind}`, `eq ${slot} ${id} ${c} 0`, `seed ${seed}`, "pickup 1", `item ${better} ${cc} 0`, "load", "tick", "tick"]);
      add(`${key}-pick${cc}-${seed}-sure`, [`mob ${kind}`, `eq ${slot} ${id} ${c} 0`, "chance 1 1 1 1 1", `seed ${seed}`, "pickup 1", `item ${better} ${cc} 0`, "load", "tick"]);
    }
    add(`${key}-pick-off`, [`mob ${kind}`, `eq ${slot} ${id} ${c} 0`, "seed 1", "pickup 0", `item ${better} 1 0`, "load", "tick"]);
  }
  return { script: out.join("\n"), count: n };
}

// cartScript(): EntityMinecartChest / EntityMinecartHopper holding raw stacks (above the maximum, 0, negative): a hopper cart picking up item entities above it, and killMinecart spilling the contents.
export const CART_COUNTS = [65, 127, 0, -1, -128];
export function cartScript() {
  const out = []; let n = 0;
  const rails = Array.from({ length: 23 }, (_, i) => `rail ${i - 2} 0 0 1`);
  const add = (name, ticks, lines) => { out.push(`scenario ${name} ${ticks}`, ...rails, ...lines, ""); n++; };
  for (const kind of ["chest", "hopper"]) for (const c of CART_COUNTS) {
    const hold = [`cart A ${kind} 0 0 0`, `cslot A 0 1 ${c} 0`, `cslot A 1 4 ${c} 0`, `cslot A 2 5 ${c} 1`];
    add(`${kind}-spill-${c}`, 4, [...hold, "event 2 kill A"]);
    add(`${kind}-nbt-${c}`, 1, hold);
  }
  for (const c of CART_COUNTS) {
    // a stack of the same item (stone), and of a different one (cobblestone 4), over the held raw stack in slot 0
    add(`hopper-pick-same-${c}`, 24, ["cart A hopper 0 0 0", `cslot A 0 1 ${c} 0`, "entity 0.5 1.9 0.5 1 10 0", "entity 0.5 1.9 0.5 1 70 0"]);
    add(`hopper-pick-full-${c}`, 24, ["cart A hopper 0 0 0", ...[0, 1, 2, 3, 4].map((i) => `cslot A ${i} ${i ? 4 : 1} ${i ? 64 : c} 0`), "entity 0.5 1.9 0.5 1 10 0", "entity 0.5 1.9 0.5 4 5 0"]);
    add(`hopper-pick-next-${c}`, 24, ["cart A hopper 0 0 0", `cslot A 0 3 ${c} 0`, "entity 0.5 1.9 0.5 3 20 0", "entity 0.5 1.9 0.5 3 64 0"]);
    add(`hopper-pick-beside-${c}`, 24, ["cart A hopper 0 0 0", `cslot A 0 1 ${c} 0`, "entity 1.1 0.6 0.5 1 7 0"]);
  }
  return { script: out.join("\n"), count: n };
}

// benchScript(): the 3x3 workbench grid (slots 1-9, result slot 0) with a raw stack, in the tiles105 gridScript format after a `bench` line. The grid cases are the 2x2 grid cases moved to
// slots 5 and 9; the recipe cases fill the grid so the result slot holds a craftable result (planks -> sticks, log -> planks, 9 diamonds -> block) and click it every way.
export function benchScript() {
  const out = []; let n = 0;
  const add = (name, lines) => { out.push(`case ${name}`, "bench", ...lines, "end", ""); n++; };
  const ITEMS = { diamond: [264, 0], pearl: [368, 0], sword: [267, 0] }; // no single-item recipe: `put` of a stack above 64 skips the recipe match natively but the port replay re-matches
  for (const [iname, [id, dmg]] of Object.entries(ITEMS)) for (const size of [65, 127, 0, -3]) {
    const st = (c) => `${id} ${c} ${dmg}`;
    for (const gridHas of ["empty", "same", "other"]) {
      const pre = gridHas === "same" ? [`put 5 ${st(3)}`] : gridHas === "other" ? ["put 5 3 3 0"] : [];
      add(`${iname}-${size}-${gridHas}-cursor-left`, [...pre, `cursor ${st(size)}`, "click 5 0 0", "click 9 0 0"]);
      add(`${iname}-${size}-${gridHas}-cursor-right`, [...pre, `cursor ${st(size)}`, "click 5 1 0", "click 9 1 0"]);
      add(`${iname}-${size}-${gridHas}-pickup-place`, [...pre, `inv 18 ${st(size)}`, "click 19 0 0", "click 5 0 0", "click 1 0 0"]);
      for (const key of [0, 4, 8]) {
        add(`${iname}-${size}-${gridHas}-key${key}`, [...pre, `inv ${key} ${st(size)}`, `click 5 ${key} 2`]);
        add(`${iname}-${size}-${gridHas}-key${key}-corner`, [...pre, `inv ${key} ${st(size)}`, `click 9 ${key} 2`]);
      }
      add(`${iname}-${size}-${gridHas}-shift-main`, [...pre, `inv 18 ${st(size)}`, "click 19 0 1"]);
      add(`${iname}-${size}-${gridHas}-shift-hotbar`, [...pre, `inv 2 ${st(size)}`, "click 39 0 1"]);
      add(`${iname}-${size}-${gridHas}-double`, [...pre, `cursor ${st(2)}`, `inv 20 ${st(size)}`, "click 5 0 6"]);
      add(`${iname}-${size}-${gridHas}-drag`, [...pre, `cursor ${st(size)}`, "click -999 0 5", "click 5 1 5", "click 6 1 5", "click -999 2 5"]);
    }
    add(`${iname}-${size}-grid-q`, [`put 5 ${st(size)}`, "click 5 0 4", "click 5 1 4"]);
    add(`${iname}-${size}-grid-close`, [`put 5 ${st(size)}`, `put 9 ${st(size)}`, "close"]);
    add(`${iname}-${size}-grid-shift-out`, [`put 9 ${st(size)}`, "click 9 0 1"]);
    add(`${iname}-${size}-grid-shift-out-full`, [`put 9 ${st(size)}`, ...Array.from({ length: 36 }, (_, i) => `inv ${i} 4 64 0`), "click 9 0 1"]);
  }
  // recipes: planks (5) in a column -> 4 sticks (280); log (17) -> 4 planks; nine diamonds -> diamond block
  const recipes = { sticks: [[[2, 5], [5, 5]], 280], planks: [[[1, 17]], 5], block: [[1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => [s, 264]), 57] };
  for (const [rname, [cells, result]] of Object.entries(recipes)) for (const size of [65, 127, 1, 0, -3]) for (const which of ["all", "first"]) {
    // the raw stacks reach the grid by number-key swaps from the hotbar (a left click places at most the slot limit and does not call put, which would skip the recipe match)
    const fill = cells.flatMap(([s, id], i) => [`inv ${i} ${id} ${which === "all" || i === 0 ? size : 7} 0`, `click ${s} ${i} 2`]);
    const tail = [
      ["take", ["click 0 0 0"]], ["take-right", ["click 0 1 0"]], ["take-twice", ["click 0 0 0", "click 0 0 0"]],
      ["shift", ["click 0 0 1"]], ["shift-full", [...Array.from({ length: 36 }, (_, i) => `inv ${i} 4 64 0`), "click 0 0 1"]],
      ["onto-cursor", [`cursor ${result} 5 0`, "click 0 0 0"]], ["key", ["click 0 3 2"]], ["q", ["click 0 0 4"]], ["double", [`cursor ${result} 2 0`, "click 0 0 6"]],
    ];
    for (const [tname, lines] of tail) add(`${rname}-${size}-${which}-${tname}`, [...fill, ...lines]);
  }
  return { script: out.join("\n"), count: n };
}
