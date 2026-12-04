import { World, PHYSICS, WATER, LAVA, MOB_SPAWNER, BED, TNT, raycast, collides } from '../world.js';
import { gateSwing, swingsField } from './server-swing.js';
import { capeFields } from './cape-wire.js'; // b71 mpcapes
import { isFence } from '../fences.js'; // b62: the fence lead click
import { Survival, ITEMS, GAME_MODE_IDS } from '../survival.js';
import { PlayerMotion, normalAbilitySpeeds } from '../player-movement.js';
import { abilitiesMessage } from './abilities.js'; // b100 abilities100: S39
import { vectorOf } from '../mpperf83-fast.js'; // b83 mpperf83
import { eachValue89 } from '../mpperf89-fast.js'; // b89 mpperf89
import { fast97, fail97 } from '../mpperf97-fast.js'; // b97 mpperf97
import { fast98 } from '../mpperf98-fast.js'; // b98 mpperf98
import { fast99 } from '../mpperf99-fast.js'; // b99 mpperf99
const NO_BEACON_PLAYERS98 = Object.freeze([]);
import { movePlayer } from '../player-physics.js';
import { moveCheckOn, checkReportedMove } from './server-move-check.js'; // b105 horse105
import { ServerStats } from './server-stats.js'; // b63 mpstats
import { ServerScoreboard } from './server-scoreboard.js'; // b64 mpscoreboard
import { ServerAdmin } from './server-admin.js'; // b68 mpadmin
import { Farming } from '../farming.js';
import { Fluids } from '../fluids.js';
import { Fire } from '../fire.js';
import { Weather, canLightningStrikeAt } from '../weather.js';
import { Trees } from '../trees.js';
import { Plants } from '../plants.js';
import { FallingBlocks } from '../falling.js';
import { serverFallingTile } from './server-falling-tiles.js'; // b78 falling78
import { CommandBlockTiles, installServerCommandBlocks } from './server-command-blocks.js'; // b79 mplanes79; b80 mpcmd80: run on redstone
import { COMMAND_BLOCK } from '../command-block.js'; // b80 mpcmd80
import { setGameRuleSource, ruleOn } from '../game-rules.js'; // b80 mpcmd80
import { Rails } from '../rails.js';
import { Torches } from '../torches.js';
import { Doors } from '../doors-panes.js';
import { Beds } from '../bed.js';
import { LiveRedstone } from '../redstone-live.js';
import { watchSupportLoss, watchFluidSupport } from './server-support-loss.js';
import { serverRedstoneDrop, installServerSkullBreak } from './server-redstone-drops.js'; // b83 mppiston83
import { installResidency } from './server-residency.js'; // b82 mpcmd82
import { ServerPistons } from './server-pistons.js'; // b66 mppistons
import { LightVolume, lightEmission, celestialAngle, skylightSubtracted } from '../lighting.js';
import { sensorSky, celestialRadians } from '../daylight-sensor-time.js'; // b88 tiles88
import { ServerChunkSets } from './server-chunks.js';
import { ServerRules, blockProtected, flightCheck, hardcoreTick } from './server-properties.js'; // b69 serverprops
import { tickScheduledSystems, tickTileSystems, tickBlockEvents } from '../world-tick.js';
import { attachTickTree } from '../tile-ticks.js';
import { placeHeldBlock } from '../block-placement-simulation.js';
import { breakPlayerBlock } from '../block-break-simulation.js';
import { makeStack, copyStack } from '../inventory.js';
import { ItemEntities } from '../item-entities.js';
import { serverClick } from '../server-handlers.js';
import { Signs, ITEM_SIGN, SIGN_LINES, isSign, placeSign } from '../signs.js';
import { Skulls, SKULL, ITEM_SKULL, placeSkull } from '../skull.js';
import { Beacons, BEACON, pyramidLevel, applyBeaconPick, isPaymentItem } from '../pyramid.js';
import { tickBeacons } from '../pyramid-live.js';
import { canSeeSky } from '../weather.js';
import { MobSpawners } from '../mob-spawner.js';
import { ServerChunkViews } from './server-chunk-view.js'; // b71 mpchunks
import { describeTiles, describeCell } from '../tile-sync.js';
import { createServerDig } from '../server-dig.js';
import { eyeInWater } from '../fluids.js';
import { playerMiningState } from '../enchantment-effects.js';
import { BOW, canDraw } from '../bow.js';
import { ITEM_POTION, isSplashDamage } from '../potions.js'; // b63
import { JavaRandom } from '../java-random.js';
import { ServerSurvival, vitalsOf } from './server-survival.js';
import { ServerPvp } from './server-pvp.js'; // b63 mppvp
import { CAKE as CAKE_BLOCK } from '../stems-cake.js';
import { serverCakeEat } from './server-cake.js'; // b72 cakefog72: BlockCake clicks
import { serverDragonEgg } from './server-egg.js'; // b65 mpdragon2: BlockDragonEgg clicks
import { DRAGON_EGG } from '../dragon-egg.js';
import { installMusic, serverMusicUse, serverNoteClick } from './server-music.js'; // b66 mpbooks: note blocks and jukeboxes
import { ServerMaps } from './server-maps.js'; // b69 mpmaps: empty maps, map data, S34 updates
import { placedResultSound } from './server-place-sound.js'; // b74 mpsounds74: S29 place sound
import { placeBlockItem } from './server-place.js'; // b73 mpblocks73: bed, cake, hoe
import { bucketUse, installFluidHooks } from './server-bucket.js'; // b75 mpbuckets75: ItemBucket on the server
import { CAULDRON, restorePots, potsField } from '../stone-utility.js';
import { cauldronActivate, clientSwallows } from './server-cauldron.js'; // b76 mpcauldron76: BlockCauldron.onBlockActivated
import { airUse } from './server-air.js'; // b75 mpusesweep75: armour, glass bottle, egg on water, firework rocket
import { useOnBlock, pistonMovingClick } from './server-use.js'; // b64 mpstats2: seeds, nether wart, spawn eggs
import { ServerFishing } from './server-fishing.js'; // b64 mpstats2: the fishing rod
import { ServerLightning } from './server-lightning.js'; // b66 mplightning: thunderstorm bolts
import { ServerItems } from './server-items.js';
import { ServerAchievements } from './server-achievements.js';
import { ServerWither } from './server-wither.js'; // b63 mpwither
import { ServerGolems } from './server-golems.js'; // b66 mpgolems
import { ServerContainers } from './server-containers.js';
import { swapTiles } from './server-tile-swaps.js'; // b88 tiles88
import { ContainerTicks } from './server-container-ticks.js';
import { ServerMobs, MOB_LIMIT } from './server-mobs.js';
import { loadVillages, saveVillages } from './server-villagers.js'; // b66 mpvillage
import { ServerLeads } from './server-leads.js'; // b62
import { tickSpawners, overworldLight } from './server-spawners.js'; // b63 mpnether3
import { ServerTrade, installTrade } from './server-trade.js'; // b66 mptrade: villager trading windows
import { ServerVehicles, takeRide, takeRideOrQueue } from './server-vehicles.js'; // b61: minecarts, boats and riding; b86 seat86: takeRide (the C0C)
import { ObjectTracker } from './server-object-tracker.js'; // b71 mptrackers71: per-player item and orb tracking
import { upgradeLegacyEnd } from './server-end-upgrade.js';
import { velocityField } from './server-velocity.js'; // b77 mpvelocity77
import { ServerPlayerTracker } from './server-player-tracker.js'; // b73 streamfix73
import { ServerProjectiles } from './server-projectiles.js'; // b62: the one projectile system (dispensers, skeletons, witches, players' bows and throws)
import { ServerDimensions } from './server-dimensions.js'; // b61 mpnether: the Nether, portals and the world swap (server-dimensions.js)
import { setWorldSpawn } from './server-worldcmds.js'; // b68 mpworldcmds: /setworldspawn
import { aimOriginY, serverPosY, SLEEP_BOX } from '../sleeper-eye.js'; // b69 mpfixes69
import { boxesIntersect } from '../mob-spawner.js'; // b83 attack83
import { ServerSleep } from './server-sleep.js'; // b66 mpsleep: beds, the night skip, the bed spawn (server-sleep.js)
import { IDLE_INPUT, cleanInput, cleanLook, validName, encodeColumn, splitChanges } from './protocol.js';
import { placementEntityBlocker } from '../placement-entities.js'; // b81 collide81
import { serverCopyBefore, serverCopyAfter } from './server-copy-step.js'; // b82 mpplace82
import { awaitingPosLook } from './server-pos-look.js'; // b102 horse102
const SLEEP_HALF = SLEEP_BOX / 2; // b83 attack83: a lying player's half width

const noop = () => {};
// What a server-side survival break needs from the world around it. Item entities are real (`itemHost`); the dedicated world has no experience orbs.
// EntityPlayer.itemInUse, by the held item's EnumAction: swords block (ItemSword, 72000 ticks), the bow draws until released, food eats and a milk bucket
// drinks for 32 ticks (this build has no potion items). The pose a remote client draws comes from the held stack, as natively (the flag is only "using", watcher 0 bit 4).
const MILK_BUCKET = 343, USE_TICKS = 32;
const isDrinkUse = (id) => id === MILK_BUCKET || id === ITEM_POTION; // b63 (mpprojectiles2): EnumAction.drink: milk and drinkable potions
// EntityPlayer.updateItemUse(stack, n) on the server: Entity.rand takes the crumb loop's three draws per crumb (the particles go nowhere on a WorldServer), then
// food plays random.eat (volume 0.5 + 0.5 * nextInt(2), pitch (f - f) * 0.2 + 1) and a drink random.drink (world rand, pitch f * 0.1 + 0.9), both through
// World.playSoundToNearExcept: S29 to every other player under 16 blocks (squared distance from the entity's feet to the other's posX/posY/posZ, posY being
// feet + 1.62). ItemFood.onEaten then plays random.burp (0.5, world rand) with World.playSoundAtEntity, which reaches the eater too.
const SOUND_RANGE = 16, EYE_OFFSET = 1.62;
const seeded = () => new JavaRandom(Math.floor(Math.random() * 2 ** 48));
const vectorSpread = p => ({ ...p, copy(v) { Object.assign(this, { x: v.x, y: v.y, z: v.z }); return this; } });
const vector = p => vectorOf(p, vectorSpread); // b83 mpperf83: an {x, y, z} record as one literal, so the player positions share one hidden class
export function cleanHotbar(slots) {
  if (!Array.isArray(slots) || slots.length !== 9) return null;
  const out = [];
  for (const s of slots) {
    if (s === null) { out.push(null); continue; }
    if (!s || !Number.isInteger(s.id) || !ITEMS[s.id] || !Number.isInteger(s.damage ?? 0) || (s.damage ?? 0) < 0 || (s.damage ?? 0) > 32767) return null;
    out.push(makeStack(s.id, 64, s.damage ?? 0));
  }
  return out;
}

// b89 credit89: the look a click arrives with. NetHandlerPlayServer handles a client's packets in order, so a C02 sees the rotation of the C03 sent before it (nh.a(jd)
// offsets 625-678 set it), not one that arrives after it in the same tick; the actions run at the end of the network phase, so each keeps the look of its arrival.
const clickLook = p => (p && Number.isFinite(p.yaw) && Number.isFinite(p.pitch) ? { yaw: p.yaw, pitch: p.pitch } : undefined);

// One dedicated world, independent of all connected tabs. Finite terrain is an
// explicit first-milestone residency policy, not a host player's moving window.
export class DedicatedSimulation {
  constructor(saved = {}, { world = null, gameMode = 'creative', ...options } = {}) {
    saved = upgradeLegacyEnd(saved); // b66 mpend3: an End saved in the 0.93.0 128 window moves into the 256 window (server-end-upgrade.js)
    this.commandBlocks = options.commandBlocks === true || saved.commandBlocks === true; // b63: enable-command-block (default false, as the dedicated server); command block carts run only when set
    this.fishing = new ServerFishing(this); // b64 mpstats2
    this.sleep = new ServerSleep(this); // b66 mpsleep
    this.rules = options.rules instanceof ServerRules ? options.rules : new ServerRules(options.rules ?? {}); this.hardcore = saved.hardcore === true || (saved.hardcore === undefined && this.rules.hardcore); // b69 serverprops: server.properties values; hardcore is a creation-time value kept in the save
    this.difficulty = options.difficulty ?? 2; this.serverSurvival = new ServerSurvival(this); this.pvp = options.pvp !== false; this.pvpRules = new ServerPvp(this); /* b63 mppvp: the `pvp` server property (default true) and C02 attacks on players */ // World.difficultySetting (0-3) for hunger and damage; the players' Survival state
    this.gameMode = gameMode === 'survival' ? 'survival' : 'creative'; // creative (the milestone default) breaks at once; survival runs ItemInWorldManager's dig timer
    if (saved.version !== undefined && saved.version !== 1) throw new Error('Unsupported dedicated save version');
    // b71 mpadmin71: WorldInfo.mapFeaturesEnabled is a creation-time value kept in the save (a saved flag wins over generate-structures); it reaches the finite generator (World's mapFeatures)
    if (typeof saved.generateStructures === 'boolean') this.rules.generateStructures = saved.generateStructures;
    this.world = world ?? new World(saved.seed ?? 'ledoge0', saved.biome ?? 'java', saved.generationVersion ?? 9, 'default', '', this.rules.generateStructures);
    if (this.world.streaming) throw new Error('Dedicated v1 requires a finite world');
    // World.restore deliberately limits browser import batches to 100k cells.
    // A long-lived dedicated world can legitimately edit more cells than that.
    const edits = saved.edits ?? [];
    if (!Array.isArray(edits)) throw new Error('Invalid dedicated edits');
    for (let i = 0; i < edits.length; i += 100000) this.world.restore(edits.slice(i, i + 100000));
    this.time = saved.time ?? 6000;
    // World state the operator commands change (src/servercommands-b59.js): game rules, difficulty, the mode a new player starts in.
    this.gameRules = { ...(saved.gameRules ?? {}) }; if (Number.isInteger(saved.difficulty)) this.difficulty = saved.difficulty; hardcoreTick(this); /* b109 fire109: MinecraftServer.a(rd) pins a hardcore world to Hard at load, not only from the first tick */ this.newPlayerMode = saved.newPlayerMode ?? options.newPlayerMode ?? null; // a saved difficulty wins over the --difficulty option
    this.ticks = saved.ticks ?? 0;
    this.players = new Map();
    this.worldSpawn = null; if (Array.isArray(saved.worldSpawn) && saved.worldSpawn.length === 3) setWorldSpawn(this, saved.worldSpawn); // b68: a /setworldspawn saved with the world (the dimensions are not built yet: the Overworld is this.world)
    // Item entities (EntityItem): a Survival break, drops from a container and the like. Each gets a wire id (`eid`); clients see them in `tick.items` and ask
    // to collect them with `pickup` (the client's own inventory is the authority, as for the hotbar).
    this.items = new ItemEntities();
    this.nextItemId = 0; this.itemsSent = 0;
    this.items.joined = e => { e.eid = ++this.nextItemId; };
    this.items.rain = (x, y, z) => canLightningStrikeAt(this.weather, this.world, x, y, z); // b83 rain83: the Overworld's items (moveEntity's isWet); a dimension's own ItemEntities keeps null
    this.itemHost = { spill: (...a) => this.items.spill(...a), dropBlock: (...a) => this.items.dropBlock(...a), dropPlayer: (...a) => this.items.dropPlayer(...a) };
    this.achievements = new ServerAchievements(this); // b60: server-side achievement triggers (server-achievements.js)
    this.stats = new ServerStats(this); this.stats.watchItems(this.items); // b63 mpstats: per-player statistics (server-stats.js); `stats.add(p, id, n)` is the hook
    this.admin = new ServerAdmin(saved.admin, options); this.admin.savedCount = () => this.savedPlayers.size; /* b84 dedicated84: oi.q */ if (this.rules.playerIdleTimeout) this.admin.idleMinutes = this.rules.playerIdleTimeout; this.admin.onIdleTimeout = n => this.rules.persistIdleTimeout?.(n); /* b70 serverprops2 */ // b69 serverprops: player-idle-timeout is the starting value (a non-zero property wins over the saved one) // b68 mpadmin: ops, bans, IP bans, whitelist (native file shapes), saved with the world
    this.scoreboard = new ServerScoreboard(saved.scoreboard); // b64 mpscoreboard: the one shared scoreboard (objectives, scores, teams), saved with the world
    this.wither = new ServerWither(this); // b63: the T of soul sand and three wither skulls builds a wither (server-wither.js)
    this.golems = new ServerGolems(this); // b66: a pumpkin on snow or iron builds a golem; a broken monster egg lets silverfish out (server-golems.js)
    this.serverItems = new ServerItems(this, saved); // b59: world drops, XP orbs, inventory authority, pickup, saved items (server-items.js)
    this.savedPlayers = new Map(saved.players ?? []);
    this.changes = new Map();
    this.settled = new Set(); // b95 mpobjects95: cells whose light flood and tile cleanup already ran (the entity pass's changes wait for the next tick's flush)
    this.actions = [];
    this.soundRand = seeded(); this.soundsOut = []; // World.rand for the drink and burp pitch; sounds queued this tick
    this.tiles = new Survival(saved.tiles ?? {}, 'creative');
    this.containers = new ServerContainers(this); // chest, furnace, dispenser, hopper, brewing and ender chest windows (server-containers.js)
    // The tile entities the clients are told about (tile-sync.js); flower pots live on the world. Signs and skulls are placed by `edit`, a sign's
    // text comes in by `updateSign` (C12), a beacon's effects by `chooseBeacon` (MC|Beacon) and a spawner's mob by `setSpawnerEntity`; each
    // marks its cell (`tileChanged`) and the next tick sends the description packet (S33 / S35) with the cell changes.
    this.dirtyTiles = new Set();
    const te = saved.tileEntities ?? {};
    restorePots(this.world, te.pots); // b103 tiles103: the flower pot records (an empty pot's Data, an item the port does not draw) were never in the server save
    this.tileEntities = { world: this.world, signs: Signs.fromJSON(te.signs), skulls: Skulls.fromJSON(te.skulls), beacons: new Beacons().fromJSON(te.beacons), spawners: MobSpawners.fromJSON(te.spawners), commandBlocks: CommandBlockTiles.fromJSON(te.commandBlocks) /* b79 mplanes79 */, chests: this.tiles.chests, enders: this.tiles.enderTiles }; // chests/enders: the contChest descriptions (tile-sync.js)
    this.weather = new Weather().restore(saved.weather).restoreSimulation(saved.worldRandom);
    this.farming = new Farming(this.world, saved.farms);
    this.fluids = new Fluids(this.world, { random: this.weather.random });
    this.fluids.load(saved.fluidTicks);
    installFluidHooks(this.fluids, this, 0, () => this.items); // b75 mpbuckets75: fizz and washed-away drops
    this.fire = new Fire(this.world, { weather: () => this.weather,
      stillLava: (x, y, z) => !this.fluids.pending.has(this.fluids.key(x, y, z, LAVA)) });
    this.fire.watch();
    this.fire.sharedRandomTicks = true;
    this.fire.load(saved.fireTicks);
    this.trees = new Trees(this.world, { random: this.weather.random, apply: noop, drop: this.serverItems.stacksDrop,
      light: (x, y, z) => this.light.level(x, y, z, this.darkness) }).watch();
    this.plants = new Plants(this.world, { drop: this.serverItems.stacksDrop, broken: noop, apply: noop }).watch();
    this.falling = new FallingBlocks(this.world, { drop: this.serverItems.fallingDrop, apply: noop, tile: serverFallingTile(this) /* b78 falling78 */,
      rain: (x, y, z) => canLightningStrikeAt(this.weather, this.world, x, y, z), fizz: (name, x, y, z, volume, pitch) => this.soundsOut.push({ name, x, y, z, volume, pitch, except: null }) /* b84 rain84 */ }, saved.falling).watch();
    this.falling.load(saved.fallingTicks);
    for (const System of [Rails, Torches, Doors, Beds]) new System(this.world, { drop: this.serverItems.stacksDrop, apply: noop }).watch();
    watchFluidSupport(this.world, this.fluids, this.serverItems.stacksDrop); // b107 support107
    watchSupportLoss(this.world, this.serverItems.stacksDrop, this.farming); // b84 drops84: signs, ladders, flowers, stems, crops, snow and carpet losing their support (server-support-loss.js)
    installServerSkullBreak(this, this.world, () => this.tileEntities.skulls, () => this.items); // b84 drops84
    this.redstone = new LiveRedstone(this.world, {
      entitiesIn: (box, mode) => mode === 'minecart' || mode === 'inventory' ? this.vehicles?.cartsIn(box, mode) ?? [] : [...this.players.values()].filter(p => p.position.x + .3 > box[0] && p.position.x - .3 < box[3] && p.position.y + 1.8 > box[1] && p.position.y < box[4] && p.position.z + .3 > box[2] && p.position.z - .3 < box[5]).map(p => ({ ...p.position, player: true, living: true })),
      environment: () => { const s = sensorSky(this.time, String(this.gameRules.doDaylightCycle ?? 'true').toLowerCase() === 'true', this.weather.rainStrength(), this.weather.weightedThunder()); return { sky: 15, skylightSubtracted: s.subtracted, celestialAngle: celestialRadians(s.angle), noSky: false }; }, // b88 tiles88: skylightSubtracted from the clock before this tick's step, the angle in float (daylight-sensor-time.js; executed, tiles88-reference.json)
      totalTime: () => this.ticks, // b88 tiles88: the sensors' getTotalWorldTime gate (apa.h), as the beacons' clock below
      skyLight: (x, y, z) => this.light.skyAt(x, y, z),
      drop: serverRedstoneDrop(this, () => this.items), skulls: () => this.tileEntities.skulls, // b83 mppiston83: piston and support-loss drops (server-redstone-drops.js)
    });
    this.redstone.restore(saved.redstone);
    this.tickTree = attachTickTree({ fluids: this.fluids, fire: this.fire, falling: this.falling, redstone: { redstone: this.redstone, tickBegin: () => this.redstone.beginTick() } }); // b93 mpobjects93: one NextTickListEntry TreeSet for the dimension (time, priority, creation id), as the single-player game
    installMusic(this, this.redstone, 0, saved.redstone); // b66 mpbooks: note blocks and jukeboxes (server-music.js)
    installServerCommandBlocks(this, this.redstone, this, 0); // b80 mpcmd80: BlockCommandBlock (server-command-blocks.js)
    this.light = new LightVolume(this.world, (x, y, z, b) => lightEmission(b, this.redstone.lit.has(`${x},${y},${z}`) || this.containers.litFurnaces.has(`${x},${y},${z}`))); // lit repeater or furnace (container-ticks)
    this.dispense = new ServerProjectiles(this, saved.projectiles); // b61: what dispensers fire (arrows, potions, TNT...), sent to clients as dispEnts / dispFx
    this.containers.ticks = new ContainerTicks(this); // hoppers, dispensers, trapped chest power (server-container-ticks.js)
    this.world.blockLight = (x, y, z) => this.light.blockAt(x, y, z);
    this.world.fullLight = (x, y, z) => this.light.level(x, y, z, 0);
    this.farming.lightLevel = (x, y, z) => this.light.level(x, y, z, this.darkness);
    this.farming.rained = (x, y, z) => canLightningStrikeAt(this.weather, this.world, x, y + 1, z);
    this.weather.fire = this.fire.strikes;
    this.chunkSets = new ServerChunkSets(this, this.rules.viewDistance); this.weather.activeChunkSource = this.chunkSets.sourceFor(0); // b67 serverchunks: random ticks, ice, snow and lightning only in the players' chunks
    this.chunkViews = new ServerChunkViews(this); // b71 mpchunks: per-player columns follow the view distance (server-chunk-view.js)
    if (options.residency === true) installResidency(this); // b82 mpcmd82: optional; scheduled block ticks only in natively loaded columns (spawn area, watched squares; server-residency.js)
    this.lightning = new ServerLightning(this); // b66 mplightning: bolt damage and the boltSpawn packet (server-lightning.js)
    this.farming.sharedRandomTicks = true; this.farming.random = this.farming.stemRandom = this.weather.random; // b68 chunkscan2: farmland, crops and stems tick with the other random blocks over the active chunks
    this.weather.blockTick = (x, y, z, b) => this.fire.randomTick(x, y, z, b) || this.trees.randomTick(x, y, z, b) || this.plants.randomTick(x, y, z, b) || this.farming.randomTick(x, y, z, b);
    // Instance hook sees *every* write, including untracked and fluid/redstone
    // writes. Store only the final cell value per tick; never wrap World globally.
    const put = this.world.put.bind(this.world), ownWorld = this.world;
    const self = this, swaps = { get signs() { return self.tileEntities?.signs; }, get containers() { return self.containers; }, own: () => self.world === ownWorld }; // b88 tiles88
    this.world.put = (x, y, z, b, m = 0, track = true) => {
      const old = this.world.get(x, y, z), meta = this.world.getMeta(x, y, z);
      const result = put(x, y, z, b, m, track);
      if (result && (old !== b || meta !== m)) { this.changes.set(`${x},${y},${z}`, [x, y, z, b, m]); this.settled.delete(`${x},${y},${z}`); }
      if (result && old !== b && isSign(old)) this.tileEntities?.signs.remove(x, y, z); // b87 tiles87: BlockSign's breakBlock on any id change (a 63 <-> 68 swap starts a fresh tile)
      if (result) swapTiles(swaps, x, y, z, old, meta, b, m); // b88 tiles88: a meta-only sign rewrite and a chest <-> trapped chest swap (server-tile-swaps.js)
      return result;
    };
    // The mobs (server-mobs.js): EntityWorld on this world, every connected player a target; `mobs: false` leaves them out (a test of something else).
    this.mobs = new ServerMobs(this, saved.mobs, { naturalSpawning: options.mobs !== false, legacyOwner: options.legacyOwner ?? saved.legacyOwner ?? null, inhabited: saved.inhabited }); // b109 inhabit109: InhabitedTime rows // b63: legacyOwner names the single-player save's owner of untagged wolves
    loadVillages(this.mobs, saved, this.world, MOB_LIMIT, options.legacyOwner ?? saved.legacyOwner ?? null); // b66 mpvillage: saved village collection, villagers of generated villages
    this.vehicles = new ServerVehicles(this, saved.vehicles); // b61 mpvehicles
    this.playerTracker = new ServerPlayerTracker(this, (pid, cx, cz) => this.chunkViews.sees(pid, cx, cz), pid => this.chunkViews.takeFresh(pid, 'players')); // b73 streamfix73: EntityPlayerMP tracking (range 512, frequency 2, clamped, needs the sent column)
    this.objectTracker = new ObjectTracker(this, (pid, cx, cz) => this.chunkViews.sees(pid, cx, cz) /* b72 mpstream72: only sent columns */, true); // b72 mpcadence72: cadence mode (itrack packets); b71 mptrackers71: items (64) and orbs (160) per player; server.js cuts each tick message with it
    this.trade = new ServerTrade(this); // b66 mptrade
    this.mobs.villagerUse ??= installTrade(this); // b66 mptrade: the villager click entry mpvillage's interact path calls (true = handled)
    this.leads = new ServerLeads(this); // b62 mpriding2: leads and fence knots (server-leads.js)
    this.vehicles.connect(this.redstone); // b62 mpriding2: powered, detector and activator rails, the detector's cart touch
    this.pistons = new ServerPistons({ sim: this, dim: 0, redstone: this.redstone, world: this.world, mobs: () => this.mobs, items: () => this.items, xp: () => this.serverItems.xp, dispense: () => this.dispense, falling: () => this.falling, vehicles: () => this.vehicles }); // b66 mppistons: entity pushes, S24 and the moving block (server-pistons.js)
    this.dispense.vehicles = { dispenseBoat: (x, y, z) => !!this.vehicles.spawnVehicle('boat', x, y, z), dispenseCart: (type, x, y, z) => !!this.vehicles.spawnVehicle({ 0: 'minecart', 1: 'chest_minecart', 2: 'furnace_minecart', 3: 'tnt_minecart', 5: 'hopper_minecart' }[type], x, y, z) }; // b61 lead: BehaviorDispenseBoat / BehaviorDispenseMinecart (chest and hopper carts keep the stack)
    this.mobs.mobs.ignite = (x, y, z) => this.fire.ignite(x, y, z); // a fireball sets fire where it lands
    this.dimensions = new ServerDimensions(this, saved.dimensions); // b61 mpnether: after every system that watches the Overworld
    this.maps = new ServerMaps(this, saved.maps); // b69 mpmaps: MapStorage, ItemMap.onUpdate and the S34 packets (server-maps.js)
  }
  // Mobs hurt a player here: the player-state track replaces this with the server's health. Returns false when the hit did not land (the default lands and does nothing).
  // A mob's hit (server-mobs.js): the player's own Survival.scaledDamage / damage with the mob's arguments (difficulty scaling, armour, the CombatTracker entry);
  // the death is seen by ServerSurvival.tick. Lead fix at the b59 merge: the mpmobs no-op is replaced by the mpstate health.
  damagePlayer(player, amount, source) { if (!player?.survival || player.dead) return false; if (!this.pvpRules.allows(source?.from, player)) return false; /* b63 mppvp: EntityPlayerMP.canAttackPlayer (pvp=false) */ return source?.call ? source.call() : player.survival.damage(amount, source?.name ?? 'an accident', true, undefined, source?.from ?? undefined); }
  // b89 tiles89: World.skylightSubtracted (ahb.j) as WorldServer.tick (mt.b, bytecode-read) sets it: calculateSkylightSubtracted(1.0F) runs after the weather
  // update and before the clock's step (ays.b / ays.c), so farming, mobs, spawners and sleep read the angle of the world time before this tick's +1
  // (`clockStep`, 0 when doDaylightCycle held it and before the first tick, as World's calculateInitialSkylight at load).
  get darkness() { return skylightSubtracted(celestialAngle(this.time - (this.clockStep ?? 0), 1), this.weather.rainStrength(), this.weather.weightedThunder()); }
  addPlayer(id, name, resumeKey, { skin = null, cape = null } = {}) {
    if (!validName(name) || [...this.players.values()].some(p => p.name.toLowerCase() === name.toLowerCase())) throw new Error('Choose an unused name (1–16 letters, numbers or underscores).');
    if ([...this.players.values()].some(p => p.resumeKey === resumeKey)) throw new Error('That player is already connected.');
    const saved = this.savedPlayers.get(resumeKey), start = saved?.position ?? this.world.spawn();
    const position = vector(start), survival = new Survival(saved?.player ?? {}, this.gameMode);
    if (!saved && this.newPlayerMode) survival.mode = this.newPlayerMode; // /defaultgamemode adventure
    if (saved && Object.hasOwn(GAME_MODE_IDS, saved.player?.gameMode)) survival.mode = saved.player.gameMode; // b70 serverprops2: EntityPlayerMP.readEntityFromNBT (bytecode-read mw.a(dh)) restores `playerGameType` when the tag exists, unless force-gamemode
    if (this.rules.forceGamemode) survival.mode = this.newPlayerMode ?? this.gameMode; // b69 serverprops: force-gamemode puts every joining player in the server's mode (oi.a(mw, mw, ahb))
    for (const key of ['chests', 'furnaces', 'dispensers', 'hoppers', 'brewing', 'enderTiles', 'tableNames']) survival[key] = this.tiles[key];
    const player = { id, name, resumeKey, world: this.world, position, previous: vector(position), velocity: vector({ x: 0, y: 0, z: 0 }), motion: new PlayerMotion(), survival,
      yaw: saved?.yaw ?? 0, pitch: saved?.pitch ?? 0, grounded: false, collidedH: false, flying: false, fallDistance: 0, landedFall: 0, eating: null,
      input: { ...IDLE_INPUT }, lastInput: this.ticks, swing: 0, skin, cape, itemInUse: null, achievementsSaved: saved?.achievements ?? null, spawnpoint: saved?.spawnpoint ?? null, spawnForced: saved?.spawnForced, rand: seeded(), ...(saved?.abilitySpeeds ? { abilitySpeeds: normalAbilitySpeeds(saved.abilitySpeeds) } : {}), // b99 entnbt99: loaded walkSpeed/flySpeed drive this player's server movement
      dig: createServerDig({ crack: (cell, stage) => this.crack(id, cell, stage) }) };
    gateSwing(player); // b101 console101: a C0A swing is only taken when sv.ba's condition holds
    this.serverItems.join(player, saved);
    this.sleep.join(player); // b66 mpsleep: damage wakes a sleeper
    this.stats.join(player, saved); // b63 mpstats
    this.admin.seen(resumeKey, name); this.admin.join(id); // b68 mpadmin: profile cache, idle clock
    this.players.set(id, player);
    this.mobs.addPlayer(player);
    this.vehicles.addPlayer(player); // b61
    this.dimensions.adopt(player, saved); // b61 mpnether: a player saved in the Nether returns to it
    (this.dimensions.vehiclesOf(player) ?? this.vehicles).horses.rejoin(player, saved); // b77 mphorserules77: Player.Riding remounts a horse (b78: in the player's own dimension)
    return player;
  }
  removePlayer(id) {
    const p = this.players.get(id);
    if (p) this.sleep.logout(p); // b66 mpsleep: a sleeper stands beside the bed before the save
    if (p) this.vehicles.removePlayer(p); // b61: a rider is let down before the position is saved
    if (p) this.serverItems.inv.leave(p); // b60: the cursor and crafting grid are thrown
    if (p) this.fishing.drop(p); // b64 mpstats2: the bobber goes with its angler
    if (p) this.trade.leave(p); // b66 mptrade: the villager's customer is released
    if (p) this.maps.leave(p); // b69 mpmaps: the next login gets a new MapInfo
    if (p) this.stats.leave(p); // b63 mpstats: stat.leaveGame
    if (p) this.savedPlayers.set(p.resumeKey, this.savePlayer(p));
    this.chunkViews.leave(id); // b71 mpchunks
    this.players.delete(id); this.admin.leave(id); // b68 mpadmin
    this.mobs.removePlayer(id);
    this.dimensions.removePlayer(id); // b62 mpnether2: the Nether's mob view
  }
  savePlayer(p) { return { position: { x: p.position.x, y: p.position.y, z: p.position.z }, yaw: p.yaw, pitch: p.pitch,
    player: { gameMode: p.survival.mode, /* b70 serverprops2: playerGameType (mw.b(dh)) */ slots: p.survival.inventory.serialize(), current: p.survival.inventory.current, armor: p.survival.inventory.serializeArmor(), ...vitalsOf(p.survival), enderItems: p.survival.enderItems.map(copyStack) }, ...this.serverItems.savedFields(p), ...this.stats.savedFields(p), ...(p.abilitySpeeds ? { abilitySpeeds: { fly: p.abilitySpeeds.fly, walk: p.abilitySpeeds.shownWalk } } : {}), ...(p.achievementsSaved ? { achievements: p.achievementsSaved } : {}), ...(p.spawnpoint ? { spawnpoint: p.spawnpoint, ...(p.spawnForced !== undefined ? { spawnForced: p.spawnForced } : {}) } : {}), ...this.dimensions.savedFields(p), ...this.vehicles.horses.savedFields(p) }; }
  input(id, message) {
    const p = this.players.get(id), input = cleanInput(message.controls), look = cleanLook(message.yaw, message.pitch);
    if (!p || !input || !look || !Number.isInteger(message.current) || message.current < 0 || message.current > 8) return false;
    if (!p.window && !this.serverItems.adopt(p, message)) return false; // an open container window owns the server inventory (server-containers.js)
    // b102 horse102: nh.a(jd) ignores movement packets (C03) until the C06 for the last S08; b102 lead: the held slot (C09) and the steer (C0C) are separate packets and still apply
    if (!awaitingPosLook(this, p)) Object.assign(p, look, { input, lastInput: this.ticks, moved: true });
    takeRideOrQueue(this, p, id, message.ride); // b86 seat86: a riding client's C0C (b92 horse92: read in arrival order, dropped unless mounted)
    p.survival.inventory.current = message.current;
    return true;
  }
  queueEdit(id, message) {
    if (!this.players.has(id) || this.actions.filter(a => a.id === id).length >= 4 || typeof message.place !== 'boolean') return false;
    this.actions.push({ id, place: message.place, ...(message.place && message.air === true ? { air: true } : {}), look: clickLook(this.players.get(id)) }); return true; // b83 attack83: `air`, the C08 with direction 255
  }
  // `pickup`: the eids of items the client sees in reach and has room for. EntityItem.onCollideWithPlayer's own test (ItemEntities.collect: pickup delay over, the
  // player's box grown by 1 / 0.5 / 1) is repeated here with the server's position; each item that passes goes to the player as a `collect` stack. Survival only.
  pickup(id, eids, fits) { return this.serverItems.pickup(this.players.get(id), eids, fits); }
  // b82 fireext82: `b` the fire flag (Entity.isBurning, flag 0 natively) the cadence-off rows lacked; the client draws the flames from it (main.js syncMultiplayerItems)
  itemList() {
    const mode = fast97.mode;
    if (mode === 'off') return this.itemListRef();
    const list = [], a = this.items.items; // b97 mpperf97: one index loop for filter().map() (no closures)
    for (let i = 0; i < a.length; i++) { const e = a[i]; if (!e.dead) list.push({ i: e.eid, stack: e.stack, x: e.x, y: e.y, z: e.z, age: e.age, hover: e.hover, delay: e.delay, mx: e.mx, my: e.my, mz: e.mz, ...(e.fire > 0 ? { b: 1 } : {}), ...(e.velocityChanged ? { vc: 1 } : {}) }); }
    if (mode === 'verify' && JSON.stringify(list) !== JSON.stringify(this.itemListRef())) fail97('itemList');
    return list;
  }
  itemListRef() { return this.items.items.filter(e => !e.dead).map(e => ({ i: e.eid, stack: e.stack, x: e.x, y: e.y, z: e.z, age: e.age, hover: e.hover, delay: e.delay, mx: e.mx, my: e.my, mz: e.mz, ...(e.fire > 0 ? { b: 1 } : {}), ...(e.velocityChanged ? { vc: 1 } : {}) })); } // b83 tracker83: `vc` Entity.velocityChanged (setBeenAttacked: a blast, fire or cactus hurt), the entry's tail S12 (server-object-tracker.js)
  // C07 status 0 / 1 / 2 (`dig`) and the item-in-use start / stop (`use`): queued like an edit and handled in the network tick, after the player's own update.
  queueDig(id, status) {
    if (!this.players.has(id) || ![0, 1, 2].includes(status) || this.actions.filter(a => a.id === id).length >= 4) return false;
    this.actions.push({ id, dig: status, look: clickLook(this.players.get(id)) }); return true;
  }
  // C02 UseEntity, attack: the wire id of a mob (the server repeats the reach test and damages with the held weapon, server-mobs.js).
  queueAttack(id, mob) {
    if (!this.players.has(id) || !Number.isInteger(mob) || mob < 0 || this.actions.filter(a => a.id === id).length >= 4) return false;
    this.actions.push({ id, attack: mob, look: clickLook(this.players.get(id)) }); return true; // b91 credit91: the C02 reads rotationYaw as the C03s before it left it (the Knockback / sprint push)
  }
  // b63 mppvp: C02 UseEntity, attack on another player (the wire id is the player's id); the server repeats processUseEntity's reach test (server-pvp.js).
  queuePvpAttack(id, target) {
    if (!this.players.has(id) || typeof target !== 'string' || target.length > 64 || this.actions.filter(a => a.id === id).length >= 4) return false;
    this.actions.push({ id, pvp: target, look: clickLook(this.players.get(id)) }); return true;
  }
  // C02 UseEntity, interact (b61 animal-use.js): feed, breed, shear, milk, saddle, dye an animal; `claim` is the client's own prediction.
  queueAnimUse(id, mob, claim) {
    if (!this.players.has(id) || !Number.isInteger(mob) || mob < 0 || this.actions.filter(a => a.id === id).length >= 4) return false;
    this.actions.push({ id, animUse: mob, claim: claim === true }); return true;
  }
  queueVehicle(id, m) { return this.vehicles.queue(id, m); } // b61: C02 on a minecart or boat (server-vehicles.js)
  queueUse(id, active) {
    if (!this.players.has(id) || typeof active !== 'boolean' || this.actions.filter(a => a.id === id).length >= 4) return false;
    this.actions.push({ id, use: active, look: clickLook(this.players.get(id)) }); return true; // b91 credit91: the release (C07 status 5) shoots along the look it arrived with
  }
  // The server's ray for a dig: the cell the player's own position and look aim at (no client coordinate is trusted), or null.
  aimCell(p) {
    const eye = { x: p.position.x, y: aimOriginY(p.position.y, p.sleeping, PHYSICS.eye), z: p.position.z }; // b69 mpfixes69: a sleeper aims from posY (sleeper-eye.js)
    const dir = { x: -Math.sin(p.yaw) * Math.cos(p.pitch), y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * Math.cos(p.pitch) };
    const target = raycast(this.world, eye, dir, 5);
    if (!target) return null;
    const gate = serverClick({ limit: this.rules.maxBuildHeight, kind: 'dig', player: [p.position.x, serverPosY(p.position.y, p.sleeping), p.position.z], pos: target.block, adjacent: target.adjacent, hasMoved: !!p.moved });
    if (!gate.accept) { p.refusal = gate.message ?? null; return null; } // a refused dig is silent natively; only the build-height text can reach the player
    return [...target.block];
  }
  // Block.getPlayerRelativeBlockHardness for this player as it is now (null for an air cell), the rate ItemInWorldManager's timer multiplies.
  digRate(p, cell) {
    const b = this.world.get(cell[0], cell[1], cell[2]);
    return b ? playerMiningState(p.survival, b, p.survival.held?.id ?? 0, eyeInWater(this.world, p.position.x, p.position.y + PHYSICS.eye, p.position.z), p.grounded).progress : null;
  }
  breakDug(p, cell) {
    const state = { ...p, world: this.world, farming: this.farming, trees: this.trees, items: this.itemHost, xpOrbs: this.serverItems.xp, heldTool: p.survival.held?.id ?? 0 };
    return this.serverItems.afterBreak(p, cell, () => breakPlayerBlock(state, cell, { skulls: this.tileEntities.skulls, creative: p.survival.creative, harvested: info => this.stats.harvested(p, info) /* b63 mpstats */, releaseSilverfish: (x, y, z) => this.golems.release(x, y, z) /* b66 */ }));
  }
  // World.destroyBlockInWorldPartially -> S25 (bytecode-read, WorldManager mp.b): every player except the breaker, in the same world and under 32 blocks
  // (squared distance from the player's feet below 1024), gets the stage. Stage -1 (or 10, an air cell) takes the crack away.
  crack(breaker, cell, stage) {
    for (const o of this.players.values()) {
      if (o.id === breaker || (o.dimension | 0) !== (this.players.get(breaker)?.dimension | 0)) continue; // b61: the same dimension only
      const dx = cell[0] - o.position.x, dy = cell[1] - o.position.y, dz = cell[2] - o.position.z;
      if (dx * dx + dy * dy + dz * dz < 1024) (o.cracksOut ??= []).push({ id: breaker, x: cell[0], y: cell[1], z: cell[2], stage });
    }
  }
  // C07 for a Survival player: status 0 starts the timer (an instant block breaks), status 1 is cancelDestroyingBlock, status 2 asks the timer to finish.
  // A Creative player breaks at once on status 0 (the same path as `edit`); 1 and 2 do nothing for them. NetHandlerPlayServer resends the block (S23)
  // after status 1 or 2 when it is not air.
  handleDig(p, status) {
    if (p.survival.creative) return status === 0 ? this.edit(p, false) : false;
    if (status === 1) {
      p.dig.abort();
      const at = this.aimCell(p);
      if (at && this.world.get(at[0], at[1], at[2])) (p.resendCells ??= []).push(at);
    } else {
      const cell = this.aimCell(p);
      if (!cell) return false;
      if (status === 0) {
        if (blockProtected(this, p, cell)) { (p.resendCells ??= []).push(cell); return false; } // b69 serverprops: spawn-protection
        p.swing = 6;
        if (this.world.get(cell[0], cell[1], cell[2]) === DRAGON_EGG) serverDragonEgg(this.world, cell[0], cell[1], cell[2]); // b65 mpdragon2: onBlockClicked (Survival; mining then continues on the cell)
        serverNoteClick(this, cell); // b66 mpbooks: BlockNote.onBlockClicked
        serverCakeEat(this.world, p.survival, cell[0], cell[1], cell[2]); // b72 cakefog72: BlockCake.onBlockClicked eats a slice; mining continues
        const rate = this.digRate(p, cell);
        p.dig.start(cell, rate);
        if (rate !== null && Math.fround(rate) >= 1) this.breakDug(p, cell);
        return true;
      }
      const r = p.dig.finish(cell, this.digRate(p, cell));
      if (r === 'break') this.breakDug(p, cell);
      else if (this.world.get(cell[0], cell[1], cell[2])) (p.resendCells ??= []).push(cell);
      return r === 'break';
    }
    return true;
  }
  // EntityPlayer.itemInUse: the right button on a sword, bow, food or milk bucket starts it (ItemFood needs hunger, and a Creative player cannot
  // eat); releasing it ends it. A changed held item clears it (EntityPlayer.onUpdate), so does a finished eat or drink. Presence carries only the flag.
  handleUse(p, active) {
    if (!active) { if (p.itemInUse?.bow) this.dispense.shootBow(p, p.itemInUse.ticks); /* b62: C07 release */ p.itemInUse = null; return true; }
    if (p.itemInUse) return false;
    if (p.useSwallowed !== undefined && this.ticks <= p.useSwallowed + 1) { p.useSwallowed = undefined; return false; } // b77: PlayerControllerMP.onPlayerRightClick returned true, sendUseItem never ran
    const held = p.survival.held, id = held?.id ?? 0, item = ITEMS[id];
    if (item?.kind === 'sword') p.itemInUse = { id, block: true };
    else if (id === BOW && canDraw(p.survival)) p.itemInUse = { id, bow: true, ticks: 0 };
    else if (id === MILK_BUCKET) p.itemInUse = { id, ticks: USE_TICKS };
    else if (id === ITEM_POTION && !isSplashDamage(held.damage | 0)) p.itemInUse = { id, ticks: USE_TICKS }; // b63: ItemPotion.onItemRightClick, a drinkable bottle (a splash one is thrown by throwHeld); Creative may drink too
    else if (item?.food && !p.survival.creative && (p.survival.food < 20 || item.alwaysEdible)) p.itemInUse = { id, ticks: USE_TICKS };
    return !!p.itemInUse;
  }
  tickUse(p) {
    const use = p.itemInUse;
    if (!use) return;
    if ((p.survival.held?.id ?? 0) !== use.id) { p.itemInUse = null; return; }
    if (use.bow) { use.ticks++; return; }
    if (use.block) return;
    // EntityPlayer.onUpdate: updateItemUse(stack, 5) while the remaining count is 25 or less and a multiple of 4, then the count falls; at 0 onItemUseFinish
    // runs updateItemUse(stack, 16) and the item's onEaten (the burp), then clears the item in use.
    if (use.ticks <= 25 && use.ticks % 4 === 0) this.useSound(p, use, 5);
    if (--use.ticks <= 0) {
      (p.itemsOut ??= []).push({ type: 'useDone', id: use.id }); // b65 lead: EntityPlayerMP.onItemUseFinish sends S19 status 9 to the eater first (mw.p bytecode), ahead of the S2F of the eaten stack
      this.useSound(p, use, 16);
      if (!isDrinkUse(use.id)) this.soundsOut.push({ name: 'random.burp', x: p.position.x, y: p.position.y, z: p.position.z, volume: 0.5, pitch: Math.fround(Math.fround(this.soundRand.nextFloat() * Math.fround(0.1)) + Math.fround(0.9)), except: null });
      if (!isDrinkUse(use.id)) this.serverSurvival.finishEating(p, use.id); else this.serverSurvival.finishDrinking(p); // b63: finishDrinking also does ItemPotion.onEaten // b60: milk uses a bucket and clears the effects
      p.itemInUse = null; // the eat or drink completes; its food, potion and bottle effects are not modelled here
    }
  }
  useSound(p, use, n) {
    const at = { x: p.position.x, y: p.position.y, z: p.position.z, except: p.id };
    if (isDrinkUse(use.id)) { this.soundsOut.push({ name: 'random.drink', ...at, volume: 0.5, pitch: Math.fround(Math.fround(this.soundRand.nextFloat() * Math.fround(0.1)) + Math.fround(0.9)) }); return; }
    for (let i = 0; i < n * 3; i++) p.rand.nextFloat();
    const volume = Math.fround(0.5 + Math.fround(0.5 * p.rand.nextInt(2))), a = p.rand.nextFloat(), b = p.rand.nextFloat();
    this.soundsOut.push({ name: 'random.eat', ...at, volume, pitch: Math.fround(Math.fround(Math.fround(a - b) * Math.fround(0.2)) + 1) });
  }
  // WorldManager.playSound / playSoundToNearExcept -> ServerConfigurationManager.sendToAllNearExcept: the players (but `except`) whose posX/Y/Z is within the range.
  deliverSounds() {
    const queue = fast98.mode === 'off' ? this.soundsOut.splice(0) : this.soundsOut;
    if (!queue.length) return; // b98 mpperf98: nothing queued, nothing copied
    const quick = fast99.mode !== 'off', all = quick ? [...this.players.values()] : null; // b99 mpperf99: one list for every sound of the call (same order), not one Map iterator per sound
    for (let qi = 0; qi < queue.length; qi++) {
      const s = queue[qi];
      const range = s.volume > 1 ? SOUND_RANGE * s.volume : SOUND_RANGE;
      for (const o of quick ? all : this.players.values()) {
        if (o.id === s.except || (o.dimension | 0) !== (s.dim ?? this.players.get(s.except)?.dimension ?? 0)) continue; // b61: the sound's dimension (the eater's, unless tagged)
        const dx = s.x - o.position.x, dy = s.y - (o.position.y + EYE_OFFSET), dz = s.z - o.position.z;
        if (dx * dx + dy * dy + dz * dz < range * range) (o.soundsOut ??= []).push({ name: s.name, x: s.x, y: s.y, z: s.z, volume: s.volume, pitch: s.pitch });
      }
    }
    if (queue === this.soundsOut) queue.length = 0;
  }
  // b83 attack83: `air` is the C08 with direction 255 alone (nh.a(jo): tryUseItem = Item.onItemRightClick, no block click, no reach or height gate and no S23 resend).
  // The client sends it in place of the block C08 when its own ItemBlock canPlaceItemBlockOnSide refused (right-click-swing.js clientWithholdsPlace).
  edit(p, place, air = false) {
    if (place && this.vehicles.pigs.stick(p)) return true; // b62: ItemCarrotOnAStick.onItemRightClick boosts the pig under the player (server-riding.js)
    // A Survival player breaks only through `dig` and its timer.
    if (!place && !p.survival.creative) return false;
    // Compute the ray on the server from authoritative position/look. No client
    // block coordinate, reach, held item or collision claim is trusted.
    const eye = { x: p.position.x, y: aimOriginY(p.position.y, p.sleeping, PHYSICS.eye), z: p.position.z }; // b69 mpfixes69: a sleeper aims from posY (sleeper-eye.js)
    const dir = { x: -Math.sin(p.yaw) * Math.cos(p.pitch), y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * Math.cos(p.pitch) };
    const target = air ? null : raycast(this.world, eye, dir, 5);
    if (!target) return place && (bucketUse(this, p, eye, dir) /* b75 mpbuckets75: ItemBucket's own liquid trace, water needs no block target */ || airUse(this, p, eye, dir, null) /* b75 mpusesweep75 */ || this.vehicles.useHeld(p, null) || this.dispense.throwHeld(p) || this.fishing.use(p) || this.maps.useEmpty(p)); /* b64: C08 with the rod */ /* b69 mpmaps: ItemEmptyMap.onItemRightClick */ // b62: thrown items // b61: a boat is placed on water the block ray misses (b63: in the Nether too, sim.vehicles is that dimension's)
    // NetHandlerPlayServer C07 / C08 (server-handlers.js): block centre within 8 of the feet for a place (and the player has sent a position),
    // 6 from the eye offset for a dig, nothing at or above the 256 build limit. The ray's 5 blocks sit inside both distances, so only the height
    // and the has-moved rule can refuse here; the refusal text is kept on the player for the connection to deliver.
    const feet = [p.position.x, serverPosY(p.position.y, p.sleeping), p.position.z]; // b69 mpfixes69: native posY (a lying player's is minY + 0.2)
    const gate = serverClick({ limit: this.rules.maxBuildHeight, kind: place ? 'place' : 'dig', player: feet, pos: target.block, adjacent: target.adjacent, hasMoved: !!p.moved });
    // nh.a(jo) always ends a block placement packet (any face but 255) with an S23 for the clicked cell and for the cell on the clicked face, to
    // that player only, accepted or not; a refused dig (status 0, 1, 2 over 6 blocks or at the height limit) returns silently and resends nothing.
    if (place) p.resendCells = [target.block, target.adjacent];
    if (!gate.accept) { p.refusal = gate.message ?? null; return false; }
    if (blockProtected(this, p, target.block)) { if (!place) p.resendCells = [target.block]; return false; } // b69 serverprops: spawn-protection, nh C07 / C08 send S23 instead
    p.swing = 6;
    const state = { ...p, world: this.world, farming: this.farming, trees: this.trees, items: { spill: noop }, heldTool: p.survival.held?.id ?? 0 };
    if (!place) return this.serverItems.afterBreak(p, target.block, () => breakPlayerBlock(state, target.block, { skulls: this.tileEntities.skulls, creative: true, harvested: info => this.stats.harvested(p, info) /* b63 mpstats */, releaseSilverfish: (x, y, z) => this.golems.release(x, y, z) /* b66 */ }));
    // Block activations that don't open a GUI remain shared.
    const [x, y, z] = target.block, b = this.world.get(x, y, z);
    if ([108, 111, 112, 124, 126, 127].includes(b) && !p.input.sneak) { this.redstone.use(x, y, z); return true; }
    // BlockBeacon.onBlockActivated: a sneak-free click opens ContainerBeacon (S2D open window), described to the player by `openBeacon`.
    if (b === BEACON && !p.input.sneak) return this.openBeacon(p, x, y, z);
    if (place && pistonMovingClick(this, p, x, y, z, b)) return true; // b79 mplanes79: a moving block whose tile is gone is removed
    if (b === DRAGON_EGG && !(p.input.sneak && p.survival.held)) return serverDragonEgg(this.world, x, y, z) || true; // b65 mpdragon2: BlockDragonEgg.onBlockActivated
    if (b === CAKE_BLOCK && !(p.input.sneak && p.survival.held) && serverCakeEat(this.world, p.survival, x, y, z)) return true; // b72 cakefog72: BlockCake.onBlockActivated
    if (place && clientSwallows(b, p)) p.useSwallowed = this.ticks; // b77 mpknots77: no item use (eat, drink, block, draw) follows a cauldron click
    if (place && b === CAULDRON && !(p.input.sneak && p.survival.held) && cauldronActivate(this, p, x, y, z)) return true; // b76 mpcauldron76: water bucket, glass bottle, leather armour
    const noRightClick = place && clientSwallows(b, p); // b76 mpcauldron76: the client sends no item-use packet after a cauldron click
    if (place && serverMusicUse(this, p, target.block, b, p.survival.held?.id ?? 0)) return true; // b66 mpbooks: BlockNote / BlockJukebox.onBlockActivated, ItemRecord.onItemUse
    // b86 blastcover86: BlockTNT.onBlockActivated (aob.a(ahb,III,yz,IFFF), bytecode-read): flint and steel in hand primes the block with the player as placer (func_150114_a, meta 1),
    // sets it to air and damages the item by 1 (not in Creative). The server had no such branch, so the click lit the face cell and the TNT burnt with no placer.
    if (place && b === TNT && !(p.input.sneak && p.survival.held) && ITEMS[state.heldTool]?.kind === 'flint_and_steel') { this.dispense.prime(x + 0.5, y + 0.5, z + 0.5, true, { placer: p }); this.world.set(x, y, z, 0, true, 0); if (!p.survival.creative) p.survival.wear(state.heldTool); return true; }
    if (b === BED && !(p.input.sneak && p.survival.held) && this.sleep.use(p, x, y, z)) return true; // b66 mpsleep: BlockBed.onBlockActivated
    if (this.containers.use(p, x, y, z, b, !(p.input.sneak && p.survival.held))) return true; // BlockChest / BlockFurnace ... onBlockActivated: S2D open window
    if (place && isFence(b) && this.leads.fence(p, [x, y, z], { eye, dir, distance: target.distance })) return true; // b62: BlockFence.onBlockActivated: a lead in hand ties the holder's mobs to a knot
    if (place && this.vehicles.hanging.useHeld(p, target)) return true; // b68 mppaintings: ItemHangingEntity.onItemUse (painting, item frame) on the clicked wall
    if (place && this.vehicles.useHeld(p, target)) return true; /* b63: sim.vehicles is the player's dimension's */ // b61: minecart on a rail, boat on water
    const id = state.heldTool;
    if (place && !noRightClick && bucketUse(this, p, eye, dir)) return true; // b75 mpbuckets75: ItemBucket.onItemRightClick after the block's own use
    if (place && !noRightClick && airUse(this, p, eye, dir, target)) return true; // b75 mpusesweep75: armour, glass bottle, egg on water, firework rocket
    if (this.dimensions.useItem(p, target, id)) return true; // b61: ItemFlintAndSteel (server-dimensions.js)
    if (id === WATER || id === LAVA) return false;
    // ItemSign.onItemUse / ItemSkull.onItemUse on the server ray (signs.js, skull.js): the placer becomes the sign's editor and gets the S36
    // open-editor message; a head keeps its type and (on top of a block) its rotation. b63: a completed T builds a wither (server-wither.js).
    if (id === ITEM_SIGN) {
      return placeSign({ world: this.world, survival: p.survival, yaw: p.yaw }, { id, target }, { signs: this.tileEntities.signs,
        openEditor: tile => { tile.editor = p.id; p.openSign = [tile.x, tile.y, tile.z]; } }).placed;
    }
    if (id === ITEM_SKULL) {
      return placeSkull({ world: this.world, survival: p.survival, yaw: p.yaw }, { id, damage: p.survival.held?.damage ?? 0, target, stack: p.survival.held /* b73 mpblocks73: a player head's SkullOwner */ }, this.wither.hooks(p)).placed; // b63: soul sand and the difficulty are passed, so the T builds a wither (Overworld)
    }
    if (place && !noRightClick && this.fishing.use(p)) return true; // b64 mpstats2: ItemFishingRod.onItemRightClick when the click used no block
    if (place && !noRightClick && this.dispense.throwHeld(p)) return true; // b62: snowball, egg, pearl, splash potion, XP bottle
    if (place && useOnBlock(this, p, target, id)) return true; // b64 mpstats2: seeds, nether wart and spawn eggs on the clicked block (and their use stat)
    if (place && !noRightClick && this.maps.useEmpty(p)) return true; // b69 mpmaps: ItemEmptyMap.onItemRightClick (no block used)
    if (place && placeBlockItem(this, p, target, id)) { this.stats.used(p, id); return true; } // b73 mpblocks73: ItemBed, ItemReed (cake), ItemHoe
    const put = placeHeldBlock(state, { id, item: ITEMS[id], target }, {
      collides: w => [...this.players.values()].some(other => {
        if ((other.dimension | 0) !== (p.dimension | 0)) return false; // b84 mpplace84: World.checkNoEntityCollision sees only this world's entities
        // The normal placement path tests this callback after its speculative
        // write, so the same collision test must cover every connected player.
        return !other.sleeping && collides(w, other.position.x, other.position.y, other.position.z); // b83 attack83: a lying player is the 0.2 box below
      }),
      // b81 collide81: World.checkNoEntityCollision also sees the mobs, carts, boats, falling blocks and primed TNT.
      // b83 attack83: and a sleeper's 0.2 x 0.2 box (sleepInBedAt setSize(0.2F, 0.2F); minY is position.y, server-sleep.js), not the standing 0.6 x 1.8.
      entities: box => [...this.players.values()].some(o => (o.dimension | 0) === (p.dimension | 0) && o.sleeping && !o.dead && boxesIntersect(box, [o.position.x - SLEEP_HALF, o.position.y, o.position.z - SLEEP_HALF, o.position.x + SLEEP_HALF, o.position.y + SLEEP_BOX, o.position.z + SLEEP_HALF]))
        || (this._placementEntities ??= placementEntityBlocker(() => ({ mobs: this.mobs?.mobs, vehicles: [this.vehicles?.carts?.carts, this.vehicles?.boats?.carts],
        falling: this.mobs?.falling?.entities, primed: this.dispense?.primed })))(box),
    }), placed = put.placed;
    if (placed) this.golems.afterPlace(put); // b66 mpgolems: BlockPumpkin.onBlockAdded
    if (placed) this.stats.used(p, id); // b63 mpstats: ItemStack.tryPlaceItemIntoWorld, the use stat
    placedResultSound(this, p, put); // b74 mpsounds74: ItemBlock.onItemUse's playSoundEffect, to everyone near including the placer
    return placed;
  }
  // Marks the tile entity at a cell for a description packet on the next tick (World.markBlockForUpdate on a tile edit).
  tileChanged(x, y, z) { this.dirtyTiles.add(`${x},${y},${z}`); }
  // NetHandlerPlayServer.processUpdateSign (C12): only the sign's editable tile, edited by the player it names as editor, takes the lines;
  // each line over 15 characters or with a disallowed one becomes "!?". Anything else is dropped silently (the original logs a warning).
  updateSign(id, m) {
    const p = this.players.get(id);
    if (!p || ![m?.x, m?.y, m?.z].every(Number.isInteger) || !Array.isArray(m.text) || m.text.length !== SIGN_LINES || !m.text.every(t => typeof t === 'string')) return false;
    const tile = this.tileEntities.signs.tile(m.x, m.y, m.z);
    if (!tile || !tile.editable || tile.editor !== id || !isSign(this.world.get(m.x, m.y, m.z))) return false;
    if (!this.tileEntities.signs.update(m.x, m.y, m.z, m.text)) return false;
    this.tileChanged(m.x, m.y, m.z);
    return true;
  }
  // ContainerBeacon as a server window: the dedicated server keeps one open beacon per player (`p.beaconWindow`), whose single payment slot is the
  // tile's own (TileEntityBeacon is the IInventory, so the item stays in the tile when the window closes). The level is refreshed from the pyramid
  // here; the original recounts it every 80 ticks. Players are creative, so a payment taken from the client's slot is not subtracted from an inventory.
  openBeacon(p, x, y, z) {
    const tile = this.tileEntities.beacons.ensure(x, y, z), w = this.world;
    tile.levels = pyramidLevel((cx, cy, cz) => w.get(cx, cy, cz), (cx, cy, cz) => canSeeSky(w, cx, cy, cz), x, y, z);
    p.beaconWindow = [x, y, z]; p.openBeacon = [x, y, z];
    return true;
  }
  // ContainerBeacon.canInteractWith: the block must remain and the player be within 8 blocks of its centre.
  beaconWindowOf(id) {
    const p = this.players.get(id), win = p?.beaconWindow;
    if (!win) return null;
    const [x, y, z] = win;
    if (this.world.get(x, y, z) !== BEACON || (p.position.x - x - .5) ** 2 + (p.position.y - y - .5) ** 2 + (p.position.z - z - .5) ** 2 > 64) { p.beaconWindow = null; return null; }
    return this.tileEntities.beacons.ensure(x, y, z);
  }
  // The payment slot of the open window (a C0E click on slot 0): only an iron ingot, gold ingot, diamond or emerald fits, one at a time (zy.a).
  setBeaconPayment(id, m) {
    const tile = this.beaconWindowOf(id), item = m?.item;
    if (!tile) return false;
    if (item === null) { tile.payment = null; return true; }
    if (!item || !Number.isInteger(item.id) || !isPaymentItem(item.id)) return false;
    tile.payment = { id: item.id, count: 1, damage: Number.isInteger(item.damage) ? item.damage : 0 };
    return true;
  }
  // C0D close window.
  dropHeld(id, all) { return this.achievements.dropThrown(this.players.get(id), !!all); } // b60 achDrop: Q / Ctrl+Q with the thrower name
  // b60 (server-inventory.js): window 0 clicks, ack and close
  invClick(id, m) { return this.serverItems.inv.click(this.players.get(id), m); }
  invAck(id) { this.serverItems.inv.ack(this.players.get(id)); }
  invClose(id) { this.serverItems.inv.close(this.players.get(id)); }
  invCreative(id, m) { return this.serverItems.inv.creative(this.players.get(id), m); } // b61: C10 creative inventory slot / drop
  tradeSelect(id, m) { const p = this.players.get(id); return !!p && this.trade.select(p, m); } // b66 mptrade: MC|TrSel
  horseJump(id, power) { const p = this.players.get(id); return !!p && this.vehicles.horses.jump(p, power); } // b76 mphorse76: C0B action 6
  horseInventory(id) { const p = this.players.get(id); return !!p && this.vehicles.horses.inventory(p); } // b76: C0B action 7
  closeWindow(id) { const p = this.players.get(id); if (p) { p.beaconWindow = null; this.containers.close(p); } }
  clickWindow(id, m) { const p = this.players.get(id); return !!p && this.containers.click(p, m); } // C0E
  // b60 (server-stations.js): C11 EnchantItem and the MC|ItemName payload of the open station window.
  station(id, m) { const p = this.players.get(id); return !!p && (m.type === 'stationEnchant' ? this.containers.stations.enchant(p, m) : m.type === 'stationItemName' && this.containers.stations.rename(p, m)); }
  windowInventory(id, m) { const p = this.players.get(id); return !!p && this.containers.inventory(p, m); }
  confirmTransaction(id, m) { const p = this.players.get(id); if (p) this.containers.confirm(p, m); } // C0F
  // The MC|Beacon custom payload (NetHandlerPlayServer): only while the player has a beacon window open at that cell and a payment sits in slot 0
  // (one item is consumed); each pick is checked against the pyramid level (applyBeaconPick).
  chooseBeacon(id, m) {
    if (![m?.x, m?.y, m?.z, m?.primary, m?.secondary].every(Number.isInteger)) return false;
    const tile = this.beaconWindowOf(id), win = this.players.get(id)?.beaconWindow;
    if (!tile || win[0] !== m.x || win[1] !== m.y || win[2] !== m.z) return false;
    if (!applyBeaconPick(tile, m.primary, m.secondary)) return false;
    this.tileChanged(m.x, m.y, m.z);
    return true;
  }
  // MobSpawnerBaseLogic.setEntityName followed by markBlockForUpdate. 1.7.10's spawn egg has no spawner branch (spawn-egg-use.js), so no client
  // message reaches this; it is the server-side hook for a command or an operator tool.
  setSpawnerEntity(x, y, z, entityId) {
    const spawner = this.world.get(x, y, z) === MOB_SPAWNER ? this.tileEntities.spawners.get(x, y, z) : null;
    if (!spawner || typeof entityId !== 'string' || !entityId || entityId.length > 64) return false;
    spawner.entityId = entityId;
    this.tileChanged(x, y, z);
    return true;
  }
  // A tile entity goes with its block (BlockContainer.breakBlock / World.removeTileEntity).
  dropTiles(x, y, z, block) {
    const t = this.tileEntities;
    this.containers.reap(x, y, z, block);
    if (!isSign(block)) t.signs.remove(x, y, z);
    if (block !== SKULL) t.skulls.remove(x, y, z);
    if (block === BEACON) t.beacons.ensure(x, y, z); else t.beacons.remove(x, y, z); // BlockContainer.onBlockAdded makes the tile, a default one
    if (block === MOB_SPAWNER) { if (!t.spawners.get(x, y, z)) t.spawners.add({ x, y, z }); } else t.spawners.remove(x, y, z);
    if (block !== COMMAND_BLOCK) t.commandBlocks?.remove(x, y, z); // b80 mpcmd80: a new command block at the cell starts empty
  }
  // b95 mpobjects95 (bytecode-read mt.b: g() then mq.b()): the chunk-update flush. `beforeLit` is advanced so the lamp / rail diff after the flush belongs to the next one.
  litDiff(beforeLit) {
    for (const key of new Set([...beforeLit, ...this.redstone.lit])) if (beforeLit.has(key) !== this.redstone.lit.has(key)) {
      const [x, y, z] = key.split(',').map(Number);
      this.changes.set(key, [x, y, z, this.world.get(x, y, z), this.world.getMeta(x, y, z)]);
      this.settled.delete(key);
    }
    beforeLit.clear(); for (const k of this.redstone.lit) beforeLit.add(k);
  }
  settleChanges() {
    const fresh = [...this.changes].filter(([k]) => !this.settled.has(k)).map(([, v]) => v);
    this.light.updateMany(fresh); // b78 mpexplosion78: one flood per merged box (lighting.js)
    for (const [x, y, z] of fresh) { this.dropTiles(x, y, z, this.world.get(x, y, z)); this.settled.add(`${x},${y},${z}`); }
  }
  flushChanges(beforeLit) {
    this.litDiff(beforeLit);
    this.settleChanges();
    const final = [...this.changes.values()].map(([x, y, z]) => [x, y, z, this.world.get(x, y, z), this.world.getMeta(x, y, z)]);
    this.changes.clear(); this.settled.clear();
    // PlayerInstance.sendChunkUpdate: under 64 changed cells in a chunk go as cells, 64 resend the chunk (protocol.js splitChanges).
    const { changes, chunks } = splitChanges(final, (cx, cz) => this.world.chunks.get(`${cx},${cz}`), (cx, cz, mask) => describeTiles(this.tileEntities, cx, cz, mask));
    // sendChunkUpdate's other branches: each changed cell that is not inside a resent chunk sends its tile entity's description, and so does an
    // edited tile (dirtyTiles). They ride in `tiles`; expandChunks adds the descriptions of the resent chunks.
    const tiles = [], seen = new Set(), covered = (x, y, z) => chunks.some(c => c.x === x >> 4 && c.z === z >> 4 && (c.mask >> (y >> 4) & 1));
    for (const [x, y, z] of [...changes, ...[...this.dirtyTiles].map(k => k.split(',').map(Number))]) {
      const key = `${x},${y},${z}`;
      if (seen.has(key) || covered(x, y, z)) continue;
      seen.add(key);
      const t = describeCell(this.tileEntities, x, y, z);
      if (t) tiles.push(t);
    }
    this.dirtyTiles.clear();
    return { changes, ...(chunks.length ? { chunks } : {}), ...(tiles.length ? { tiles } : {}) };
  }
  tick() {
    setGameRuleSource((name) => ruleOn(this, name)); // b80 mpcmd80: entities.js / fire.js / ... read gameRule() (mobGriefing, doMobLoot, doFireTick); without a source they saw the defaults, so /gamerule did not reach them on the server
    const beforeLit = new Set(this.redstone.lit);
    hardcoreTick(this); // b69 serverprops: a hardcore world is Hard
    const clockBefore = this.time; // b89 tiles89
    this.ticks++; if (String(this.gameRules.doDaylightCycle ?? 'true').toLowerCase() === 'true') this.time++; // gamerule doDaylightCycle
    this.clockStep = this.time - clockBefore; // b89 tiles89: the darkness getter's pre-step clock
    this.containers.tick();
    eachValue89(this.players, (p) => { // b89 mpperf89: Map.forEach, no iterator result per player (MC_MPPERF89=off runs the for-of loop)
      const controls = this.ticks - p.lastInput > 10 ? IDLE_INPUT : p.input;
      this.sleep.tickPlayer(p); // b66 mpsleep: the sleep timer and the morning wake
      p.serverLook = { yaw: p.yaw, pitch: p.pitch }; // b88 blast88: processPlayer's rotationYaw / rotationPitch (a sleeper's is the bed entry's, restored above); blasts read this copy (fireballs.js serverLookOf)
      this.mobs.knock(p); // b60: a mob's knockback on this player (server-mobs.js)
      const copyFrom = { x: p.position.x, y: p.position.y, z: p.position.z }; serverCopyBefore(p, controls, p.world ?? this.world); // b82 mpplace82: EntityPlayerMP.onUpdateEntity's own move and its addMovementStat (server-copy-step.js)
      const moved = this.vehicles.riding(p) ? this.vehicles.sit(p) : movePlayer(p, p.dead ? IDLE_INPUT : controls); // b61: a rider is carried by the vehicle
      if (moveCheckOn()) checkReportedMove(this, p, copyFrom, p.world ?? this.world); // b105 horse105: processPlayer's moved too quickly / wrongly / newly colliding answers (default off, MC_MOVECHECK105=on)
      serverCopyAfter(p, copyFrom); // b82 mpplace82: processPlayer's jump rule and onGround for the copy
      const dead = this.dimensions.within(p, () => this.serverSurvival.tick(p, moved)); // b61: a Nether player's drops and void respawn use the Nether's world and items
      this.stats.tick(p, moved); // b63 mpstats: play time, movement and landing stats
      flightCheck(this, p); // b69 serverprops: allow-flight off kicks after 80 airborne ticks (nh.a(jd))
      // Survival players: health, food, fall and void damage, death (server-survival.js)
      if (p.position.y < -64 && !dead && p.survival.creative) { (this.events ??= []).push({ type: 'death', id: p.id }); /* Entity.G: outOfWorld damage; the broadcast is server-broadcast.js */ p.position.copy(p.spawnpoint ? { x: p.spawnpoint[0] + 0.5, y: p.spawnpoint[1], z: p.spawnpoint[2] + 0.5 } : p.world.spawn()); p.previous.copy(p.position); Object.assign(p.velocity, { x: 0, y: 0, z: 0 }); } // b61: p.world, the Nether's spawn for a Nether player
      p.survival.time = this.time;
      p.swingTick?.(); if (p.swing) p.swing--; // b102 console102: swingProgressInt advances first
      // EntityPlayerMP.onUpdate: ItemInWorldManager.updateBlockRemoving (the timer's tick and a delayed break), then the item in use, before the network tick.
      if (!p.survival.creative) this.dimensions.within(p, () => { const hit = p.dig.tick(cell => this.digRate(p, cell)); if (hit) this.breakDug(p, hit); }); // b62: a Nether player's delayed break runs in the Nether
      this.tickUse(p);
    });
    this.chunkViews.tick(); // b71 mpchunks: updatePlayerInstances and the S26 / S21 queue of each player, after they moved
    if (this.items.items.length) {
      this.items.tick(this.world);
      if (this.items.items.length > 300) this.items.items.splice(0, this.items.items.length - 300); // oldest first, a safety cap for one wire message
    }
    this.serverItems.tickOrbs();
    this.achievements.tick(); // b60: biomes and beacons
    for (const { id, place, dig, use, attack, animUse, claim, veh, pvp, air, look, ride } of this.actions.splice(0)) {
      const p = this.players.get(id);
      if (!p || p.dead) continue;
      if (ride) { if (p.mount) takeRide(p, ride); continue; } // b92 horse92: a C0C that waited behind the C02 that mounts
      if (veh) { this.dimensions.within(p, () => this.vehicles.act(p, veh)); continue; } // b61 (b63: a Nether rider uses the Nether's vehicles)
      if (animUse !== undefined) { this.dimensions.within(p, () => this.mobs.interact(p, animUse, claim)); continue; } // b63: the Nether's animals (sim.mobs is that dimension's) // b61: C02 interact
      if (p.animHandled && this.ticks <= p.animHandled + 1 && (place === true || use === true)) { p.animHandled = 0; continue; } // the click the animal took is not also an item use
      this.dimensions.within(p, () => { // b61 mpnether: a Nether player's action runs in the Nether (server-dimensions.js)
        if (p.dimension && (dig === 0 || place === false) && this.mobs.punchBall(p, look)) return; // b62: a punch deflects a fireball first (EntityPlayer.attackEntityFrom path: Nether mobs only)
        // b90 credit90 (bytecode-read ej, nh.a(jd) / nh.a(jo)): the C07 / C08 reads rotationYaw / rotationPitch as the C03s sent before it left them, not as a later message of this tick wrote them.
        // b91 credit91: the same for C02 (nh.a(jo): the Knockback / sprint push reads rotationYaw) and the bow's release (C07 status 5); the queue is one ConcurrentLinkedQueue read in order.
        // b63 mppvp: pvp = C02 attack on a player
        const yaw = p.yaw, pitch = p.pitch;
        if (look) { p.yaw = look.yaw; p.pitch = look.pitch; }
        try {
          if (pvp !== undefined) { p.swing = 6; this.pvpRules.attack(p, pvp); } else if (attack !== undefined) { p.swing = 6; this.mobs.attack(p, attack); } else if (dig !== undefined || (use === undefined && place !== undefined)) {
            if (dig !== undefined) this.handleDig(p, dig); else this.edit(p, place, air);
          } else if (use !== undefined) this.handleUse(p, use);
        } finally { p.yaw = yaw; p.pitch = pitch; }
      });
    }
    for (const p of this.players.values()) if (p.resendCells) {
      p.blocks = p.resendCells.map(([x, y, z]) => [x, y, z, p.world.get(x, y, z), p.world.getMeta(x, y, z)]); // b61: the player's own world
      p.resendCells = null; // b89 lead (found by mpperf89): this statement had been folded into the comment above since b61, so a refused edit was resent every tick and the list kept growing; native sends the S23 once
    }
    // b91 mpobjects91 (bytecode-read mt.b, MinecraftServer.updateTimeLightAndEntities): WorldServer.tick (weather, the all-asleep skip, the random block ticks and the lightning rolls) and its
    // weather-effect bolts run BEFORE World.updateEntities and the EntityTracker flush. b92 mpobjects92 (mt.b, in order): ahb.b (the weather timers), the all-asleep skip and wakeAllPlayers,
    // [the spawner: mobs.tick below], tickPending (the scheduled tickUpdates and the queued block events), tickBlocks (the random ticks); then updateEntities, whose tile entities (hoppers,
    // brewing stands, moving pistons) come last. b93: the SpawnerAnimals pass (mobs.spawnStep) now sits between the sleep skip and the scheduled pass.
    this.weather.updateWeather();
    this.sleep.worldTick(); // b92: right after the weather timers, before the scheduled ticks and the entities; the darkness read below is the post-skip clock, as mt.b's skylight step is
    this.mobs.spawnStep(); // b93 mpobjects93: SpawnerAnimals, mt.b's step after the sleep skip and before tickPending (mobs.tick skips its own pass this tick)
    tickScheduledSystems({ falling: this.falling, farming: this.farming, fluids: this.fluids, fire: this.fire, redstone: this.redstone, tickTree: this.tickTree, eventsLater: true },
      { time: this.time, daylight: 1 - this.darkness / 15, x: 64, z: 64 }, { farming: noop, fluids: noop, fire: noop });
    this.weather.tick(this.world, null, true);
    this.lightning.tick(); // b66 mplightning
    this.weather.drain();
    const flushed = this.flushChanges(beforeLit); // b95 mpobjects95: mt.b's mq.b() (PlayerManager.updatePlayerInstances: S23 / S22 / S35 of the dirty chunks) after tickBlocks, before the block events, the village tick and the entity pass
    const flushedLit = [...beforeLit]; // b97 mpobjects97: flushChanges advanced beforeLit to the lit set at mq.b's place; the tick message's redstone.lit is that, as the S23 / S22 cells it goes with (the client meshes them with it)
    this.mobs.villageStep(); // b96 mpobjects96: mt.b's wc.a() / wb.a() (VillageCollection and VillageSiege ticks) follow mq.b and precede the block events and the entity pass
    tickBlockEvents({ redstone: this.redstone }); // b94 mpobjects94: WorldServer.sendQueuedBlockEvents ends mt.b, after the random ticks and the weather bolts (it ran before them)
    this.dispense.tick(); // b61: dispensed TNT, balls, arrows, rockets, potions (before the mobs, as tickEntitySimulation)
    this.vehicles.riderInput(); // b62: a pig steers on this tick's keys
    this.mobs.tick();
    this.vehicles.tick(); // b61
    this.dispense.tickJoined(); // b81 blast81: TNT primed during the entity pass updates in it
    this.fishing.tick(); // b64 mpstats2: bobbers, inside their anglers' dimensions
    tickSpawners({ mobs: this.mobs, spawners: this.tileEntities.spawners, random: this.weather.random, players: fast99.mode === 'off' ? [...this.players.values()].filter(p => !p.dimension) : () => [...this.players.values()].filter(p => !p.dimension), light: overworldLight(this), time: this.time, vehicles: this.vehicles, viewDistance: this.rules.viewDistance }); // b70 serverprops2: tracker clamp // b65: + spawner minecarts, Riding vehicles, client effects; b63: MobSpawnerBaseLogic after the entities
    this.falling.tickEntities(); // b92: the scheduled part ran in tickScheduledSystems; b90 mpobjects90: WorldServer.tickUpdates spawns the falling block and World.updateEntities runs it BEFORE EntityTracker.updateTrackedEntities, so its S0E leaves in the tick it spawned (dispense.flush is the tracker pass)
    this.maps.tick(); // b69 mpmaps (b91: ItemMap.onUpdate is the player's entity update, so before the tracker pass): ItemMap.onUpdate and the S34 map updates (server-maps.js)
    tickTileSystems({ hoppers: this.containers.ticks.hoppers, redstone: this.redstone }); // b92: the end of World.updateEntities (tile entities), before the tracker pass
    this.dispense.flush();
    this.fishing.flush(); // b64 mpstats2: fishHooks / fishFx
    eachValue89(this.players, (p) => this.serverItems.settle(p)); // b89 mpperf89
    eachValue89(this.players, (p) => this.serverSurvival.settle(p)); // b61: a hit by a mob or an action kills in its own tick (server-survival.js)
    this.deliverSounds();
    this.spawnDarkness = this.darkness; // b90 tiles90: the field World.skylightSubtracted holds for the NEXT tick's SpawnerAnimals pass (read in mobs.tick, before the clock step; native: the spawner precedes calculateSkylightSubtracted)
    this.pistons.flush(); // b66 mppistons: S24 and the new moving blocks to the players in range
    // TileEntityBeacon.updateEntity: every 80 world ticks the pyramid check, then the effects for the players in range (pyramid-live.js, the
    // singleplayer tick). Each grant also goes to that player as an S1D entity-effect message (`effectsOut`, delivered by the connection).
    tickBeacons(this.tileEntities.beacons, { world: this.world, time: this.ticks /* b87 tiles87: getTotalWorldTime (aoq.h), not the world time */, apply: (pl, e) => {
      const p = pl.player;
      p.survival.effects.add(e);
      (p.effectsOut ??= []).push({ id: e.id, amplifier: e.amplifier, duration: e.duration, ambient: !!e.ambient });
    }, players: fast98.mode !== 'off' && !(this.tileEntities.beacons.tiles.size && this.ticks % 80 === 0) ? NO_BEACON_PLAYERS98 : [...this.players.values()].map(p => ({ x: p.position.x, y: p.position.y, z: p.position.z, width: PHYSICS.width, height: PHYSICS.height, player: p })) }); // b98 mpperf98: tickBeacons reads `players` only on an 80th tick with a beacon
    // b95 mpobjects95: what the entity pass, the block events and the tile entities changed waits for the NEXT tick's flush (mq.b); settle its light and tiles now, as the world does at once.
    this.litDiff(beforeLit);
    this.settleChanges();
    return { type: 'tick', tick: this.ticks, time: this.time, ...flushed, players: this.presence(), weather: this.weather.save(), redstone: { lit: flushedLit }, ...this.itemsField(), ...this.serverItems.tickFields(), ...this.containers.actionsField() };
  }
  // `items` rides in a tick while any exist, and once more (empty) after the last one is gone.
  itemsField() { const list = this.itemList(); { const items = this.items.items; for (let i = 0; i < items.length; i++) items[i].velocityChanged = false; } /* b103 mpperf103: indexed */ /* b83 tracker83: EntityTrackerEntry clears it after its S12 (my.a(List) tail), once a tick */ if (!list.length && !this.itemsSent) return {}; this.itemsSent = list.length; return { items: list }; }
  presence(dimension = 0) {
    const mode = fast97.mode;
    if (mode === 'off') return this.presenceRef(dimension);
    const out = []; // b97 mpperf97: one walk of the players for the spread, filter and map
    this.players.forEach((p) => { if ((p.dimension | 0) === dimension) out.push(this.presenceOf97(p)); });
    if (mode === 'verify' && JSON.stringify(out) !== JSON.stringify(this.presenceRef(dimension))) fail97('presence');
    return out;
  }
  presenceOf97(p) { return ({ id: p.id, name: p.name, x: p.position.x, y: p.position.y, z: p.position.z,
    yaw: p.yaw, pitch: p.pitch, flying: p.flying, grounded: p.grounded, sneak: p.input.sneak, sprinting: p.motion.sprinting, swing: p.swing, ...swingsField(p),
    held: p.survival.held, ySize: p.motion.ySize, skin: p.skin, ...capeFields(p), using: !!p.itemInUse, ...(p.mount ? { riding: p.mount.key } : {}), ...(p.dead ? { dead: true } : {}), ...this.sleep.field(p), ...(p.vitals?.hurt ? { hurt: true } : {}), ...(p.vitals?.die ? { died: true } : {}), ...velocityField(p, this.ticks), ...(p.survival.effects?.has?.(14) ? { invisible: true } : {}) }); }
  presenceRef(dimension = 0) { return [...this.players.values()].filter(p => (p.dimension | 0) === dimension).map(p => ({ id: p.id, name: p.name, x: p.position.x, y: p.position.y, z: p.position.z,
    yaw: p.yaw, pitch: p.pitch, flying: p.flying, grounded: p.grounded, sneak: p.input.sneak, sprinting: p.motion.sprinting, swing: p.swing, ...swingsField(p),
    held: p.survival.held, ySize: p.motion.ySize, skin: p.skin, ...capeFields(p), using: !!p.itemInUse, ...(p.mount ? { riding: p.mount.key } : {}), ...(p.dead ? { dead: true } : {}), ...this.sleep.field(p), ...(p.vitals?.hurt ? { hurt: true } : {}), ...(p.vitals?.die ? { died: true } : {}), ...velocityField(p, this.ticks), ...(p.survival.effects?.has?.(14) ? { invisible: true } : {}) })); } // b65 mpinvis: entity flag 0 bit 5 (Invisibility effect) // b61: `hurt` = S19 status 2 for the other players' copies
  abilitiesOf(p) { return abilitiesMessage(p); } // b100 abilities100: S39PacketPlayerAbilities (join, respawn)
  snapshot(playerId) { const other = this.dimensions.snapshotFor(playerId); if (other) return other; /* b61: a Nether player's world */ const w = this.world; return { gameMode: this.gameMode, ...(w.mapFeatures === false ? { mapFeatures: false } : {}), ...(this.hardcore ? { hardcore: true } : {}), /* b77: S01PacketJoinGame's hardcore bit (game-type byte & 8) */ ...(this.worldSpawn ? { worldSpawn: this.worldSpawn } : {}), items: this.itemList(), seed: w.seed, biome: w.biome, generationVersion: w.generationVersion,
    time: this.time, ticks: this.ticks, columns: this.chunkViews.columnsFor(playerId, w) /* b71 mpchunks: the first view-distance square */, chunkView: true, players: this.presence(), weather: this.weather.save(), redstone: { lit: [...this.redstone.lit] }, contTiles: this.containers.describeAll() }; }
  save() {
    for (const p of this.players.values()) this.savedPlayers.set(p.resumeKey, this.savePlayer(p));
    return { version: 1, seed: this.world.seed, biome: this.world.biome, generationVersion: this.world.generationVersion,
      edits: [...this.world.edits], time: this.time, ticks: this.ticks, gameRules: this.gameRules, difficulty: this.difficulty, hardcore: this.hardcore, generateStructures: this.rules.generateStructures, newPlayerMode: this.newPlayerMode, ...(this.worldSpawn ? { worldSpawn: this.worldSpawn } : {}), weather: this.weather.save(), worldRandom: this.weather.saveSimulation(),
      farms: this.farming.serialize(), fluidTicks: this.fluids.save(), fireTicks: this.fire.save(), falling: this.falling.serialize(), fallingTicks: this.falling.save(),
      redstone: this.redstone.save(), tiles: this.tiles.serialize(), ...this.serverItems.save(), mobs: this.mobs.save(), inhabited: this.mobs.inhabited.save() /* b109 inhabit109 */, villages: saveVillages(this.mobs), projectiles: this.dispense.save(), vehicles: this.vehicles.save(), ...this.dimensions.saveField(), ...this.maps.saveField() /* b69 mpmaps */,
      admin: this.admin.save(), /* b68 mpadmin */ scoreboard: this.scoreboard.save(), tileEntities: { signs: this.tileEntities.signs.toJSON(), skulls: this.tileEntities.skulls.toJSON(), beacons: this.tileEntities.beacons.toJSON(), spawners: this.tileEntities.spawners.toJSON(), commandBlocks: this.tileEntities.commandBlocks.toJSON(this.world), ...potsField(this.world) /* b103 tiles103 */ }, players: [...this.savedPlayers] };
  }
}
