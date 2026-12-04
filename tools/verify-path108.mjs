// b108 path108: records WHEN a pressure plate or tripwire powers relative to the entity that presses it (tools/probes/PlateTiming108Probe.java, the unchanged 1.7.10 block, entity and world
// classes inside RedstoneProbe's real World/Chunk harness) in public/research/path108-plate-reference.json; src/path108-b108.test.js replays it through the port.
// Same JDK/JAR needs as tools/verify-path107.mjs (guava, log4j-api, commons-lang3 JARs; MC_PROBE_LIBS or a launcher/gradle cache).
import {execFile} from 'node:child_process';import {promisify} from 'node:util';import {mkdir,readFile,writeFile,access,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';import path from 'node:path';import os from 'node:os';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const exec=promisify(execFile),root=path.dirname(fileURLToPath(import.meta.url)),exists=p=>access(p).then(()=>true,()=>false);
const researchDirs=[process.env.MC_RESEARCH,path.join(root,'research'),path.join(root,'../../tools/research')].filter(Boolean);
let research;for(const dir of researchDirs)if(await exists(path.join(dir,'minecraft-1.7.10.jar'))){research=dir;break;}
if(!research)throw new Error('Place minecraft-1.7.10.jar in tools/research or set MC_RESEARCH.');
const jar=path.join(research,'minecraft-1.7.10.jar'),out=path.join(research,'path108-probe');
assert.equal(createHash('sha1').update(await readFile(jar)).digest('hex'),'e80d9b3bf5085002218d4be59e668bac718abbc6');
async function library(prefix){
 for(const p of (process.env.MC_PROBE_LIBS||'').split(path.delimiter).filter(Boolean))if(path.basename(p).startsWith(prefix))return p;
 for(const dir of [path.join(os.homedir(),'Library/Application Support/minecraft/libraries'),path.join(os.homedir(),'.minecraft/libraries'),path.join(os.homedir(),'.gradle/caches')]){
  if(!await exists(dir))continue;const {stdout}=await exec('find',[dir,'-name',prefix+'*.jar','-not','-name','*sources*'],{maxBuffer:1<<24});const hit=stdout.split('\n').filter(Boolean).sort()[0];if(hit)return hit;
 }
 throw new Error(`Missing ${prefix}*.jar; list library JARs in MC_PROBE_LIBS.`);
}
const libs=await Promise.all(['guava-','log4j-api-','commons-lang3-','netty-all-','authlib-'].map(library));
const classes=path.join(out,'classes');await rm(classes,{recursive:true,force:true});await mkdir(classes,{recursive:true});
await exec('unzip',['-q','-o',jar,'*.class','-d',classes],{maxBuffer:1<<24});
const probe=path.join(out,'probe');await mkdir(probe,{recursive:true});
const cp=[probe,classes,...libs].join(path.delimiter);
await exec('javac',['-nowarn','-cp',cp,'-d',probe,...['RedstoneProbe','PlateTiming108Probe'].map(n=>path.join(root,`probes/${n}.java`))]);
const {stdout}=await exec('java',['-cp',cp,'PlateTiming108Probe'],{maxBuffer:1<<28});
const runs=JSON.parse(stdout);
assert.equal(runs.length,4*8+5);
// Compact: per scenario the entity positions per tick, the watched metadata per tick, and the log of every tick that changed a block (without the marker words).
const scenarios=runs.map(r=>({entity:r.entity,block:r.block,meta:r.ticks.map(t=>t.meta),pos:r.ticks.map(t=>t.pos),
 changed:Object.fromEntries(r.ticks.filter(t=>/ [msn],/.test(t.log)).map(t=>[t.t,t.log]))}));
const digest=async name=>createHash('sha256').update((await exec('unzip',['-p',jar,name+'.class'],{encoding:'buffer',maxBuffer:1<<24})).stdout).digest('hex');
const names={ajd:'BlockBasePressurePlate',amu:'BlockPressurePlate',aol:'BlockPressurePlateWeighted',aof:'BlockTripWire',aog:'BlockTripWireHook',sa:'Entity',yq:'EntityZombie',xk:'EntityItem',zc:'EntityArrow',xs:'EntityMinecart'};
const reference={target:'Minecraft Java 1.7.10',clientSha1:'e80d9b3bf5085002218d4be59e668bac718abbc6',classes:Object.fromEntries(await Promise.all(Object.entries(names).map(async([c,n])=>[c,{name:n,sha256:await digest(c)}]))),
 method:'RedstoneProbe World double (native setBlock, notifications, scheduled-tick copy), stone floor y 0 (top 1.0). One tick = World.time++, tickUpdates, then the entities in list order, each its own update (mob and player: Entity.moveEntity by (0.1, -0.0784, 0); item, arrow, minecart: their own onUpdate; a cart is pushed with motionX 0.2 each tick). Plate at (3,1,3) (twoMobs: also (3,1,5)); tripwire line along x at z 3: hooks (1,1,3) and (6,1,3), strings x 2..5. meta = watched cells (plates: metadata; tripwire: hook(1,1,3), string(3,1,3), hook(6,1,3)) at the end of each tick; pos = [posX,posY,posZ,dead] of each entity after its step; changed = the tick log (s setBlock, m metadata, n neighbour notify, p sound, t scheduled tick, u updateTick, E:name = the entity step) of each tick that changed a block.',
 scenarios};
await writeFile(path.join(root,'../public/research/path108-plate-reference.json'),JSON.stringify(reference)+'\n');
console.log(scenarios.length+' plate scenarios');
