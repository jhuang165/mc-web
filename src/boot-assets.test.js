import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { atlasBundle } from "../tools/boot-assets.mjs";
import { bootAssets } from "./boot-assets.js";

test("default atlas preserves PNG bytes and animation metadata", async () => {
  const { fileName, source } = atlasBundle();
  assert.match(fileName, /^assets\/atlas-[a-f0-9]{16}\.json$/);
  const files = JSON.parse(source);
  for (const name of ["blocks/stone.png", "blocks/water_still.png.mcmeta", "colormap/grass.png", "entity/chest/normal.png"]) {
    const bytes = await readFile(new URL("../public/media/1.7.10/" + name, import.meta.url));
    assert.deepEqual(Buffer.from(files[name], name.endsWith(".png") ? "base64" : "utf8"), bytes);
  }
});

test("unbundled, unavailable and malformed boot assets allow per-file recovery", async () => {
  assert.equal(await bootAssets(), null);
  assert.equal(await bootAssets("data:application/json,not-json"), null);
  assert.equal(await bootAssets("invalid:"), null);
  assert.deepEqual(await bootAssets("data:application/json,%7B%7D"), {});
});
