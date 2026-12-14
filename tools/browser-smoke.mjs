// Exercise the built client in a throwaway Chrome profile, without dev-only hooks.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { preview } from "vite";

const seconds = Number(process.env.WALK_SECONDS ?? 2);
assert.ok(Number.isFinite(seconds) && seconds >= 1);
const server = await preview({ preview: { host: "127.0.0.1", port: 47933 } });
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.CI ? undefined : "chrome",
    args: ["--mute-audio", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on("pageerror", e => { if (errors.length < 5) errors.push(e.stack ?? e.message); });
  page.on("console", m => {
    if (errors.length < 5 && /THREE\.WebGLState|WebGL: INVALID|CONTEXT_LOST|Shader Error/.test(m.text())) errors.push(m.text());
  });
  const text = label => page.getByText(label, { exact: true }).last();
  const button = label => page.getByRole("button", { name: label, exact: true, disabled: false });
  const click = label => button(label).click();
  // Exercise keyboard activation on the pause screens, where Chromium can
  // still be releasing pointer lock after returning from chat.
  const activate = async label => {
    const target = button(label);
    await target.waitFor();
    await target.press("Enter");
  };
  const press = key => page.keyboard.press(key);
  const ready = () => page.locator("#hud:not(.hidden)").waitFor();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 80, downloadThroughput: 2500000, uploadThroughput: -1 });
  await page.addInitScript(() => performance.setResourceTimingBufferSize(5000));
  await page.goto(server.resolvedUrls.local[0], { waitUntil: "commit" });
  await text("Singleplayer").waitFor();
  const titleMs = await page.evaluate(() => Math.round(performance.now()));
  // The title can appear before the independent animation strips and panorama
  // have finished loading. Count those requests consistently across machines.
  await page.waitForLoadState("networkidle");
  const boot = await page.evaluate(() => {
    const entries = performance.getEntriesByType("resource");
    return {
      resources: entries.length,
      bytes: entries.reduce((n, e) => n + e.transferSize, 0),
      bundles: entries.filter(e => /\/atlas-[a-f0-9]+\.json$/.test(e.name)).length,
      blockRequests: entries.filter(e => e.name.includes("/blocks/")).length,
    };
  });
  console.log("Cold start at 20 Mbps, 80 ms", { titleMs, ...boot });
  // Use request counts as the deterministic CI budget. CPU speed varies by runner.
  assert.equal(boot.bundles, 1);
  assert.ok(boot.blockRequests <= 40 && boot.resources <= 100, "unexpected atlas fan-out");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

  try {
    await click("Singleplayer");
    await click("Create New World");
    await click("More World Options...");
    await page.keyboard.type("42");
    await click("World Type: Default");
    await click("Allow Cheats: OFF");
    await click("Create New World");
    await ready();
    // Ensure a real item sheet is uploaded and drawn, then move in a repeatable flat world.
    const command = async line => {
      await press("t");
      await page.keyboard.insertText(line);
      await press("Enter");
    };
    await command("/give Player apple 2");
    await text("Apple").waitFor({ timeout: 10000 });
    await press("e");
    await text("Crafting").waitFor();
    await press("e");
    await press("F3");
    const coords = () => page.evaluate(() => {
      const s = document.body.innerText;
      return ["x", "z"].map(axis => Number(s.match(new RegExp(axis + ": (-?[0-9.]+)"))?.[1]));
    });
    await page.waitForFunction(() => document.body.innerText.includes("feet pos"));
    const start = await coords();
    await page.keyboard.down("w");
    const walk = await page.evaluate(ms => new Promise(resolve => {
      let last = performance.now(), start = last;
      const frames = [], heap = () => performance.memory?.usedJSHeapSize, before = heap();
      function frame() {
        const now = performance.now();
        frames.push(now - last);
        last = now;
        if (now - start < ms) return requestAnimationFrame(frame);
        frames.sort((a, b) => a - b);
        resolve({
          seconds: (now - start) / 1000, fps: Math.round(1000 * frames.length / (now - start)),
          p95FrameMs: Math.round(frames[Math.floor(frames.length * .95)]),
          maxFrameMs: Math.round(frames.at(-1)), heapBefore: before, heapAfter: heap(),
        });
      }
      requestAnimationFrame(frame);
    }), seconds * 1000);
    await page.keyboard.up("w");
    const end = await coords();
    console.log("Walk", { start, end, ...walk });
    assert.ok(Math.hypot(end[0] - start[0], end[1] - start[1]) > 0, "no movement");
    await press("F3");

    // Fail only this page's writes. Keep reads working so the backup can
    // combine durable columns with the unsaved player and inventory.
    await page.evaluate(() => {
      const transaction = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (...args) {
        if (args[1] === "readwrite") throw new DOMException("Storage full", "QuotaExceededError");
        return transaction.apply(this, args);
      };
      window.restoreWrites = () => { IDBDatabase.prototype.transaction = transaction; };
    });
    await command("/setblock ~2 17 ~ stone");
    await press("6");
    await press("Escape");
    await activate("Save and Quit to Title");
    await text("World could not be saved").waitFor();
    const [download] = await Promise.all([page.waitForEvent("download"), activate("Download Backup")]);
    const backup = JSON.parse(await readFile(await download.path(), "utf8"));
    const marker = backup.edits.find(([key]) => key.split(",")[1] === "17");
    assert.ok(marker, "unsaved block missing from recovery backup");
    assert.equal(backup.seed, "42");
    assert.equal(backup.player.current, 5);
    assert.ok(backup.player.slots[0]);
    await page.evaluate(() => window.restoreWrites());
    await activate("Retry Save and Quit");
    await text("Singleplayer").waitFor();
    // Exercise the static-host fallback on the way back into the same world.
    let fallback = false;
    await page.route("**/atlas-*.json", route => {
      fallback = true;
      return route.fulfill({ status: 503, body: "Unavailable" });
    });
    await page.reload({ waitUntil: "commit" });
    await text("Singleplayer").waitFor();
    assert.ok(fallback, "missing-bundle recovery was not exercised");
    await click("Singleplayer");
    await page.locator(".mc-slot-content").getByText("New World", { exact: true }).click({ force: true });
    await click("Play Selected World");
    await ready();
    await press("Escape");
    await activate("Export World");
    const [restored] = await Promise.all([page.waitForEvent("download"), activate("Browser backup (.json)")]);
    const saved = JSON.parse(await readFile(await restored.path(), "utf8"));
    assert.deepEqual(saved.edits.find(([key]) => key === marker[0]), marker);
    assert.equal(saved.stats["stat.leaveGame"], 1);
    assert.equal(saved.player.current, backup.player.current);
    assert.deepEqual(saved.player.slots, backup.player.slots);
    assert.ok(Math.abs(saved.position.z - backup.position.z) < 0.5);
    assert.deepEqual(errors, []);
    console.log("Inventory, backup, retry and reload passed.");
  } catch (e) {
    console.error((await page.locator("body").innerText()).slice(0, 800), errors);
    throw e;
  }
} finally {
  await browser?.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
