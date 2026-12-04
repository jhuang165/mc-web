// b107 tiles107: records hopper carts joined with the Hopper104Probe tile world (Tiles107Probe hcart mode) and cart window clicks (Tiles107Probe cartwin mode) from the unchanged 1.7.10 classes
// into public/research/tiles107-reference.json, replayed by src/tiles107-b107.test.js.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, readFile, writeFile, access, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { hcartScenarios } from "./tiles107-hcart.mjs";
import { cartWindowScript } from "./tiles107-scripts.mjs";
const exec = promisify(execFile),
  root = path.dirname(fileURLToPath(import.meta.url)),
  exists = (p) => access(p).then(() => true, () => false);
const researchDirs = [process.env.MC_RESEARCH, path.join(root, "research"), path.join(root, "../../tools/research")].filter(Boolean);
let research;
for (const dir of researchDirs) if (await exists(path.join(dir, "minecraft-1.7.10.jar"))) { research = dir; break; }
if (!research) throw new Error("Place minecraft-1.7.10.jar in tools/research or set MC_RESEARCH.");
const jar = path.join(research, "minecraft-1.7.10.jar"), out = path.join(research, "tiles107-probe");
const CLIENT_SHA1 = "e80d9b3bf5085002218d4be59e668bac718abbc6";
assert.equal(createHash("sha1").update(await readFile(jar)).digest("hex"), CLIENT_SHA1);
async function library(prefix) {
  for (const p of (process.env.MC_PROBE_LIBS || "").split(path.delimiter).filter(Boolean)) if (path.basename(p).startsWith(prefix)) return p;
  for (const dir of [path.join(os.homedir(), "Library/Application Support/minecraft/libraries"), path.join(os.homedir(), ".minecraft/libraries"), path.join(os.homedir(), ".gradle/caches")]) {
    if (!(await exists(dir))) continue;
    const { stdout } = await exec("find", [dir, "-name", prefix + "*.jar", "-not", "-name", "*sources*"], { maxBuffer: 1 << 24 });
    const hit = stdout.split("\n").filter(Boolean).sort()[0];
    if (hit) return hit;
  }
  throw new Error(`Missing ${prefix}*.jar; list library JARs in MC_PROBE_LIBS.`);
}
const libs = await Promise.all(["guava-", "log4j-api-", "commons-lang3-", "authlib-1.5", "netty-all-", "gson-", "commons-io-", "commons-codec-", "jopt-simple-"].map(library));
const classes = path.join(out, "classes");
await rm(classes, { recursive: true, force: true });
await mkdir(classes, { recursive: true });
await exec("unzip", ["-q", "-o", jar, "*.class", "-d", classes], { maxBuffer: 1 << 24 });
const probe = path.join(out, "probe");
await rm(probe, { recursive: true, force: true });
await mkdir(probe, { recursive: true });
const cp = [probe, classes, ...libs].join(path.delimiter);
await exec("javac", ["-nowarn", "-cp", cp, "-sourcepath", path.join(root, "probes"), "-d", probe, path.join(root, "probes/Tiles107Probe.java")], { maxBuffer: 1 << 24 });
const run = (args, input) => new Promise((resolve, reject) => {
  const child = execFile("java", ["-cp", cp, "Tiles107Probe", ...args], { maxBuffer: 1 << 29 });
  let text = "", err = "";
  child.stdout.on("data", (d) => (text += d));
  child.stderr.on("data", (d) => (err += d));
  child.on("close", (code) => (code ? reject(new Error(err)) : resolve(text)));
  child.stdin.end(input ?? "");
});
const rows = (text) => text.split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l));
const sparse = (list) => list.flatMap((v, i) => (v === null ? [] : [[i, v]]));
const hcartInput = hcartScenarios.map((s) => `scenario ${s.name} ${s.ticks}\n${s.lines.join("\n")}`).join("\n") + "\n";
const hcart = rows(await run(["hcart"], hcartInput)).map((c) => [c.name, c.frames]);
const win = cartWindowScript();
const cartwin = rows(await run(["cartwin"], win.script + "\n")).map((c) => [c.case, sparse(c.inventory), c.cursor, sparse(c.slots.map((v) => v)), c.results, c.drops]);
assert.equal(cartwin.length, win.count);
const counts = { hcart: hcart.length, cartwin: cartwin.length };
await writeFile(path.join(root, "../public/research/tiles107-reference.json"), JSON.stringify({
  target: "Minecraft Java 1.7.10", clientSha1: CLIENT_SHA1,
  method: "Unchanged classes (tools/probes/Tiles107Probe.java). hcart: the Hopper104Probe tile world (real chests, furnaces, hoppers, dispensers, brewing stands in the RedstoneProbe World fixture) with EntityMinecartHopper (xr) / EntityMinecartChest (xm) on a rail, carts ticked before the tile entities; [scenario, frames [per tick the changed cells: container slots, hopper cooldown, cart state alive|cd|en|slots|cell]]. cartwin: [case, inventory, cursor, window slots (sparse), results, drops] for clicks in the EntityMinecartChest (aad) / EntityMinecartHopper (aal) windows with raw counts 65/127/0/-3.",
  counts, hcart, cartwin,
}) + "\n");
console.log(JSON.stringify(counts));
