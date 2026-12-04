// b107 tiles107: click scripts over a chest cart (EntityMinecartChest, ContainerChest 27 slots) and a hopper cart (EntityMinecartHopper, ContainerHopper 5 slots) with raw stacks (65, 127, 0, -3).
// Same line format as tiles104-scripts.mjs; `cartchest` / `carthopper` open the window over the cart's own inventory. Layouts: chest cart 0-26 cart, 27-53 main, 54-62 hotbar; hopper cart 0-4, 5-31 main, 32-40 hotbar.
const BASIC = { diamond: [264, 0], sword: [267, 0], snowball: [332, 0] };
const LAYOUT = {
  cartchest: { targets: [0, 27], other: 1, last: 26, first: 27, items: BASIC },
  carthopper: { targets: [0, 5], other: 1, last: 4, first: 5, items: BASIC },
};
export function cartWindowScript() {
  const out = [];
  let n = 0;
  const add = (name, lines) => { out.push(`case ${name}`, ...lines, "end", ""); n++; };
  for (const [cn, L] of Object.entries(LAYOUT)) for (const [iname, [id, dmg]] of Object.entries(L.items)) for (const size of [65, 127, 0, -3]) for (const target of L.targets) {
    const stack = (c) => `${id} ${c} ${dmg}`;
    const setup = [cn, `put ${target} ${stack(size)}`];
    const key = `${cn}-${iname}-${size}-t${target}`;
    for (const [cname, cursor] of [["empty", null], ["same5", stack(5)], ["other5", "3 5 0"], ["neg2", stack(-2)]]) {
      for (const b of [0, 1]) add(`${key}-pick-b${b}-cursor-${cname}`, [...setup, ...(cursor ? [`cursor ${cursor}`] : []), `click ${target} ${b} 0`, `click ${L.other} ${b} 0`]);
    }
    add(`${key}-shift`, [...setup, `click ${target} 0 1`]);
    add(`${key}-shift-right`, [...setup, `click ${target} 1 1`]);
    add(`${key}-shift-merge`, [...setup, `inv 3 ${stack(10)}`, `inv 12 ${stack(7)}`, `put ${L.other} ${stack(20)}`, `click ${target} 0 1`]);
    for (const b of [0, 1, 8]) {
      add(`${key}-key${b}-empty`, [...setup, `click ${target} ${b} 2`]);
      add(`${key}-key${b}-held`, [...setup, `inv ${b} ${stack(4)}`, `click ${target} ${b} 2`]);
      add(`${key}-key${b}-negheld`, [...setup, `inv ${b} ${stack(-2)}`, `click ${target} ${b} 2`]);
    }
    add(`${key}-q0`, [...setup, `click ${target} 0 4`]);
    add(`${key}-q1`, [...setup, `click ${target} 1 4`]);
    add(`${key}-double`, [...setup, `cursor ${stack(3)}`, `put ${L.other} ${stack(2)}`, `click ${target} 0 6`]);
    add(`${key}-double-negcursor`, [...setup, `cursor ${stack(-1)}`, `put ${L.other} ${stack(2)}`, `click ${target} 0 6`]);
    add(`${key}-double-inventory`, [...setup, `cursor ${stack(2)}`, `inv 5 ${stack(size)}`, `inv 20 ${stack(9)}`, `click ${L.last} 0 6`]);
    for (const [dn, start, mid, end] of [["left", 0, 1, 2], ["right", 4, 5, 6], ["middle", 8, 9, 10]]) {
      add(`${key}-drag-${dn}`, [...setup, `cursor ${stack(8)}`, `click -999 ${start} 5`, `click ${target} ${mid} 5`, `click ${L.other} ${mid} 5`, `click -999 ${end} 5`]);
      add(`${key}-drag-${dn}-neg`, [...setup, `cursor ${stack(-6)}`, `click -999 ${start} 5`, `click ${target} ${mid} 5`, `click ${L.other} ${mid} 5`, `click -999 ${end} 5`]);
      add(`${key}-drag-${dn}-big`, [...setup, `cursor ${stack(size)}`, `click -999 ${start} 5`, `click ${target} ${mid} 5`, `click ${L.other} ${mid} 5`, `click -999 ${end} 5`]);
    }
    add(`${key}-close`, [...setup, `cursor ${stack(size)}`, "close"]);
  }
  // a nearly full cart: shift-clicks from the inventory into raw and 63 stacks, both directions, with a full inventory
  for (const [cn, L] of Object.entries(LAYOUT)) for (const size of [65, 127, -3]) {
    const slots = cn === "cartchest" ? 27 : 5, full = Array.from({ length: slots }, (_, i) => `put ${i} 264 ${i % 2 ? 64 : 63} 0`);
    add(`${cn}-${size}-full-shift-in`, [cn, ...full, `inv 4 264 ${size} 0`, `inv 14 264 9 0`, `click ${L.first + 9 * 0 + 0} 0 1`, `click ${L.first + 4} 0 1`, `click ${L.first + 4 + 27 - 4 + 0} 0 1`]);
    add(`${cn}-${size}-full-shift-out`, [cn, `put 2 264 ${size} 0`, ...Array.from({ length: 36 }, (_, i) => `inv ${i} 4 64 0`), "click 2 0 1"]);
    add(`${cn}-${size}-full-shift-out-room`, [cn, `put 2 264 ${size} 0`, ...Array.from({ length: 35 }, (_, i) => `inv ${i} 4 64 0`), "inv 35 264 60 0", "click 2 0 1"]);
  }
  return { script: out.join("\n"), count: n };
}
