// b104 tiles104: records stacks above the item maximum (65, 127) in container clicks (NegStacks3Probe inventory), hopper transfers (HopperProbe), furnace / brewing ticks,
// dispensers and droppers and the comparator signal (Tiles104Probe) from the unchanged 1.7.10 classes into public/research/tiles104-reference.json, replayed by src/tiles104-b104.test.js.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, readFile, writeFile, access, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { overStackScript } from "./tiles104-scripts.mjs";
import { hopperScenarios } from "./tiles104-hopper.mjs";
const exec = promisify(execFile),
  root = path.dirname(fileURLToPath(import.meta.url)),
  exists = (p) => access(p).then(() => true, () => false);
const researchDirs = [process.env.MC_RESEARCH, path.join(root, "research"), path.join(root, "../../tools/research")].filter(Boolean);
let research;
for (const dir of researchDirs) if (await exists(path.join(dir, "minecraft-1.7.10.jar"))) { research = dir; break; }
if (!research) throw new Error("Place minecraft-1.7.10.jar in tools/research or set MC_RESEARCH.");
const jar = path.join(research, "minecraft-1.7.10.jar"), out = path.join(research, "tiles104-probe");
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
await exec("javac", ["-nowarn", "-cp", cp, "-sourcepath", path.join(root, "probes"), "-d", probe, path.join(root, "probes/Tiles104Probe.java"), path.join(root, "probes/Hopper104Probe.java")], { maxBuffer: 1 << 24 });
const run = (cls, args, input) => new Promise((resolve, reject) => {
  const child = execFile("java", ["-cp", cp, cls, ...args], { maxBuffer: 1 << 29 });
  let text = "", err = "";
  child.stdout.on("data", (d) => (text += d));
  child.stderr.on("data", (d) => (err += d));
  child.on("close", (code) => (code ? reject(new Error(err)) : resolve(text)));
  child.stdin.end(input ?? "");
});
const rows = (text) => text.split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l));
const mode = async (cls, m, input) => rows(await run(cls, [m], input));
const { script } = overStackScript();
const sparse = (list) => list.flatMap((v, i) => (v === null ? [] : [[i, v]]));
const inventory = (await mode("Tiles104Probe", "inventory", script)).map((c) => [c.case, sparse(c.inventory), c.cursor, sparse(c.armor), c.current, sparse(c.slots), c.results, c.drops, c.broken]);
const dispense = await mode("Tiles104Probe", "dispense");
const furnace = await mode("Tiles104Probe", "furnace");
const brewing = await mode("Tiles104Probe", "brewing");
const comparator = await mode("Tiles104Probe", "comparator");
const hopperInput = hopperScenarios.map((s) => `scenario ${s.name} ${s.ticks}\n${s.lines.join("\n")}`).join("\n") + "\n";
const hopper = rows(await run("Hopper104Probe", [], hopperInput)).filter((r) => r.kind === "scenario");
const counts = { inventory: inventory.length, furnace: furnace.length, brewing: brewing.length, dispense: dispense.length, comparator: comparator.length, hopper: hopper.length };
const reference = {
  target: "Minecraft Java 1.7.10",
  clientSha1: CLIENT_SHA1,
  method:
    "Unchanged classes (tools/probes/Tiles104Probe.java; NegStacks3Probe inventory and HopperProbe fixtures). Same record formats as public/research/neg-stacks3-reference.json, with stack sizes 65 and 127 " +
    "(above every item's maximum) instead of -n / 0. comparator: Container.calcRedstoneFromInventory (zs.b) over a tile holding the listed id:size:damage stacks in slots 0...",
  counts,
  inventory, furnace, brewing, dispense, comparator, hopper,
  hopperScenarios,
};
await writeFile(path.join(root, "../public/research/tiles104-reference.json"), JSON.stringify(reference) + "\n");
console.log(JSON.stringify(counts));
