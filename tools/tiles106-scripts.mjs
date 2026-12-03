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
