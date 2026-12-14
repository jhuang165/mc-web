// Controlled singleplayer scenarios. Commands arrange a flat world in a
// disposable Chrome profile. Interactions go through the normal input path.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const server = await createServer({ server: { host: "127.0.0.1", port: 48180, hmr: false } });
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
  const key = k => page.keyboard.press(k);
  const click = name => page.getByRole("button", { name, exact: true, disabled: false }).click();
  async function command(text) {
    await key("t");
    await page.keyboard.insertText("/" + text);
    await key("Enter");
  }
  const use = () => page.mouse.click(560, 370, { button: "right" });
  const until = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 15000 });
  async function select(id) {
    await until(id => __mc.survival.inventory.main.slice(0, 9).some(s => s?.id === id), id);
    const index = (await state()).slots.findIndex(s => s?.id === id);
    await key(String(index + 1));
    await until(id => __mc.survival.held?.id === id, id);
  }
  async function equip(name, id) {
    await command("give Player " + name);
    await select(id);
  }
  async function eat(expected) {
    await page.evaluate(() => __mc.look(.8, 0));
    await until(() => !__mc.target);
    await page.mouse.down({ button: "right" });
    await until(food => __mc.survival.food === food, expected);
    await page.mouse.up({ button: "right" });
  }
  async function aim(cell, height = .5) {
    await page.evaluate(([[x, y, z], h]) => {
      const q = __mc.position, dx = x + .5 - q.x, dy = y + h - q.y - 1.62, dz = z + .5 - q.z;
      __mc.look(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz));
    }, [cell, height]);
    await until(c => __mc.target?.block.every((n, i) => n === c[i]), cell);
  }
  const state = () => page.evaluate(() => {
    const { survival: s, bedSleep: b, position, target } = __mc;
    return { time: s.time, sleeping: b.sleeping, spawn: b.spawn, timer: b.timer,
      position: position.toArray(), target: target?.block, food: s.food, saturation: s.saturation,
      slots: s.inventory.main.slice(0, 9) };
  });

  try {
    await page.goto(server.resolvedUrls.local[0]);
    await click("Singleplayer");
    await click("Create New World");
    await click("More World Options...");
    await page.keyboard.type("42");
    await click("World Type: Default");
    await click("Allow Cheats: OFF");
    await click("Create New World");
    await page.locator("#hud:not(.hidden)").waitFor();
    await until(() => __mc.grounded);
    const [x, y, z] = (await state()).position.map(Math.floor);
    const foot = [x, y, z - 1], head = [x, y, z - 2];
    await command("gamerule doMobSpawning false");
    await equip("bed", 472);
    await aim([x, y - 1, z - 1]);
    await use();
    await until(c => __mc.world.get(...c) === 138, head);
    await aim(foot, .25);
    await use();
    await page.getByText("You can only sleep at night", { exact: true }).waitFor({ timeout: 5000 });
    assert.equal((await state()).sleeping, false);
    await command("gamerule doDaylightCycle false");
    await command("time set 14000");
    await until(() => __mc.survival.timeFrozen && __mc.survival.time === 14000);
    const sleep = async cell => {
      await aim(cell, .25);
      await use();
      await until(() => __mc.bedSleep.sleeping);
    };
    const wake = () => until(() => !__mc.bedSleep.sleeping && __mc.grounded);
    await sleep(foot);
    await click("Leave Bed");
    await wake();
    const left = await state();
    assert.deepEqual(left.spawn, head);
    assert.equal(left.time, 14000);
    await sleep(head);
    await key("Escape");
    await wake();
    assert.equal((await state()).time, 14000);
    await sleep(head);
    await wake();
    const frozen = await state();
    assert.equal(frozen.time, 14000);
    assert.deepEqual(frozen.spawn, head);
    await command("gamerule doDaylightCycle true");
    await sleep(head);
    await wake();
    const morning = await state();
    assert.ok(morning.time >= 24001 && morning.time < 24100);
    assert.deepEqual(morning.spawn, head);
    console.log("Daytime refusal, early exit, frozen night and dawn passed.");

    // The same starting values as FoodStatsProbe, with a real held use.
    await equip("apple", 200);
    await page.evaluate(() => {
      const s = __mc.survival;
      s.food = 12;
      s.saturation = Math.fround(1.6);
      s.exhaustion = 0;
    });
    await eat(16);
    assert.equal((await state()).saturation, 4);
    await page.evaluate(() => __mc.survival.exhaust(21));
    await until(() => __mc.survival.exhaustion < 4);
    const hungry = await state();
    assert.deepEqual([hungry.food, hungry.saturation], [15, 0]);
    console.log("Apple consumption and hunger boundary passed.");

    // Plant on the ground beside the wake location.
    const [px, py, pz] = hungry.position.map(Math.floor);
    const soil = [px, py - 1, pz - 1], crop = [px, py, pz - 1];
    await equip("wooden_hoe", 120);
    await aim(soil);
    await use();
    await until(c => [29, 30].includes(__mc.world.get(...c)), soil);
    await equip("carrot", 322);
    await aim(soil);
    await use();
    await until(c => __mc.world.get(...c) === 49, crop);
    assert.equal((await state()).food, 15, "planting should take priority over eating");
    await equip("dye 4 15", 351);
    await aim(crop, .1);
    for (let i = 0; i < 4; i++) {
      const age = await page.evaluate(c => __mc.world.getMeta(...c), crop);
      if (age === 7) break;
      await use();
      await until(([c, age]) => __mc.world.getMeta(...c) > age, [crop, age]);
    }
    assert.equal(await page.evaluate(c => __mc.world.getMeta(...c), crop), 7);
    await page.mouse.down();
    await until(c => __mc.world.get(...c) === 0, crop);
    await page.mouse.up();
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    await until(() => __mc.survival.inventory.main.some(s => s?.id === 322));
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    await select(322);
    await eat(19);
    assert.equal((await state()).saturation, Math.fround(4.8));
    console.log("Tilling, planting, bone meal, harvest and eating the carrot passed.");
    assert.deepEqual(errors, []);
  } catch (error) {
    console.error(errors, await state().catch(() => null), (await page.locator("body").innerText()).slice(-500));
    throw error;
  }
} finally {
  await browser?.close();
  await server.close();
}
