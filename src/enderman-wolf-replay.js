import { readFileSync } from "node:fs";
import { JavaRandom } from "./lighting.js";
import { EntityWorld, ENTITY_TYPES, setEntityRandom, entityRandom, setMovingBoxes } from "./entities.js";
import { growSize } from "./horse-live.js";
import { Survival } from "./survival.js";
import { WATER, LAVA, WEB, PISTON_MOVING, FIRE } from "./world.js";
import { fromOriginal } from "./block-registry.js";
import { revengeOf } from "./revenge-target.js";
import { setPathNodeCap } from "./pathfinding.js";
import { makeStack } from "./inventory.js";
import { milkCow, BUCKET } from "./buckets.js"; // b96 mobrec96
import { itemFromOriginal } from "./region-import.js";
import { ItemEntities } from "./item-entities.js";
import { ExperienceOrbs } from "./experience.js";
import { applyExplosion } from "./explosion-simulation.js";
import { candidateOrder } from "./candidate-order.js"; // b83 lead
import { WitchPotions } from "./witch-potions.js";
import { setGameRuleSource, ruleOn } from "./game-rules.js";
import { powerCreeper, creeperIgnite } from "./creeper.js";
import { struckByLightning } from "./weather.js";
import { addMobEffect, speedModifiers } from "./mob-effects.js";
import { liveAttribute } from "./mob-attributes.js";
import { slimeFields } from "./slime.js";
import { startHealth } from "./wither-boss.js";
import { witherState } from "./wither-boss-mobs.js";
import { squidStateOf, batStateOf } from "./squid-bat.js";
import { RedstoneWorld, pistonTile } from "./redstone.js";
import { installPistons } from "./piston-live.js";
import { entityWalkers } from "./entity-simulation.js";
import { getBiome } from "./java-biomes.js"; // b105 mobrec105
import { BOW } from "./mob-equipment.js";
import { mountEntity } from "./mob-riding.js";
import { Arrows, arrowTargets } from "./bow.js"; // b106 mobrec106: the skeleton's arrows
import { mobTargets } from "./projectiles.js";
import { javaTemperature } from "./java-world.js";
import { chargeServerCopy } from "./server-copy-stat.js"; // b89 mobrec89

// Replays one EndermanWolfProbe record (public/research/enderman-wolf-b42-reference.json): the same arena, entity Randoms seeded like the probe's (seed * 10 + index) and logging their draws as
// VillageFightProbe.Log does (nextInt(bound) "i<bound>", nextFloat "f", nextGaussian "g", nextBoolean "b", nextDouble "d"), the player a plain record the host would give the mobs (position, look, helmet,
// game mode, sneaking, invisibility). Per tick a state is [mob rows, sounds, player health lost, player revenge index].
export const reference42 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b42-reference.json", import.meta.url)));
export const reference44 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b44-reference.json", import.meta.url)));
export const referenceCW = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b45cw-reference.json", import.meta.url)));
export const reference46 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b46mp-reference.json", import.meta.url)));
export const reference47sp = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b47sp-reference.json", import.meta.url)));
export const reference45 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b45-reference.json", import.meta.url)));
export const reference50 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b50lb-reference.json", import.meta.url)));
export const reference51 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b51sf-reference.json", import.meta.url)));
export const reference49 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b49po-reference.json", import.meta.url)));
export const reference48 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b48pp-reference.json", import.meta.url)));
export const reference47h = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b47h-reference.json", import.meta.url)));
export const reference88 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b88mr-reference.json", import.meta.url))); // b88 mobrec88
const ref93 = (n) => JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-" + n + "-reference.json", import.meta.url)));
export const reference93 = { ...ref93("b93mr"), records: [...ref93("b93mr").records, ...ref93("b93mr-wither").records] }; // b93 mobrec93: squid and bat, then wither skeleton and wither (two files, each under 2 MB)
export const reference94 = { ...ref93("b94mr"), records: [...ref93("b94mr").records, ...ref93("b94mr-pigman").records] }; // b94 mobrec94: the wither's blue skulls, armour, block breaking, regeneration; then pigman anger and giant fights (two files, each under 2 MB)
export const reference95 = { ...ref93("b95mr"), records: [...ref93("b95mr").records, ...ref93("b95mr-pigman").records, ...ref93("b95mr-sheep").records, ...ref93("b95mr-squid").records] }; // b95 mobrec95: pigman and giant melee fights, then the two weakest families
export const reference96 = { ...ref93("b96mr"), records: [...ref93("b96mr").records, ...ref93("b96mr-pig").records, ...ref93("b96mr-chicken").records, ...ref93("b96mr-sheep").records] }; // b96 mobrec96: cows and mooshrooms, pigs, chickens, sheep shearing with a shears stack
export const reference97 = { ...ref93("b97mr"), records: [...ref93("b97mr").records, ...ref93("b97mr-shears").records] }; // b97 mobrec97: bats, a count-0 shears stack
export const reference100 = { ...ref93("b100mr-witch1"), records: ["b100mr-witch1", "b100mr-witch2", "b100mr-witch3", "b100mr-witch4", "b100mr-bat"].flatMap((n) => ref93(n).records) }; // b100 mobrec100: witch potion skip conditions and combos, a bat in water (five files, each under 1.1 MB)
export const reference109 = { ...ref93("b109mr-water"), records: ["b109mr-water", "b109mr-thorns", "b109mr-thorns2", "b109mr-baby", "b109mr-rider"].flatMap((n) => ref93(n).records) }; // b109 mobrec109: a Flame arrow on a mob in water, Thorns on a mob that hits a skeleton, arrows against baby mobs and a horse's rider (five files, each under 2 MB)
export const reference108 = ref93("b108mr-arrow"); // b108 mobrec108: a bow skeleton's arrow (Punch, Flame) hits a mob in its path
export const reference108s = ref93("b108mr-sun"); // b108 mobrec108: bow skeletons with a helmet in the sun
export const reference107j = ref93("b107mr-jockey"); // b107 mobrec107: spider jockeys (a skeleton or wither skeleton riding a spider)
export const reference107 = ref93("b107mr-bow"); // b107 mobrec107: skeletons with Power, Punch and Flame bows, and a wither skeleton holding a bow
export const reference106 = ref93("b106mr-skeleton"); // b106 mobrec106: a bow skeleton against a survival player, its arrows in row element 14
export const reference105 = ref93("b105mr-snowgolem"); // b105 mobrec105: the snow golem in other biomes, rain, water and above y 64
export const reference92 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b92mr-reference.json", import.meta.url))); // b92 mobrec92
export const reference91 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b91mr-reference.json", import.meta.url))); // b91 mobrec91
export const reference90 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b90mr-reference.json", import.meta.url))); // b90 mobrec90
export const reference89 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b89mr-reference.json", import.meta.url))); // b89 mobrec89
export const reference43 = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b43-reference.json", import.meta.url)));
class LogRandom extends JavaRandom {
  log = [];
  nextBoolean() { const r = super.nextBoolean(); this.log.push("b"); return r; }
  nextInt(b) { const r = super.nextInt(b); if (b !== undefined) this.log.push("i" + b); return r; }
  nextFloat() { this.log.push("f"); return super.nextFloat(); }
  nextGaussian() { this.log.push("g"); this.inGauss = true; try { return super.nextGaussian(); } finally { this.inGauss = false; } }
  nextDouble() { const r = super.nextDouble(); if (!this.inGauss) this.log.push("d"); return r; }
}
const TYPE_OF = { E: "enderman", W: "wolf", A: "wolf", T: "wolf", S: "wolf", O: "wolf", H: "sheep", Z: "zombie",
  C: "cow", M: "mooshroom", P: "pig", R: "horse", L: "ocelot", U: "ocelot", G: "iron_golem", B: "spider", I: "slime", f: "silverfish", g: "giant", z: "pigman", a: "blaze", N: "snow_golem", K: "witch", X: "creeper", c: "cow", p: "pig", m: "mooshroom", e: "sheep", h: "chicken", y: "chicken", // b95: a lamb; b96: chicken and chick
  J: "cave_spider", // b88 mobrec88
  d: "ghast", // b104 mobrec104
  t: "skeleton", 0: "skeleton", // b109 mobrec109: bow skeletons in Thorns armour (t: Thorns III chestplate, 0: Thorns I helmet and Thorns III chestplate)
  x: "skeleton", n: "skeleton", o: "skeleton", r: "skeleton", 1: "skeleton", 2: "skeleton", 7: "skeleton", 9: "skeleton", 8: "wither_skeleton", // b106 mobrec106; b107 mobrec107: the enchanted bows (1 Power III, 2 Punch II, 7 Flame I, 9 all three) and the wither skeleton with a bow (8)
  s: "squid", b: "bat", k: "wither_skeleton", w: "wither", // b93 mobrec93
  i: "slime", j: "slime", l: "magma_cube", u: "magma_cube", v: "magma_cube", // b91 mobrec91: slime 2 and 1, magma cube 2 and 4 (jump delay fixed to 20 in the probe)
  Q: "horse", q: "horse", D: "horse", F: "horse", Y: "horse", V: "horse", 3: "horse", 4: "horse", 5: "horse", 6: "horse" }; // b44: the other EntityAITasks mobs (lower case: a baby)
const ANIMALS = new Set(["cow", "mooshroom", "pig", "horse", "ocelot", "sheep"]);
// b45 (horses): tame adult horses Q and q, a tame donkey D, a wild foal F, a tame foal Y: [type, variant, tame, growing age, max health, speed, jump] (EndermanWolfProbe.b45Horse); R is the wild adult the batch 44 probe builds (health, max health and speed fixed)
const HORSES45 = { R: [0, 0, false, 0, 20, Math.fround(0.2), 0.7], Q: [0, 258, true, 0, 24, 0.25, 0.55], q: [0, 773, true, 0, 18, 0.3, 0.65], D: [1, 0, true, 0, 22, 0.175, 0.5], F: [0, 258, false, -24000, 20, 0.2, 0.7], Y: [0, 258, true, -24000, 20, 0.2, 0.7], 3: [3, 0, false, 0, 15, 0.2, 0.5], 4: [4, 0, false, 0, 15, 0.2, 0.5], 5: [3, 0, true, 0, 15, 0.2, 0.5], 6: [4, 0, true, 0, 15, 0.2, 0.5] }; // b47h: zombie (3) and skeleton (4) horses, wild and tame
const ITEM_OF = { 352: 311, 319: 202 };
const key = (x, y, z) => `${x},${y},${z}`;
const PORT_ID = { 1: 3, 9: WATER, 20: 9 };
function plain(blocks = []) {
  const cells = new Map();
  for (const [x0, y0, z0, x1, y1, z1, id, meta] of blocks) for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
    if (id in PORT_ID) cells.set(key(x, y, z), [PORT_ID[id], meta]);
    else { const c = fromOriginal(id, meta); cells.set(key(x, y, z), [c.id, c.meta]); }
  }
  return { numericSeed: 1, height: 256, floorBelow: true, minX: -3e7, maxX: 3e7, minZ: -3e7, maxZ: 3e7,
    get: (x, y, z) => cells.get(key(x, y, z))?.[0] ?? (y < 0 ? PORT_ID[1] : 0), getMeta: (x, y, z) => cells.get(key(x, y, z))?.[1] ?? 0,
    set: (x, y, z, b, _notify, m = 0) => cells.set(key(x, y, z), [b, m]), put: (x, y, z, b, m) => cells.set(key(x, y, z), [b, m]), solid: (x, y, z) => (cells.has(key(x, y, z)) ? ![0, WATER, LAVA, WEB, PISTON_MOVING, 39].includes(cells.get(key(x, y, z))[0]) : y < 0), surface: () => 1, spawn: () => ({ x: 5.5, y: 0, z: 5.5 }) };
}
const RAD = Math.PI / 180;

export function replayEndermanWolf(r, opts = {}) {
  const was = setPathNodeCap(Infinity);
  try { return run(r, opts); } finally { setPathNodeCap(was); setGameRuleSource(null); setMovingBoxes(null); }
}
function run(r, opts) {
  const types = r.types, n = types.length;
  const ew = new EntityWorld(plain(r.blocks), [], () => 0.5);
  // b101 mobrec101: the record's java.lang.Math.random calls outside a constructor (SeedMath) feed the knockback nudge of a coincident attacker (a witch hit by its own potion), as village-fight-replay.js. The values are taken by tick: the probe's player takes its own poison damage through the same method (an attacker-less hit draws one unused value), which the port's survival does not draw, so a plain queue would fall out of step.
  const mathLeft = (r.mathRandom ?? []).slice(), mathCalls = []; let mathTick = 0;
  if (r.mathRandom) ew.mathRandom = () => { const k = mathLeft.findIndex((x) => x[0] === mathTick), m = k >= 0 ? mathLeft.splice(k, 1)[0] : null; mathCalls.push([mathTick, m ? m[1] : null]); return m ? m[1] : Math.random(); };
  const x96 = /^b9[67]mr/.test(r.name), x95 = /^b9[567]mr/.test(r.name), preEat = []; // preEat: each sheep's grazing timer as the last tick ended
  const x92 = /^b9[234567]mr/.test(r.name); // b92 mobrec92: EndermanWolfProbe B92 ticks the entities a split slime or magma cube spawns (as World.updateEntities does), and row element 12 holds their rows
  ew.probeFixedList = !x92 || x95; // b95: the b95mr records have no slime children, and the probe never ticks a lamb the mating task spawns; b91: EndermanWolfProbe never ticks a spawned entity (its loop walks the fixed `ents` array; the b44 babies and the b45 foals are only added to the push lists), so a born baby is not updated in the pass (not what World.updateEntities does)
  ew.difficulty = 2;
  // Original block 62 (lit furnace) is the port's furnace with a fire; EntityAIOcelotSit reads the furnace's lit id, which the plain cell map cannot hold.
  const lit = (x, y, z) => (r.blocks ?? []).some(([x0, y0, z0, x1, y1, z1, id]) => id === 62 && x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1);
  ew.ocelotBlocks = { chestUsers: () => 0, furnaceLit: lit };
  ew.worldRandom = new JavaRandom(r.seed);
  const worldDraws = { n: 0 }; // b90 mobrec90: the probe's counting World.rand (row element 11); the replay's world random counts the same way
  if (/^b9[01234567]mr/.test(r.name)) { const next = ew.worldRandom.next.bind(ew.worldRandom); ew.worldRandom.next = (bits) => { worldDraws.n++; return next(bits); }; }
  let day = false, rain = false, bright = r.bright, held = 0;
  ew.isDaytime = () => day;
  ew.isRaining = () => rain;
  ew.brightnessLevel = () => bright;
  ew.lightAt = () => r.bright;
  const roofed = (x, z) => r.roofs.some(([x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
  ew.ai.deps.canSeeSky = (x, y, z) => !roofed(x, z);
  // b83 rain83: the enderman reads isWet through `mobs.wet` (World.canLightningStrikeAt at the feet and head cells); in this probe's plains world that is rain and an unroofed column.
  let biomeId = 1; // b105 mobrec105: the probe's "biome" op; every column reads this biome, temperatures from the port's JavaBiome table (javaTemperature adds the height term above y 64)
  ew.world.temperatureAt = (x, y, z) => javaTemperature(getBiome(biomeId), x, y, z);
  ew.wet = (e, h) => rain && (!roofed(Math.floor(e.x), Math.floor(e.z)));
  const ents = [], logs = [], init = [], spawnOpts = {};
  const kidEnts = [], kidLogs = []; // b92: the split children in spawn order (the probe's kids list) and their Entity.rand logs
  if (x92) ew.entitySeed = (c, kind) => { // the child's Entity.rand is the probe's logging Random seeded from the record; the constructor's jump delay (a draw of the probe's own SeedRandom) is the record's input
    if (kind !== "slime-split") return;
    const k = kidEnts.length, lr = new LogRandom(BigInt(r.seed * 10 + 500 + k));
    setEntityRandom(c, lr);
    if (r.kids?.[k]) c.jumpDelay = r.kids[k][2];
    kidEnts.push(c); kidLogs.push(lr);
  };
  [...types].forEach((ch, i) => {
    const [x, z, y0 = 0] = r.pos[i], e = ew.create(TYPE_OF[ch], x, y0, z);
    ew.entities.push(e);
    e.growingAge = "cpmey".includes(ch) ? -24000 : 0; e.onGround = true;
    if (e.type === "zombie") e.knockbackResistance = 0;
    for (const k of ["rotationYaw", "prevRotationYaw", "renderYawOffset", "prevRenderYawOffset", "rotationYawHead", "prevRotationYawHead", "bodyHeadYaw"]) e[k] = 0;
    e.yaw = 0;
    if (ch === "T" || ch === "S" || ch === "O") { e.owner = "player"; e.health = 20; if (ch === "O") e.ownerUuid = "someone"; if (ch === "S") e.sitWish = true; }
    if (ch === "A") e.angry = true;
    if (ch === "H" || ch === "e") { e.color = 0; e.sheared = false; } // b95: the probe's `new wp` has fleece colour 0 (the random colour is onSpawnWithEgg only)
    if (ch === "h" || ch === "y") e.eggTimer = 6001; // b96: the probe fixes timeUntilNextEgg (the constructor draws it from the unseeded Entity.rand)
    if (ch === "I") Object.assign(e, slimeFields(4, () => 0), { jumpDelay: 20 }); // b49po: a size 4 slime with the probe's fixed jump timer (bn = 20)
    if ("ijluv".includes(ch)) Object.assign(e, slimeFields(ch === "j" || ch === "v" ? 1 : ch === "u" ? 4 : 2, () => 0), { jumpDelay: 20 }); // b91 mobrec91
    if (ch === "U") { e.owner = "player"; e.health = 10; }
    if (ch === "R") { e.horse.maxHealth = e.health = 20; e.horse.speed = f32(0.2); } // fixed in the probe too (the rolled health and speed are not task draws)
    if ((r.init || /^b97mr-(baby|rider)109/.test(r.name)) && HORSES45[ch]) { // b109: the foal F of the baby records
      const [type, variant, tame, age, maxHealth, speed, jump] = HORSES45[ch];
      Object.assign(e.horse, { type, variant, tame, maxHealth, speed, jump });
      e.growingAge = age; e.health = maxHealth;
    }
    const lr = new LogRandom(BigInt(r.seed * 10 + i)); logs.push(lr); setEntityRandom(e, lr);
    if (ch === "s") squidStateOf(e, new JavaRandom(BigInt(r.seed * 10 + i))); // b93: the constructor's rotationVelocity roll is the first draw of the seeded stream (SquidBatProbe does the same)
    if (ch === "z" && e.type === "pigman") { e.held = null; e.equipment = [null, null, null, null, null]; e.angerLevel = 0; } // b93: the probe's `new yh` is bare (no golden sword: the native hit is 5, not 9)
    if ("12789".includes(ch)) { // b107 mobrec107: the probe's bows (EntitySkeleton.setCurrentItemOrArmor(0, bow) runs bZ; type 8 is setSkeletonType(1) first, so its fire-immune wither skeleton shoots)
      const ench = { 1: [[48, 3]], 2: [[49, 2]], 7: [[50, 1]], 9: [[48, 2], [49, 1], [50, 1]], 8: [] }[ch];
      e.equipment = [{ id: BOW, count: 1, damage: 0, enchantments: ench.map(([id, lvl]) => ({ id, lvl })) }, null, null, null, null];
    }
    if (ch === "t" || ch === "0") { // b109 mobrec109: the probe's Thorns skeletons (EntitySkeleton with a bow; an iron chestplate with Thorns III, and for 0 an iron helmet with Thorns I)
      e.equipment = [{ id: BOW, count: 1, damage: 0 }, null, null, { id: 307, count: 1, damage: 0, enchantments: [{ id: 7, lvl: 3 }] }, ch === "0" ? { id: 306, count: 1, damage: 0, enchantments: [{ id: 7, lvl: 1 }] } : null];
    }
    if ("nor".includes(ch)) e.equipment = [{ id: BOW, count: 1, damage: 0 }, null, null, null, { id: ch === "r" ? 306 : 298, count: 1, damage: ch === "o" ? 50 : 0 }]; // b108 mobrec108: a leather cap, a worn one (50 of 55), an iron helmet
    if (ch === "w") { e.invul = 220; e.health = startHealth(); } // b93: EntityWither.func_82206_m (BlockSkull spawn): Invul 220 and a third of the health
    if (ch === "V") ew.onSpawnWithEgg(e, spawnOpts); // the herd's GroupData passes on to the next V
    init.push(lr.log.slice()); lr.log.length = 0;
    ents.push(e);
  });
  const survival = new Survival({}, "survival");
  survival.difficulty = 2; survival.protection = 0; survival.health = 1000;
  // Batch 45 (creepers and witches): rows carry a fifth element [explosions, spawned entities, changed cells, player motion]; the arena also needs the
  // item, orb and explosion machinery, the witch's potion list (seeded per throw from the record) and the gamerule mobGriefing.
  const xcw = r.rows[0][5] !== undefined && !r.init; // the horse set (b45, record.init) also has a sixth row element
  const x87 = r.name.startsWith("b87wf"); // b87 mobrec87: the potions fly too (EndermanWolfProbe B87W), after the mobs in the loaded-entity walk
  const x89 = /^b(89|9[01234567])mr/.test(r.name); // b89 mobrec89: the b88mr harness plus the blaze's fireballs in the walk, mob effects and the player's food stats (row element 10)
  const x88 = x89 || r.name.startsWith("b88mr");
  const x90 = /^b9[01234567]mr/.test(r.name); const x91 = /^b9[1234567]mr/.test(r.name); // b90 mobrec90: the b89mr harness plus the world random draw count (row element 11) // b88 mobrec88: a ticked server copy (b47sp rules) whose effects run, and the snow golem's snowballs fly (EndermanWolfProbe B88)
  const items = new ItemEntities(() => 0.5), orbs = new ExperienceOrbs([], () => 0.5), pv = { x: 0, y: 0, z: 0 };
  const potionSeeds = [];
  let grief = true;
  if (xcw) {
    setGameRuleSource((name) => (name === "mobGriefing" ? grief : ruleOn(null, name)));
    ew.potions = new WitchPotions(ew, () => (potionSeeds.length ? potionSeeds.shift() : 0) / 2 ** 48); // an impact's glass sound pitch also takes a random (the client world's, natively): it gets 0
    if (!x87 && !x92) { ew.potions.tick = () => {}; ew.potions.tickOne = () => {}; } // the probe never flies a potion it spawned: the record keeps the launch
  }
  const player = { x: r.pos[n][0], y: r.pos[n][2] ?? 0, z: r.pos[n][1], health: 1000, alive: true, isPlayer: true, yaw: 0 };
  const thrown = [];
  let reported = 0;
  if (x87) { // the potion walk of the live game (entity-simulation.js entityWalkers, kind potion only): each potion updates where World.loadedEntityList has it, after the witch that threw it
    const wstate = { world: ew.world, mobs: ew, position: player, survival };
    ew.walks = entityWalkers(() => ({ state: wstate, hooks: {} }));
    for (const k of [...ew.walks.keys()]) if (k !== "potion" || opts.frozenPotions) ew.walks.delete(k); // opts.frozenPotions (tests): the b86 replay, where a thrown potion never moves
    const throwAt = ew.potions.throwAt.bind(ew.potions);
    ew.potions.throwAt = (e, target) => { const b = throwAt(e, target); if (b) thrown.push(b); return b; };
  }
  // b88 mobrec88: the snowball walk (entity-simulation.js entityWalkers, kinds golemBall and potion), each ball's Entity.rand seeded from the record (row element 5[1] "snowball" seeds, as the witch's potions).
  const balls = [], ballSeeds = [], flying = [];
  let ballsReported = 0;
  if (x88) {
    const wstate = { world: ew.world, mobs: ew, position: player, survival };
    ew.walks = entityWalkers(() => ({ state: wstate, hooks: /^b9[34567]mr/.test(r.name) ? { mobExplosion: (ev) => boom(ev) } : {} })); // b93: a wither skull's blast runs where the walk reaches it (main.js mobExplosion), before the player's own tick
    for (const k of [...ew.walks.keys()]) if (k !== "potion" && k !== "golemBall" && !(k === "skull" && /^b9[34567]mr/.test(r.name))) ew.walks.delete(k); // b93: the wither skull walks where the loaded-entity list has it
    const gb = ew.golemBalls, shoot = gb.shoot.bind(gb);
    gb.projectiles.random = () => (ballSeeds.length ? ballSeeds.shift() : 0) / 2 ** 48;
    gb.shoot = (e, target) => { const n0 = gb.balls.length; shoot(e, target); if (gb.balls.length > n0) { balls.push(gb.balls[gb.balls.length - 1]); flying.push(gb.balls[gb.balls.length - 1]); } };
    if (x92 && ew.potions) { // b92: a witch's potions fly too (B88's throwable loop updates every EntityThrowable in spawn order, snowballs and potions together: row element 9 lists them as one sequence)
      const throwAt = ew.potions.throwAt.bind(ew.potions);
      ew.potions.throwAt = (e, target) => { const b = throwAt(e, target); if (b) { thrown.push(b); flying.push(b); } return b; };
    }
  }
  // b106 mobrec106: a skeleton's arrows (bow.js, ticked after every mob as zc.h does), each arrow's Entity.rand seeded from the record (row element 5[1] "arrow" seeds), compared in row element 14.
  const x106 = /^b97mr-(skel106|bow107|jock107|arrmob108|skelsun108|[a-z]+109)/.test(r.name), arrowSeeds = [], shot = [];
  const arrows = x106 ? new Arrows(() => 0.5) : null;
  if (x106) {
    arrows.events = ew.events; // the shot's random.bow and the hit's random.bowhit join the mob events in tick order
    ew.shoot = (e, target, scale) => {
      arrows.mobRands.set(e, logs[ents.indexOf(e)]);
      arrows.rng = () => new JavaRandom(BigInt(arrowSeeds.length ? arrowSeeds.shift() : 1));
      const a = arrows.skeletonShoot(e, target?.height ? target : { x: target.x, y: target.y, z: target.z, height: 1.8 }, scale, ew.difficulty);
      if (a) shot.push(a);
      return a;
    };
    ew.lateEntity = { lateHook: () => { if (!decDone) { decrement(); decDone = true; } /* b107: the arrows were spawned after the player joined the list, so the player's countdown (EntityPlayerMP.onUpdate) runs before their hits */ arrows.tick(ew.world, { targets: arrowTargets(mobTargets(ew.entities.filter((m) => !m.removedHealth), { x: player.x, y: 0, z: player.z }, 0.6, 1.8), false), mobs: ew, survival, player }); } };
  }
  let arrowsReported = 0;
  // b89 mobrec89: the blaze's small fireballs (fireballs.js, ticked in the mob walk), each one's Entity.rand seeded from the record (row element 5[1] "fireball" seeds).
  const fireballs = [], fireballSeeds = [];
  let fireballsReported = 0, realHp = false;
  if (x89) ew.fireballSeed = () => (fireballSeeds.length ? fireballSeeds.shift() : 0);
  if (/^b9[34567]mr/.test(r.name)) { // b93 mobrec93: a wither skull's Entity.rand is seeded like a fireball's (the aim noise is its first three gaussians): the recorded seed goes through World.random
    const sk = ew.skulls, launch = sk.launch.bind(sk);
    sk.launch = (o) => { const base = ew.random; ew.random = () => (fireballSeeds.length ? fireballSeeds.shift() : 0) / 2 ** 48; try { return launch(o); } finally { ew.random = base; } };
  }
  if (x89) ew.ignite = (x, y, z) => { cells.push([x, y, z, 51, 0]); ew.world.put(x, y, z, FIRE, 0); }; // EntitySmallFireball.onImpact: World.setBlock(fire) beside the block hit (row element 5[2])
  // b89: the probe player's generic.maxHealth is 1000 (its health is put back to 1000 after every tick) until the realhp op sets it to 20, so a hurt tick makes shouldHeal true
  // and FoodStats counts its timer once.
  if (x89) Object.defineProperty(survival, "maxHealth", { get: () => (realHp ? 20 : 1000), configurable: true });
  // b89: the server copy's own (knockback) move during mw.i charges EntityPlayer.addMovementStat's exhaustion, as main.js wires mobs.serverCopyMoved.
  if (x89) ew.serverCopyMoved = (p, e) => { if (!p.riding && !p.sleeping) chargeServerCopy(ew.world, p, e, { survival }); };
  // Batch 46 (mobpush): the probe also ticks its player like EntityPlayerMP.onUpdateEntity after the mobs (the world's player collision and motion) and puts the server copy back at the client's place;
  // the rows' player motion is compared every tick (x and z).
  const x48 = /^b(4[89](pp|po)|50lb|51sf)/.test(r.name), x47 = x48 || x88 || r.name.startsWith("b47sp") || r.name.startsWith("b46mp"), x46 = x47, b47 = r.name.startsWith("b47h");
  ew.ai.player.unticked = !x46;
  ew.ai.player.placed = true; // b86 spcopy86: EndermanWolfProbe puts its server copy at the packet's position before the world tick (VillageFightProbe.at), not in a network tick after it
  if (x48) ew.ai.player.onGround = true; // the probe's copy starts as a grounded player (EndermanWolfProbe B46: onGround true)
  if (x46) ew.ai.player.motion.y = -0.0784000015258789; // the probe player starts as a grounded EntityLivingBase (motionY -0.0784), not on its first tick with motionY 0
  ew.ai.budget.perTick = Infinity;
  // b48pp: real moving piston blocks (redstone.js tiles, piston-live.js pushes) over the arena; the tile loop runs after every entity and before the server copy's update (World.updateEntities, then the network tick).
  const moving = [], rw = x48 ? new RedstoneWorld({ seed: 1 }) : null;
  if (x48) {
    const pistons = installPistons({ redstone: rw, world: ew.world, entities: { mobs: () => ew, serverPlayer: () => ew.ai.player } });
    setMovingBoxes((box) => pistons.collisionBoxes(box));
    ew.afterEntities = () => {
      rw.updateTileEntities();
      for (const m of moving) if (!m.done && m.tile.invalid) { // TileEntityPiston.updateEntity's last call put the stored block back (the probe's cell map follows)
        m.done = true;
        const c = m.tile.block in PORT_ID ? { id: PORT_ID[m.tile.block], meta: m.tile.meta } : fromOriginal(m.tile.block, m.tile.meta); // the tile stores the original's block id
        ew.world.put(m.tile.x, m.tile.y, m.tile.z, c.id, c.meta);
        cells.push([m.tile.x, m.tile.y, m.tile.z, 0, 0]);
      }
    };
  }
  ew.look = { yaw: 180 * RAD, pitch: 0 }; // the port's radians (main.js mobs.look: the enderman stare rule)
  let javaLook = { yaw: 0, pitch: 0 }; // b87 blast87: rotationYaw / rotationPitch in degrees, as main.js playerLook gives them
  ew.playerLook = () => javaLook; // OcelotTempt's scared check reads the player's view
  const booms = [], cells = [], primed = [], gone = new Set(), none = { explode() {} };
  // World.newExplosion for one creeper event (living-simulation.js explodeEvent): Explosion.doExplosionA and B over the arena's systems.
  const boom = (ev) => {
    const x = ev.explode, src = x.source;
    // b83 lead: VillagerProbe.World answers getEntitiesWithinAABBExcludingEntity from one flat ArrayList, so the probe's doExplosionA list is in list order, not
    // blastorder83's chunk walk (candidate-order.js `flat`, as entity-list-replay.js).
    const flat = candidateOrder.flat; candidateOrder.flat = true;
    let out;
    const hiddenSkulls = /^b93mr/.test(r.name) ? ew._skulls : null; // b93: the probe world's explosion double lists the mobs and the player only, so a blast does not push the other skulls in flight
    if (hiddenSkulls) ew._skulls = { list: [], tick() {}, reap() {} };
    try {
      out = applyExplosion({ world: ew.world, random: ew.worldRandom, mobs: ew, items, xpOrbs: orbs, arrows: none, projectiles: none, primed, survival, position: player, velocity: pv, farming: { observe() {} } },
        { x: x.x, y: x.y, z: x.z, size: x.size, exploder: src, attacker: src, smoking: x.smoking ?? true, flaming: !!x.flaming, blue: !!x.blue },
        { sound: (name, o) => ew.events.push({ sound: name, volume: o.volume, pitch: o.pitch }) });
    } finally { candidateOrder.flat = flat; if (hiddenSkulls) ew._skulls = hiddenSkulls; }
    booms.push([x.x, x.y, x.z, x.size, x.flaming ? 1 : 0, x.smoking ?? true ? 1 : 0, out.playerHit ? out.playerHit.push : null]);
    for (const c of out.changes) if (c[1] >= 0) cells.push([c[0], c[1], c[2], 0, 0]); // the probe's world tracks no cell of its implicit floor (y < 0)
    if (src && src.type !== "wither") { ew.entities = ew.entities.filter((m) => m !== src); gone.add(ents.indexOf(src)); } // EntityCreeper.func_146077_cc: setDead
  };
  if (xcw) ew.explodeInline = (ev) => boom(ev); // a creeper explodes inside its own update, before the mobs after it in the list move
  const script = r.script.map((s) => s.split(" ")), vel = new Array(n + 1).fill(null).map(() => [0, 0]), states = [];
  const idxOf = (b) => { if (!b) return -1; if (b.isPlayer) return n; const i = ents.indexOf(b.e ?? b); return i >= 0 || !x92 ? i : kidEnts.indexOf(b.e ?? b) >= 0 ? 1000 + kidEnts.indexOf(b.e ?? b) : -1; };
  // b94: the probe's player counters (EntityPlayerMP.onUpdate: --hurtResistantTime) run after the mobs and before the fireballs and skulls of the same pass
  // (EndermanWolfProbe, the B88 block), so a skull's hit on the player sees the window already counted down for this tick.
  let decDone = false;
  const decrement = () => { survival.protection = Math.max(0, survival.protection - 1); survival.hurtTicks = Math.max(0, survival.hurtTicks - 1); survival.hurtTime = Math.max(0, survival.hurtTime - 1); };
  if (/^b9[45]mr/.test(r.name)) { const sk = ew.skulls, one0 = sk.tickOne.bind(sk); sk.tickOne = (b) => { if (!decDone) { decrement(); decDone = true; } return one0(b); }; }
  // b100 mobrec100: the probe's B88 block counts the player's hurtResistantTime down before its EntityThrowable loop (EndermanWolfProbe), so a witch potion that lands this tick
  // sees the window already counted down; a harm splash 10 ticks after a poison tick hits (window 20 - 10 = 10, not above 10).
  if (/^b97mr-witch100/.test(r.name) && ew.potions) { const po = ew.potions.tickOne.bind(ew.potions); ew.potions.tickOne = (...a) => { if (!decDone) { decrement(); decDone = true; } return po(...a); }; }
  for (let t = 0; t < r.ticks; t++) {
    mathTick = t;
    for (const p of script) {
      if (Number(p[0]) !== t) continue;
      const op = p[1];
      if (op === "look") ew.look = { yaw: f32((180 - Number(p[2])) * RAD), pitch: f32(-Number(p[3]) * RAD) }, player.yaw = ew.look.yaw, javaLook = { yaw: f32(Number(p[2])), pitch: f32(Number(p[3])) };
      else if (op === "helmet") survival.inventory.armor[3] = p[2] === "0" ? null : { id: p[2] === "86" ? 67 : 1, count: 1, damage: 0 };
      else if (op === "day") day = p[2] === "on";
      else if (op === "rain") rain = p[2] === "on";
      else if (op === "biome") biomeId = Number(p[2]);
      else if (op === "bright") bright = Number(p[2]);
      else if (op === "creative") survival.mode = p[3] === "on" ? "creative" : "survival";
      else if (op === "adventure") survival.mode = p[3] === "on" ? "adventure" : "survival";
      else if (op === "invisible") { if (p[3] === "on") survival.effects.add({ id: 14, duration: 1e9, amplifier: 0 }); else survival.effects.remove(14); }
      else if (op === "holdn") {
        const m = p[2] === "0" ? null : itemFromOriginal(Number(p[2]), 0);
        survival.inventory.main[0] = m ? makeStack(m.id, Number(p[3]), m.damage ?? 0) : null; survival.inventory.current = 0; held = m ? m.id : 0;
      }
      else if (op === "holdd") { const m = itemFromOriginal(Number(p[2]), 0); survival.inventory.main[0] = makeStack(m.id, Number(p[3]), Number(p[4])); survival.inventory.current = 0; held = m.id; } // b96: a stack of p[3] with damage p[4]
      else if (op === "agea") { const e = ents[Number(p[2])], was = e.growingAge; e.growingAge = Number(p[3]); if (e.type === "horse") growSize(e, was, ew.world); } // b96: EntityAgeable.setGrowingAge
      else if (op === "egg") ents[Number(p[2])].eggTimer = Number(p[3]); // b96: EntityChicken.timeUntilNextEgg
      else if (op === "age") { const e = ents[Number(p[2])], was = e.growingAge; e.growingAge = Number(p[3]); growSize(e, was, ew.world); } // b47h: EntityAgeable.setGrowingAge resizes the box at once
      else if (op === "ride") mountEntity(ents[Number(p[3])], ents[Number(p[2])], (m) => ew.size(m)[1]); // b107: Entity.mountEntity (a spider jockey: "t ride mount rider")
      else if (op === "mount") { const at = { x: player.x, y: player.y, z: player.z }; ew.horseSeats.mount(ents[Number(p[2])], Object.assign(player, { player: true })); Object.assign(player, at); } // b47h: EntityPlayerMP.mountEntity(horse) (the probe seats the rider only after the horse's update, wi.ac(), so the player stays put for this tick)
      else if (op === "temper") ents[Number(p[2])].horse.temper = Number(p[3]);
      else if (op === "health" && Number(p[2]) === n) { survival.health = Number(p[3]); player.alive = survival.health > 0; } // b90: a player at 0 health (the EntityPlayerMP in its death sequence: isEntityAlive false)
      else if (op === "health") ents[Number(p[2])].health = Number(p[3]);
      else if (op === "shear") ents[Number(p[2])].sheared = p[3] === "on"; // b95: EntitySheep.setSheared
      else if (op === "color") ents[Number(p[2])].color = Number(p[3]); // b95: EntitySheep.setFleeceColor
      else if (op === "invul") ents[Number(p[2])].invul = Number(p[3]); // b94: EntityWither.func_82215_s
      else if (op === "health-old") ents[Number(p[2])].health = Number(p[3]);
      else if (op === "use") {
        // player-edit-simulation.js's order for the mobs here: wolf, ocelot, then EntityAnimal.interact (feed).
        const e = ents[Number(p[2])];
        if (e.type === "creeper") creeperIgnite(e, entityRandom(e)); // EntityCreeper.interact (flint and steel); its sound is cleared with the tick's ops
        else if (e.type === "wolf") ew.wolfInteract(e, survival);
        else if (e.type === "ocelot") ew.ocelotInteract(e, survival);
        else if (e.type === "horse") ew.horseInteract(e, survival, { sneak: false, horses: { player: Object.assign(player, { player: true }), mount: (h, p) => ew.horseSeats.mount(h, p) } }); // b47h: the mount action seats the player
        else if (x96 && (e.type === "cow" || e.type === "mooshroom") && survival.inventory.held?.id === BUCKET && milkCow(survival, { drop: () => {} })) { /* EntityCow.interact: an empty bucket becomes milk */ }
        else if (x96 && ew.saddleUse(e, survival)) { /* ItemSaddle.itemInteractionForEntity */ }
        else if (x96 && ew.mooshroomInteract(e, survival)) { /* EntityMooshroom.interact: bowl, shears */ }
        else if (e.type === "sheep" && ew.shear(e, survival.inventory.held?.id ?? 0, survival)) { /* EntitySheep.interact: shears */ }
        else if (x96 && ew.feed(e, survival.inventory.held?.id ?? 0, survival)) { /* EntityAnimal.interact */ }
        else if (e.type === "sheep" && ew.dye(e, survival.inventory.held, survival)) { /* ItemDye.itemInteractionForEntity */ }
        else if (!x96) ew.feed(e, survival.inventory.held?.id ?? 0, survival);
        held = survival.inventory.held?.id ?? 0;
      }
      else if (op === "hold" && xcw) { const m = p[2] === "0" ? null : itemFromOriginal(Number(p[2]), 0); survival.inventory.main[0] = m ? makeStack(m.id, 1, 0) : null; survival.inventory.current = 0; held = m ? m.id : 0; }
      else if (op === "hold") held = ITEM_OF[p[2]] ?? Number(p[2]); // original item id -> the project's (bone 352 -> 311, raw porkchop 319 -> 202); the player's held item id (the beg tasks)
      else if (op === "sneak") ew.ai.player.sneaking = p[3] === "on";
      else if (op === "fly") ew.ai.player.flying = p[3] === "on"; // b47sp: abilities.isFlying of the server copy
      else if (op === "piston") { // b48pp: BlockPistonMoving with its TileEntityPiston in the cell (original block ids)
        const [px, py, pz, face, ext, block, meta] = p.slice(2, 9).map(Number), tile = pistonTile(block, meta, face, ext === 1, p[9] === "1");
        rw.setRaw(px, py, pz, 36, face); ew.world.put(px, py, pz, PISTON_MOVING, face); rw.setTileEntity(px, py, pz, tile); tile.world = true; tile.x = px; tile.y = py; tile.z = pz;
        moving.push({ tile, done: false });
      }
      else if (op === "ground") { /* b47sp: the onGround flag of every position packet; the record carries it (row element 6) */ }
      else if (op === "angry") ents[Number(p[2])].angry = true;
      else if (op === "sit") ents[Number(p[2])].sitWish = p[3] === "on";
      else if (op === "walk") { vel[Number(p[2])] = [Number(p[3]), Number(p[4])]; }
      else if (op === "move") { const k = Number(p[2]), e = k === n ? player : ents[k]; e.x = Number(p[3]); e.z = Number(p[4]); if (p.length > 5) e.y = Number(p[5]); }
      else if (op === "melee") ew.attack(ents[Number(p[2])], 0, survival, player);
      else if (op === "difficulty") ew.difficulty = survival.difficulty = Number(p[2]);
      else if (op === "grief") grief = p[2] === "on";
      else if (op === "power") powerCreeper(ents[Number(p[2])]);
      else if (op === "fire") { if (Number(p[2]) === n) survival.setFire?.(Number(p[3])); else ents[Number(p[2])].fire = Number(p[3]) * 20; }
      else if (op === "effect") { const k = Number(p[2]), id = Number(p[3]), amp = p.length > 5 ? Number(p[5]) : 0; if (k === n) survival.effects.add({ id, duration: Number(p[4]), amplifier: amp }); else addMobEffect(ents[k], id, Number(p[4]), amp); } // b89: an optional amplifier
      else if (op === "realhp") { survival.health = Number(p[2]); realHp = true; } // b89: the player's max health back to 20 (the port's own), its health set, and no 1000 reset after the tick
      else if (op === "food") { survival.food = Number(p[2]); survival.saturation = f32(Number(p[3])); if (p.length > 4) survival.exhaustion = f32(Number(p[4])); } // b89: FoodStats foodLevel, saturation [, exhaustion]
      else if (op === "bolt") { // Entity.onStruckByLightning on the mob (weather-simulation.js: 5 fire damage, the fire counter, a creeper turns charged)
        const e = ents[Number(p[2])];
        if (x96 && e.type === "pig") { ew.pigStruck(e); continue; } // EntityPig.onStruckByLightning: a pigman, the pig itself takes nothing
        const hit = struckByLightning(e.fire || 0, e.equipment ?? []);
        ew.hazard(e, hit.damage, "inFire"); e.fire = hit.fire;
        if (e.type === "creeper") powerCreeper(e);
      }
      else if (op === "arrowkill") ew.damage(ents[Number(p[2])], Number(p[3]), 0, 0, false, "skeleton", { arrow: true, ...(ents[Number(p[2])].type === "wither" ? { projectile: true, directArrow: true, shooter: { type: "skeleton" } } : {}) }); // DamageSource.causeArrowDamage(arrow, skeleton at the origin)
      else if (op === "hit") {
        const v = Number(p[2]), a = ents[Number(p[3])];
        if (v === n) { const hit = survival.scaledDamage(Math.fround(Number(p[4])), "a " + a.type, { from: a }); if (hit) ew.ai.playerHurtBy(a); }
        else ew.attackEntityFrom(ents[v], Number(p[4]), { from: { x: a.x, z: a.z }, attacker: a, name: "mob", player: false });
      }
    }
    player.x += vel[n][0]; player.z += vel[n][1];
    if (x46) player.y = r.rows[t][7]; // the client's y (the probe's server copy falls and rises with its own motion; the replay takes it as the position packet's y)
    if (!x46) ew.ai.beginTick(player, survival, held); // b46mp, b47sp: ew.tick's own beginTick is the only one, so the position packet counter and the revenge timer count once a tick
    if (!process.env.VF_KEEP) for (const l of logs) l.log.length = 0;
    for (const l of kidLogs) l.log.length = 0;
    booms.length = cells.length = 0;
    const pending = xcw ? ew.events.filter((ev) => !ev.sound) : []; // the kill a script op made queued its drops, orbs and so on: they run with this tick's events
    if (!b47) ew.events.length = 0; // b47h: the sounds a script op made (feed, rear) are in the tick's row
    if (x88) { ballSeeds.length = 0; ballSeeds.push(...r.rows[t][5][1].filter((x) => x[0] === "snowball").map((x) => x[7])); }
    if (x106) { arrowSeeds.length = 0; arrowSeeds.push(...r.rows[t][5][1].filter((x) => x[0] === "arrow").map((x) => x[7])); }
    if (x89) { fireballSeeds.length = 0; fireballSeeds.push(...r.rows[t][5][1].filter((x) => x[0] === "fireball").map((x) => x[7])); }
    if (xcw) { potionSeeds.length = 0; potionSeeds.push(...r.rows[t][5][1].filter((x) => x[0] === "potion").map((x) => x[8])); }
    if (!x47) ew.ai.player.sent = null; // every harness but b47sp sets the probe player (the server copy itself) where the script puts it, so every tick is a position packet (b46mp: put back at the client's place, y included; b47h: a thrown or seated rider)
    if (x46 && !(x48 && (r.rows[t][9].length || r.rows[t][5][2].length))) ew.ai.player.onGround = r.rows[t][6] === 1; // the position packet's onGround flag, as the probe's server copy saw it (b48pp: on a tick with a push row 6 is read after the tile loop moved the copy, so the copy's own flag, kept from its last update, is the input then)
    decDone = false;
    ew.tick(player, survival, held);
    if ((b47 || /^b97mr-rider109-player/.test(r.name)) && player.vehicle) ew.horseSeats.updateRiderPosition(player.vehicle); // b47h: the probe's wi.ac() after the horse's update seats the rider
    if (x88) { // b88: EntityPlayerMP.onUpdate's counters (the probe's mw.h part), then onUpdateEntity's potion effects (Survival.tick's own steps, without the hunger and air the probe player does not show)
      if (!decDone) decrement(); // (b94: the skulls' pass has run it already)
      decDone = false;
      if (x90 && survival.fire > 0) { if (survival.fire % 20 === 0) survival.damage(1, "burning"); survival.fire--; } // b90: Entity.onEntityUpdate's burning step (a fireball hit sets the player alight: setFire(5)), before the effects of onLivingUpdate
      survival.effects.tick(survival);
      if (x89) survival.foodTick(); // b89: EntityPlayer.onUpdate's FoodStats.onUpdate after the effects (natural regeneration, the exhaustion drain, starvation)
    }
    if (ew._golemBalls && !x88) ew._golemBalls.balls.length = 0; // the probe never ticks the snowballs a snow golem throws (the shot's draws are in the record, the flight is not)
    // The probe never ticks a baby the mating task spawned (World.spawnEntityInWorld adds it to no tick list there), so the replay drops it too.
    const born = x96 ? ew.entities.filter((x) => !ents.includes(x) && CLASS96[x.type]).map((x) => CLASS96[x.type]) : []; // b96: a baby, a pigman a lightning bolt made, the cow a sheared mooshroom leaves (the probe prints the class of each as an other entity)
    const lambs = x95 && !x96 ? ew.entities.filter((x) => !ents.includes(x) && x.type === "sheep").length : 0; // b95: a lamb the mating task spawned (the probe prints its class, `wp`, as an other entity)
    const kids = ew.entities.filter((x) => !ents.includes(x) && x.type === "horse").map(horseFlags);
    ew.entities = ew.entities.filter((x) => ents.includes(x) || (x92 && kidEnts.includes(x)));
    let sounds = ew.events.filter((e) => e.sound && !((x87 || x92) && e.splashBreak) && !(x89 && e.sound === "mob.ghast.fireball" && e.volume === 2) && !(x89 && (e.sound === "mob.ghast.charge" || e.sound === "mob.ghast.fireball") && e.volume === 10) && e.sound !== "mob.bat.takeoff" && e.sound !== "mob.wither.spawn" && e.sound !== "mob.wither.shoot" && e.sound !== "mob.zombie.woodbreak").map((e) => [e.sound, e.volume, e.pitch]); // b89: the blaze's shot is World.playAuxSFX 1009 (pitch drawn on the client), which the probe's IWorldAccess sound log never sees
    if (xcw) {
      // The events main.js drains (living-simulation.js drainMobEvents): sound, xp orbs, explosion, item drops, in queue order. An explosion queues its hurt sounds while it
      // damages the mobs and its random.explode last, as Explosion.doExplosionA runs before doExplosionB plays it.
      sounds = [];
      ew.events.unshift(...pending);
      for (let i = 0; i < ew.events.length; i++) {
        const ev = ew.events[i];
        if (ev.sound && !((x87 || x92) && ev.splashBreak) && !(x89 && ev.sound === "mob.ghast.fireball" && ev.volume === 2) && !(x89 && (ev.sound === "mob.ghast.charge" || ev.sound === "mob.ghast.fireball") && ev.volume === 10) && ev.sound !== "mob.bat.takeoff" && ev.sound !== "mob.wither.spawn" && ev.sound !== "mob.wither.shoot" && ev.sound !== "mob.zombie.woodbreak") sounds.push([ev.sound, ev.volume, ev.pitch]); // b87: world event 2002's glass sound is the client's (the probe's playAuxSFX records no sound)
        if (ev.xp) orbs.spawn(ev.xp, ev.position, ev.xpWhole);
        if (ev.explode) boom(ev);
        if (ev.eatGrass) cells.push([ev.eatGrass.x, ev.eatGrass.y, ev.eatGrass.z, 0, 0]); // b95: EntityAIEatGrass's block edit (tall grass gone, or the grass block under the feet turned to dirt)
        if (ev.snowTrail) for (const [bx, by, bz] of ev.snowTrail) cells.push([bx, by, bz, 78, 0]); // b105: the snow golem's trail layers (World.setBlock, original id 78)
        if (ev.blockBreak) cells.push([ev.blockBreak.x, ev.blockBreak.y, ev.blockBreak.z, 0, 0]); // b94: the wither's block sweep (World.func_147480_a) empties the cell
        if (ev.drop) items.dropMob(ev.drop, ev.count, ev.position, ev.damage, ev);
      }
      ew.events.length = 0;
    }
    if (b47) ew.events.length = 0;
    const damage = 1000 - survival.health;
    const playerHealth = survival.health;
    if (!realHp) survival.health = 1000;
    const rows = ents.map((e, i) => {
      const b = ew.ai.brain(e);
      const flags = xcw && e.type === "witch" ? [e.drinking ? 1 : 0, e.drinkTimer ?? 0, e.held ? e.held.damage : -1, liveAttribute(e, "generic.movementSpeed", ENTITY_TYPES.witch.movement, [...(e.drinking ? [[-0.25, 0]] : []), ...speedModifiers(e)])]
        : xcw && e.type === "creeper" ? [e.creeperState, e.fuseTime, e.lastActive, e.powered ? 1 : 0, e.ignited ? 1 : 0]
        : e.type === "enderman" ? [e.screaming ? 1 : 0, e.aggressive ? 1 : 0, e.stareCount ?? 0, e.chaseTimer ?? 0, e.carried ?? 0]
        : e.type === "wolf" ? [e.angry ? 1 : 0, e.sitting ? 1 : 0, e.owner ? 1 : 0, e.sitWish ? 1 : 0, e.inWater ? 1 : 0, ...(r.ext ? [e.love ?? 0, e.growingAge] : [])]
        : e.type === "wither" ? [e.invul ?? 0, witherState(e).bv, ...witherState(e).bt, ...witherState(e).bu] // b93: invulnerable ticks, block-break counter, head target timers
        : e.type === "squid" ? squidFlags(e)
        : e.type === "bat" ? [e.batHanging ? 1 : 0, batStateOf(e).spawnPosition ? [...batStateOf(e).spawnPosition] : null]
        : /^b97mr-[a-z]+109-/.test(r.name) && e.type === "skeleton" ? [1, 2, 3, 4].map((k) => e.equipment?.[k]?.damage ?? null) // b109: the armour damage per slot (boots, legs, chest, helmet)
        : r.init && e.type === "horse" ? horseFlags(e)
        : x96 && e.type === "chicken" ? [e.love ?? 0, e.growingAge, e.eggTimer, e.wingRotation, e.destPos, e.oFlapSpeed, e.oFlap, e.wingRotDelta] // b96: chicken [love, growing age, egg timer, wingRotation, destPos, oFlapSpeed, oFlap, wingRotDelta]
        : x95 && e.type === "sheep" ? [e.love ?? 0, e.growingAge, e.color ?? 0, e.sheared ? 1 : 0, preEat[i] ?? 0] // b95: fleece colour, sheared flag, wp.br: EntitySheep.updateAITasks copies the grazing timer (EntityAIEatGrass.getEatGrassTick) before the tasks run, so the row shows the value the tick started with
        : r.ext && ANIMALS.has(e.type) ? [e.love ?? 0, e.growingAge] : [];
      const legacyTarget = x88 && (e.type === "spider" || e.type === "cave_spider" || (x90 && e.type === "blaze") || (x91 && (e.type === "silverfish" || e.type === "giant" || e.type === "pigman"))) ? ew.silverfishState(e).target : undefined; // b88: a spider's row has entityToAttack
      return [e.x, e.y, e.z, e.removedHealth ?? e.health, legacyTarget !== undefined ? (legacyTarget === ew.ai.player ? n : idxOf(legacyTarget)) : idxOf(b.attackTarget), e.revenge ? (revengeOf(e) === "player" ? n : idxOf(revengeOf(e))) : -1, flags, logs[i].log.slice(), [e.vx, e.vy, e.vz, e.rotationYaw, e.rotationPitch ?? 0, e.rotationYawHead, e.renderYawOffset, e.onGround ? 1 : 0, e.jumping ? 1 : 0, e.moveForward ?? 0, e.moveStrafing ?? 0]];
    });
    if (x95) ents.forEach((e, i) => { preEat[i] = e.eatTimer ?? 0; });
    const state = [rows, sounds, damage, idxOf(ew.ai.player.hurtBy), r.init ? kids : null];
    if (xcw) {
      // Spawned entities, in the record's order of kinds; the count of an item stack is summed per spot (dropFewItems makes one EntityItem of n, the port one of 1 each).
      const spawned = [];
      for (const it of items.items.splice(0)) spawned.push(["item-port", it.stack.id, it.stack.damage ?? 0, it.stack.count, it.x, it.y + 0.125, it.z]);
      for (const o of orbs.orbs.splice(0)) spawned.push(["xp", o.value, o.x, o.posY, o.z]);
      for (let k = 0; k < lambs; k++) spawned.push(["other", "wp"]);
      for (const c of born) spawned.push(["other", c]);
      for (const _ of primed.splice(0)) spawned.push(["other", "xw"]); // EntityTNTPrimed (xw) a blast chained
      for (const b of x87 || x92 ? thrown.slice(reported) : ew.potions.projectiles.balls.splice(0)) spawned.push(["potion", b.damage, b.x, b.y, b.z, b.mx, b.my, b.mz]); // b87: the probe prints a new potion after its first update; the flying ones stay in the list
      reported = thrown.length;
      if (x88) { for (const b of balls.slice(ballsReported)) spawned.push(["snowball", b.x, b.y, b.z, b.mx, b.my, b.mz]); ballsReported = balls.length; }
      if (x106) { for (const b of shot.slice(arrowsReported)) spawned.push(["arrow", b.x, b.y, b.z, b.mx, b.my, b.mz]); arrowsReported = shot.length; }
      if (x89) { for (const b of [...(ew._fireballs?.list ?? []), ...(ew._skulls?.list ?? [])]) if (!fireballs.includes(b)) fireballs.push(b); for (const b of fireballs.slice(fireballsReported)) spawned.push(["fireball", b.x, b.y, b.z, b.vx, b.vy, b.vz]); fireballsReported = fireballs.length; }
      const pm = ew.ai.player.motion; // b46mp: the server copy's motion (mob pushes, hits, blasts); the older sets: the blasts' push on `pv` only
      state.push([booms.slice(), spawned, cells.slice(), [pm.x, pm.y, pm.z]]);
      state.gone = [...gone];
      state.pos = [ew.ai.player.x, ew.ai.player.y, ew.ai.player.z]; // b47sp: where the server copy rests
      if (x48) state.pistons = rw.pistonTiles().map((t) => [t.x, t.y, t.z, t.progress, t.lastProgress]);
      if (x88) { // row element 9: [[k, x, y, z, motion, dead] of each snowball that updated, [the player's effects [id, duration, amplifier]]]
        const all = x92 ? flying : balls, live = all.map((b, k) => [k, b]).filter(([, b]) => !b.deadBefore);
        state[9] = [live.map(([k, b]) => [k, b.x, b.y, b.z, b.mx, b.my, b.mz, b.dead ? 1 : 0]), [...survival.effects.active.values()].filter((e) => !(e.id === 14 && e.duration >= 1e8)).sort((a, b) => a.id - b.id).map((e) => [e.id, e.duration, e.amplifier])];
        for (const b of all) if (b.dead) b.deadBefore = true;
      }
      if (x89) { // row element 10: [[each mob's effects [id, duration, amplifier] by id], [player health, food, saturation, exhaustion, food timer], [[k, x, y, z, motion, dead] of each fireball that updated]]
        const live = fireballs.map((b, k) => [k, b]).filter(([, b]) => !b.deadBefore);
        state[10] = [ents.map((e) => (e.effects ?? []).slice().sort((a, b) => a.id - b.id).map((x) => [x.id, x.duration, x.amplifier])),
          [playerHealth, survival.food, survival.saturation, survival.exhaustion, survival.timer], live.map(([k, b]) => [k, b.x, b.y, b.z, b.vx, b.vy, b.vz, b.dead ? 1 : 0])];
        for (const b of fireballs) if (b.dead) b.deadBefore = true;
      }
      if (x106) { // row element 14: [[k, x, y, z, motion, dead] of each arrow that updated]
        state[14] = shot.map((b, k) => [k, b.x, b.y, b.z, b.mx, b.my, b.mz, b.dead ? 1 : 0]).filter((_, k) => !shot[k].deadBefore);
        for (const b of shot) if (b.dead) b.deadBefore = true;
      }
      if (x90) state[11] = [worldDraws.n]; // row element 11: [World.rand draws so far]
      if (x92) { // row element 12: [x, y, z, health, target, revenge, size, draws, motion] of every child so far, as EndermanWolfProbe's kids list
        state[12] = kidEnts.map((e, k) => {
          const b = ew.ai.brain(e);
          return [e.x, e.y, e.z, e.removedHealth ?? e.health, idxOf(b.attackTarget), e.revenge ? (revengeOf(e) === "player" ? n : idxOf(revengeOf(e))) : -1, e.size, kidLogs[k].log.slice(), [e.vx, e.vy, e.vz, e.rotationYaw, e.rotationPitch ?? 0, e.rotationYawHead, e.renderYawOffset, e.onGround ? 1 : 0, e.jumping ? 1 : 0, e.moveForward ?? 0, e.moveStrafing ?? 0]];
        });
      }
      if (x87) { // row element 6: [[k, x, y, z, motion, dead] of each potion that updated, [the player's effects [id, duration, amplifier]]]
        const live = thrown.map((b, k) => [k, b]).filter(([, b]) => !b.deadBefore); // in the air at the tick's start, or thrown during it (it joins the walk and updates in this pass)
        state[6] = [live.map(([k, b]) => [k, b.x, b.y, b.z, b.mx, b.my, b.mz, b.dead ? 1 : 0]), [...survival.effects.active.values()].sort((a, b) => a.id - b.id).map((e) => [e.id, e.duration, e.amplifier])];
        for (const b of thrown) if (b.dead) b.deadBefore = true;
      }
    }
    if (x96) { const h = survival.inventory.held; state[13] = h ? [ORIGINAL96(h), h.damage ?? 0, h.count] : null; } // b96: row element 13, the held stack [original id, damage, count]
    states.push(state);
  }
  return { states, init, mathCalls };
}
const f32 = Math.fround;
// b96: ItemStack.damageItem leaves a broken stack in the slot with count 0 (damage 0) and nothing on the interact path clears it (the probe never runs the client's cleanup); the port empties the slot, as the client shows it
const emptyStack = (s) => (s && s[2] === 0 ? null : s);
const PORT_TO_ORIGINAL96 = new Map([296, 325, 335, 281, 282, 359, 329, 391, 295, 361, 362, 351, 35].map((id) => [itemFromOriginal(id, 0)?.id, id])); // b96: the held items the records use, port id -> the original's
const ORIGINAL96 = (h) => PORT_TO_ORIGINAL96.get(h.id) ?? -h.id;
const CLASS96 = { sheep: "wp", cow: "wh", mooshroom: "wm", pig: "wo", chicken: "wg", pigman: "yh" }; // b96: the probe prints the obfuscated class of an entity it did not track
// b93: EndermanWolfProbe's squid flags [pitch, prevPitch, yaw, prevYaw, rotation, tentacle, prevTentacle, motionSpeed, rotationVelocity, rotateSpeed, vector x, y, z, air]
const squidFlags = (e) => { const s = squidStateOf(e); return [s.pitch, s.prevPitch, s.yaw, s.prevYaw, s.rotation, s.tentacle, s.prevTentacle, s.motionSpeed, s.rotationVelocity, s.rotateSpeed, s.vecX, s.vecY, s.vecZ, e.air ?? 300]; };
// b45: [love, growing age, type, variant, tame, temper, max health, speed, jump, health] as EndermanWolfProbe.horseFlags
const horseFlags = (e) => [e.love ?? 0, e.growingAge, e.horse.type, e.horse.variant, e.horse.tame ? 1 : 0, e.horse.temper, e.horse.maxHealth, e.horse.speed, e.horse.jump, e.health];

// First tick, mob and field where a replay differs from the record (null when none). Everything is compared for every tick of every record: position, health, target, revenge, flags and every Entity.rand draw
// of every mob, the sounds (name, volume, pitch, in order) and the player's damage and revenge target.
export const comparedTicks = (r) => r.ticks;
const same = (a, b) => (typeof a === "number" && typeof b === "number" ? Object.is(a, b) || a === b : JSON.stringify(a) === JSON.stringify(b));
function soundOf(s) { const [name, vol, pitch] = s.replace(/@$/, "").split("|"); return [name, Math.fround(Number(vol)), Math.fround(Number(pitch))]; }
export function firstDivergence(r, got) {
  const n = r.types.length;
  if (r.init && JSON.stringify(r.init) !== JSON.stringify(got.init)) return ["init", r.init, got.init];
  let exploded = false;
  for (let t = 0; t < r.ticks; t++) {
    const want = r.rows[t], have = got.states[t];
    for (let i = 0; i < n; i++) {
      const w = want[0][i], g = have[0][i];
      // A creeper that exploded is setDead: the original still finishes that update (it falls into its crater, one more AI step) and is never ticked again; the port removes it
      // at once. Only its health is compared on that tick.
      if (have.gone?.includes(i)) { if (!same(w[3], g[3])) return [t, i, "health", w[3], g[3]]; continue; }
      for (let k = 0; k < 6; k++) if (!same(w[k], g[k])) return [t, i, ["x", "y", "z", "health", "target", "revenge"][k], w[k], g[k]];
      if (JSON.stringify(w[6]) !== JSON.stringify(g[6])) return [t, i, "flags", w[6], g[6]];
      if (JSON.stringify(w[7]) !== JSON.stringify(g[7])) return [t, i, "draws", w[7], g[7]];
      for (let k = 0; k < 11; k++) if (!same(w[8][k], g[8][k])) return [t, i, ["vx", "vy", "vz", "yaw", "pitch", "headYaw", "bodyYaw", "onGround", "jumping", "moveForward", "moveStrafing"][k], w[8][k], g[8][k]];
    }
    // fire.fire: the blaze crackle is EntityBlaze.onLivingUpdate's isRemote half; the probe world double records it, the port plays it on the client copy.
    const ws = want[1].map(soundOf).filter(([name]) => name !== "" && name !== "none" && name !== "fire.fire"), gs = have[1].map((s) => [s[0], /^b97mr-(skelsun108|[a-z]+109)-/.test(r.name) ? Math.fround(s[1]) : s[1], s[2]]); // b108: random.break's 0.8F volume is a float natively (the record reads 0.800000011920929), the port plays the double 0.8
    if (JSON.stringify(ws) !== JSON.stringify(gs)) return [t, "sounds", ws, gs];
    if (Math.abs(want[2] - have[2]) > 1e-9) return [t, "player damage", want[2], have[2]];
    if (want[3] !== have[3]) return [t, "player revenge", want[3], have[3]];
    if (want[5] && have[5]) {
      const [wb, ws, wc, wm] = want[5], [gb, gs, gc, gm] = have[5];
      if (wb.length) exploded = true;
      const bad = (k, a, b) => (!deepSame(a, b) ? [t, k, a, b] : null);
      const d = bad("explosions", wb, gb) ?? bad("spawned", spawnedOf(ws), spawnedOf(gs)) ?? /* b104: a ghast fireball sets fire from Explosion.explosionRNG (an unseeded new Random(), not replayable) and the fire cells at y=0 are then burnt or blasted away */ bad("changed cells", wc.filter((c) => !((c[3] === 51 || c[3] === 0) && (c[1] === 0 || /^b97mr-ghast105/.test(r.name)) && /^b97mr-ghast10[45]/.test(r.name))).map((c) => c.slice(0, 3)).sort(cmp), gc.map((c) => c.slice(0, 3)).sort(cmp)) ?? (exploded && !r.name.startsWith("b46mp") && !r.name.startsWith("b47sp") && !/^b(8[89]|90)mr/.test(r.name) && !/^b(4[89](pp|po)|50lb|51sf)/.test(r.name) ? bad("player motion", wm, gm) : null);
      const d2 = /^b(4[89](pp|po)|50lb|51sf)/.test(r.name) ? bad("player motion", wm, gm) ?? bad("server copy position", want[8], have.pos) ?? bad("moving tiles", want[9], have.pistons) : r.name.startsWith("b47sp") || r.name.startsWith("b46mp") || /^b(8[89]|90)mr/.test(r.name) ? bad("player motion", wm, gm) ?? bad("server copy position", want[8], have.pos) : null; // b47sp and b46mp (regenerated in batch 50 under the b47 harness): all three motion axes and the copy's resting position (row element 8)
      if (d) return d;
      if (d2) return d2; // the b46mp records compare the server copy's motion (x, z) every tick; the older sets only after a blast, the only push on a player their probe applied (its player is not ticked)
    }
    if (/^b9[234567]mr/.test(r.name)) {
      if (want[12].length !== have[12].length) return [t, "children", want[12].length, have[12].length];
      for (let k = 0; k < want[12].length; k++) {
        const w = want[12][k], g = have[12][k];
        for (let q = 0; q < 7; q++) if (!same(w[q], g[q])) return [t, "child " + k, ["x", "y", "z", "health", "target", "revenge", "size"][q], w[q], g[q]];
        if (JSON.stringify(w[7]) !== JSON.stringify(g[7])) return [t, "child " + k, "draws", w[7], g[7]];
        for (let q = 0; q < 11; q++) if (!same(w[8][q], g[8][q])) return [t, "child " + k, ["vx", "vy", "vz", "yaw", "pitch", "headYaw", "bodyYaw", "onGround", "jumping", "moveForward", "moveStrafing"][q], w[8][q], g[8][q]];
      }
    }
    if (r.init && JSON.stringify(want[5]) !== JSON.stringify(have[4])) return [t, "spawned horses", want[5], have[4]];
    if (/^b(8[89]|9[01234567])mr/.test(r.name)) { // b88 mobrec88: the flying snowballs and the player's effects (row element 9)
      if (!deepSame(want[9][0], have[9][0])) return [t, "snowballs", want[9][0], have[9][0]];
      if (!deepSame(want[9][1], have[9][1])) return [t, "player effects", want[9][1], have[9][1]];
    }
    if (/^b97mr-(skel106|bow107|jock107|arrmob108|skelsun108|[a-z]+109)/.test(r.name) && !deepSame(want[14], have[14])) return [t, "arrows", want[14], have[14]]; // b106 mobrec106
    if (/^b9[67]mr/.test(r.name) && !deepSame(emptyStack(want[13]), emptyStack(have[13]))) return [t, "held stack", want[13], have[13]]; // b96 mobrec96: the player's held stack after the tick
    if (/^b9[01234567]mr/.test(r.name) && !deepSame(want[11], have[11])) return [t, "world random draws", want[11], have[11]]; // b90 mobrec90: the aux event's pitch is the client's draw, the server world random is not touched by a shot
    if (/^b(89|9[01234567])mr/.test(r.name)) { // b89 mobrec89: the mobs' effects, the player's health and food stats, the fireballs in flight (row element 10)
      if (!deepSame(want[10][0], have[10][0])) return [t, "mob effects", want[10][0], have[10][0]];
      if (!deepSame(want[10][1], have[10][1])) return [t, "player food", want[10][1], have[10][1]];
      if (!deepSame(want[10][2], have[10][2])) return [t, "fireballs", want[10][2], have[10][2]];
    }
    if (r.name.startsWith("b87wf")) { // b87 mobrec87: the flying potions and the player's effects (row element 6)
      if (!deepSame(want[6][0], have[6][0])) return [t, "potions", want[6][0], have[6][0]];
      if (!deepSame(want[6][1], have[6][1])) return [t, "player effects", want[6][1], have[6][1]];
    }
  }
  return null;
}

// Batch 45 extras. Numbers compare as the other fields do (exact); lists of spawned entities compare as sets (the order the explosion and the death queue made them in is not a rule).
const cmp = (a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b));
const deepSame = (a, b) => (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((v, i) => deepSame(v, b[i])) : same(a, b));
function spawnedOf(list) {
  const items = new Map(), out = [];
  for (const e of list) {
    if (e[0] === "item") {
      // The record's ids are the original's (blocks and items); the port's come through itemFromOriginal.
      const m = itemFromOriginal(e[1], e[2]) ?? { id: e[1], damage: e[2] }, k = JSON.stringify([m.id, m.damage ?? 0, e[4], e[5], e[6]]);
      items.set(k, (items.get(k) ?? 0) + e[3]);
    } else if (e[0] === "item-port") { const k = JSON.stringify([e[1], e[2], e[4], e[5], e[6]]); items.set(k, (items.get(k) ?? 0) + e[3]); }
    else if (e[0] === "xp") out.push(["xp", e[1], e[2], e[3], e[4]]); // the velocity is Math.random in EntityXPOrb's constructor
    else if (e[0] === "snowball" || e[0] === "fireball" || e[0] === "arrow") out.push(e.slice(0, 7)); // b89: a fireball's eighth element is its seed too // b88: the record's eighth element is the ball's Entity.rand seed (the replay's input)
    else out.push(e.slice(0, 8));
  }
  for (const [k, n] of items) { const [id, dmg, x, y, z] = JSON.parse(k); out.push(["item", id, dmg, n, x, y, z]); }
  return out.sort(cmp);
}
