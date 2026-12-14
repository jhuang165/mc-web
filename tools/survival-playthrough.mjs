// Play the opening of Survival in a disposable profile. Seed spawn and
// drop scatter for a repeatable route. All edits go through the UI.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const server = await createServer({ server: { host: "127.0.0.1", port: 48179, hmr: false } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    channel: process.env.CI ? undefined : "chrome",
    args: ["--mute-audio", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1120, height: 740 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(missing => {
    HTMLCanvasElement.prototype.requestPointerLock = missing ? undefined :
      () => Promise.reject(new DOMException("Denied", "NotAllowedError"));
  }, process.env.POINTER_LOCK === "missing");
  const click = name => page.getByRole("button", { name, exact: true, disabled: false }).click();
  const key = k => page.keyboard.press(k);
  const ready = () => page.locator("#hud:not(.hidden)").waitFor();
  async function hotbarIndex(id) {
    const index = await page.evaluate(id => __mc.survival.inventory.main.slice(0, 9).findIndex(s => s?.id === id), id);
    assert.ok(index >= 0, "missing hotbar item " + id);
    return index;
  }
  const select = async id => key(String(await hotbarIndex(id) + 1));
  const collected = (id, count) => page.waitForFunction(([id, n]) =>
    __mc.survival.inventory.main.some(s => s?.id === id && s.count >= n), [id, count]);
  async function aim(x, y, z, height = .5) {
    await page.evaluate(([x, y, z, height]) => {
      const q = __mc.position, dx = x + .5 - q.x, dy = y + height - q.y - 1.62, dz = z + .5 - q.z;
      __mc.look(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz));
    }, [x, y, z, height]);
    await page.waitForFunction(cell => __mc.target?.block.every((n, i) => n === cell[i]), [x, y, z]);
  }
  const block = (x, y, z, id) => page.waitForFunction(([x, y, z, id]) => __mc.world.get(x, y, z) === id, [x, y, z, id]);
  async function mine(x, y, z) {
    await aim(x, y, z);
    await page.mouse.down();
    try {
      // A release-triggered auto-mine must not satisfy this assertion.
      await block(x, y, z, 0);
    } finally {
      await page.mouse.up();
    }
  }
  const use = () => page.mouse.click(560, 370, { button: "right" });
  const container = page.locator("#modal .container-screen");
  async function slot(x, y, button = "left") {
    const box = await container.boundingBox(), unit = box.width / 176;
    await page.mouse.click(box.x + (x + 8) * unit, box.y + (y + 8) * unit, { button });
  }
  async function ingredients(id, cells) {
    const i = await hotbarIndex(id);
    await slot(8 + i * 18, 142);
    for (const [x, y] of cells) await slot(x, y, "right");
    await slot(8 + i * 18, 142);
  }
  async function craft(x = 144, y = 36) {
    await page.keyboard.down("Shift");
    await slot(x, y);
    await page.keyboard.up("Shift");
  }
  const snapshot = () => page.evaluate(() => ({
    position: __mc.position.toArray(),
    slots: __mc.survival.inventory.main,
    roof: __mc.world.get(62, 68, 74),
    table: __mc.world.get(63, 66, 74),
    furnace: __mc.world.get(61, 64, 74),
    torch: __mc.world.get(62, 65, 73),
  }));

  try {
    await page.goto(server.resolvedUrls.local[0]);
    await click("Singleplayer");
    await click("Create New World");
    await click("More World Options...");
    await page.keyboard.type("42");
    // World seed alone doesn't fix the player's random offset. Seed just
    // that roll to start beside a tree on normal generated terrain.
    await page.evaluate(async () => {
      const { World, nativePlayerSpawn } = await import("/src/world.js");
      const { JavaRandom } = await import("/src/java-random.js");
      World.prototype.spawn = function () { return nativePlayerSpawn(this, { random: new JavaRandom(8) }); };
    });
    await click("Create New World");
    await ready();
    await page.waitForFunction(() => __mc.grounded);
    await page.evaluate(async () => {
      const { JavaRandom } = await import("/src/java-random.js");
      // Keep unrelated item spawns (e.g. eggs) off this random stream.
      // The usual drop code still determines counts, physics and pickup.
      const scatter = new JavaRandom(322);
      const items = __mc.items, drop = items.dropBlock;
      items.dropBlock = function (stacks, x, y, z) {
        if (Math.abs(x - 62) > 1 || Math.abs(z - 74) > 1) return drop.call(this, stacks, x, y, z);
        const random = this.random;
        this.random = () => scatter.nextDouble();
        try { return drop.call(this, stacks, x, y, z); }
        finally { this.random = random; }
      };
    });
    assert.deepEqual((await snapshot()).position, [62.5, 69, 74.5]);
    assert.equal(await page.evaluate(() => __mc.survival.creative), false);
    assert.ok((await snapshot()).slots.every(s => !s));

    await page.mouse.move(560, 370);
    await aim(61, 70, 74);
    await page.mouse.down();
    await page.mouse.move(580, 370);
    await page.waitForTimeout(350);
    await page.mouse.up();
    assert.deepEqual(await page.evaluate(() => __mc.editActions), [], "looking must not start mining");
    await aim(61, 70, 74);
    await page.mouse.down();
    await page.waitForFunction(() => __mc.editActions.length > 0);
    await page.mouse.up();
    const released = await page.evaluate(() => __mc.survival.time);
    await page.waitForFunction(t => __mc.survival.time >= t + 65, released);
    assert.equal(await page.evaluate(() => __mc.world.get(61, 70, 74)), 4, "releasing must stop a held dig");
    await mine(61, 70, 74);
    await mine(61, 69, 74);
    await mine(61, 71, 74);
    await mine(61, 72, 74);
    await collected(4, 4);
    console.log("Collected four logs without pointer lock.");
    await key("e");
    await container.waitFor();
    await ingredients(4, [[88, 26], [88, 26], [88, 26]]);
    await craft();
    await ingredients(7, [[88, 26], [106, 26], [88, 44], [106, 44]]);
    await craft();
    await ingredients(7, [[88, 26], [88, 44]]);
    await craft();
    await key("e");
    await container.waitFor({ state: "hidden" });
    console.log("Crafted planks, a workbench and sticks.");

    // Dig a covered nook with room for a workbench.
    for (const y of [68, 67, 66]) {
      await mine(62, y, 74);
      await page.waitForFunction(y => __mc.grounded && __mc.position.y === y, y);
    }
    // Quick taps still complete one block without holding the button.
    await aim(63, 67, 74);
    await page.mouse.click(560, 370);
    await block(63, 67, 74, 0);
    await mine(63, 66, 74);
    await select(2);
    await aim(61, 68, 74, .75);
    await use();
    await block(62, 68, 74, 2);
    await select(13);
    await aim(63, 65, 74);
    await use();
    await block(63, 66, 74, 13);
    await aim(63, 66, 74, .75);
    await use();
    await container.waitFor();
    await ingredients(7, [[30, 17], [48, 17], [66, 17]]);
    await ingredients(300, [[48, 35], [48, 53]]);
    await craft(124, 35);
    await key("e");
    await container.waitFor({ state: "hidden" });
    await select(100);
    for (const y of [65, 64]) {
      await mine(62, y, 74);
      await page.waitForFunction(y => __mc.grounded && __mc.position.y === y, y);
    }
    for (const [x, z] of [[61, 74], [62, 73], [62, 75], [63, 74]]) {
      await mine(x, 65, z);
      await mine(x, 64, z);
    }
    await collected(12, 8);
    console.log("Built shelter, used workbench and harvested cobblestone.");
    await aim(63, 66, 74, .75);
    await use();
    await container.waitFor();
    await ingredients(12, [[30, 17], [48, 17], [66, 17], [30, 35], [66, 35], [30, 53], [48, 53], [66, 53]]);
    await craft(124, 35);
    await key("e");
    await container.waitFor({ state: "hidden" });
    await select(14);
    await aim(61, 63, 74);
    await use();
    await block(61, 64, 74, 14);
    await aim(61, 64, 74);
    await use();
    await container.waitFor();
    await ingredients(4, [[56, 17]]);
    await ingredients(7, [[56, 53]]);
    await page.waitForFunction(() => Object.values(__mc.survival.furnaces).some(f => f.items[2]?.id === 308));
    await craft(116, 35);
    await key("e");
    await container.waitFor({ state: "hidden" });
    await key("e");
    await container.waitFor();
    await ingredients(308, [[88, 26]]);
    await ingredients(300, [[88, 44]]);
    await craft();
    await key("e");
    await container.waitFor({ state: "hidden" });
    await select(20);
    await aim(62, 65, 72);
    await use();
    await block(62, 65, 73, 20);
    console.log("Smelted charcoal and lit the shelter.");

    await key("Escape");
    const before = await snapshot();
    assert.deepEqual([before.roof, before.table, before.furnace, before.torch], [2, 13, 14, 20]);
    assert.ok(before.slots.some(s => s?.id === 20 && s.count === 3));
    await click("Save and Quit to Title");
    await page.getByText("Singleplayer", { exact: true }).waitFor();
    await page.reload();
    await click("Singleplayer");
    await page.locator(".mc-slot-content").getByText("New World", { exact: true }).click({ force: true });
    await click("Play Selected World");
    await ready();
    await page.waitForFunction(() => __mc.grounded);
    assert.deepEqual(await snapshot(), before);
    assert.deepEqual(errors, []);
    console.log("Shelter, position and inventory survived a full reload.");
  } catch (error) {
    console.error(errors, await page.evaluate(() => [
      window.__mc?.position, window.__mc?.target, window.__mc?.survival?.inventory.main.slice(0, 9),
      window.__mc?.items.items.slice(0, 8).map(i => [i.stack.id, i.x, i.y, i.z]), document.body.innerText.slice(-300),
    ]));
    throw error;
  }
} finally {
  await browser?.close();
  await server.close();
}
