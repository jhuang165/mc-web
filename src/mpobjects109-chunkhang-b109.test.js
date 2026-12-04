// b109 mpobjects109 item 3: the dedicated server's save and load of a painting and an item frame against the executed Chunk save and load (public/research/mpobjects109-chunkhang-reference.json,
// Executed: tools/probes/ChunkHang109Probe.java, the real aqk writer and reader plus Chunk.onChunkLoad). The server saves JSON records (ServerHanging.save) and reads them back (fromRecord).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ServerHanging } from "./multiplayer/server-hanging.js";
import { ARTS } from "./hanging.js";

const REF = JSON.parse(readFileSync(new URL("../public/research/mpobjects109-chunkhang-reference.json", import.meta.url), "utf8")).cases;

test("a saved and reloaded painting or item frame keeps facing, tile, position, art, item, rotation and drop chance as the native chunk round trip leaves them", () => {
  assert.equal(REF.length, 17);
  for (const c of REF) {
    const i = c.input, kind = c.class === "EntityPainting" ? "painting" : "frame";
    // the entity as the server holds it: an item frame's item is one item (EntityItemFrame.setDisplayedItem sets stackSize 1), an unknown art is Kebab (readEntityFromNBT)
    const extra = kind === "painting" ? { art: Math.max(0, ARTS.findIndex((a) => a[0] === i.motive)) }
      : { item: i.item ? { id: i.item.id, count: 1, damage: i.item.damage } : null, rotation: i.rotation ?? 0, dropChance: i.dropChance ?? 1 };
    const a = new ServerHanging({}, undefined, null);
    a.h.entities.push(a.h.make(kind, i.dir, ...i.tile, extra));
    const b = new ServerHanging({}, undefined, JSON.parse(JSON.stringify(a.save())));
    assert.equal(b.h.entities.length, 1, c.name);
    const l = b.h.entities[0], n = c.after;
    assert.deepEqual([l.dir, l.tx, l.ty, l.tz], [n.dir, ...n.tile], `${c.name}: facing and tile`);
    assert.deepEqual([l.x, l.y, l.z], n.pos, `${c.name}: position after the load (setDirection)`);
    if (kind === "painting") assert.equal(ARTS[l.art][0], n.motive, `${c.name}: art`);
    else {
      assert.deepEqual(l.item, n.item, `${c.name}: item`);
      assert.equal(l.rotation, n.rotation ?? 0, `${c.name}: rotation`);
      assert.equal(l.dropChance, n.dropChance ?? 1, `${c.name}: drop chance`);
    }
  }
});

test("the executed rows pin the native rules the server's frame relies on: a displayed item is one item, rotation keeps the sign, Direction is not range checked, no Motive is Kebab", () => {
  const by = (n) => REF.find((c) => c.name === n).after;
  assert.equal(by("frame-rot-7").item.count, 1, "Count 3 is stored as 1");
  assert.equal(by("frame-count-0").item.count, 1, "Count 0 is stored as 1");
  assert.equal(by("frame-rot-7").rotation, 3, "7 % 4");
  assert.equal(by("frame-rot-neg").rotation, -1, "-1 % 4 = -1 in Java");
  assert.equal(by("painting-bad-direction").dir, 9);
  assert.equal(by("painting-no-motive").motive, "Kebab");
  assert.equal(by("painting-unknown-art").motive, "Kebab");
  assert.equal(by("frame-empty").item, null);
});
