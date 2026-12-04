// b107 path107: records a villager walking through a wooden door (every facing, hinge, side, wall axis, open or closed) from the unchanged 1.7.10 classes
// (tools/probes/Path107Probe.java on the VillagerProbe world double) in public/research/path107-door-reference.json; src/path107-b107.test.js replays it.
// Same JDK/JAR needs as tools/verify-villager.mjs.
import {execFile} from 'node:child_process';import {promisify} from 'node:util';import {mkdir,readFile,writeFile,access,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';import path from 'node:path';import os from 'node:os';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const exec=promisify(execFile),root=path.dirname(fileURLToPath(import.meta.url)),exists=p=>access(p).then(()=>true,()=>false);
const researchDirs=[process.env.MC_RESEARCH,path.join(root,'research'),path.join(root,'../../tools/research')].filter(Boolean);
let research;for(const dir of researchDirs)if(await exists(path.join(dir,'minecraft-1.7.10.jar'))){research=dir;break;}
if(!research)throw new Error('Place minecraft-1.7.10.jar in tools/research or set MC_RESEARCH.');
const jar=path.join(research,'minecraft-1.7.10.jar'),out=path.join(research,'path107-probe');
assert.equal(createHash('sha1').update(await readFile(jar)).digest('hex'),'e80d9b3bf5085002218d4be59e668bac718abbc6');
async function library(prefix){
 for(const p of (process.env.MC_PROBE_LIBS||'').split(path.delimiter).filter(Boolean))if(path.basename(p).startsWith(prefix))return p;
 for(const dir of [path.join(os.homedir(),'Library/Application Support/minecraft/libraries'),path.join(os.homedir(),'.minecraft/libraries'),path.join(os.homedir(),'.gradle/caches')]){
  if(!await exists(dir))continue;const {stdout}=await exec('find',[dir,'-name',prefix+'*.jar','-not','-name','*sources*'],{maxBuffer:1<<24});const hit=stdout.split('\n').filter(Boolean).sort()[0];if(hit)return hit;
 }
 throw new Error(`Missing ${prefix}*.jar; list library JARs in MC_PROBE_LIBS.`);
}
const libs=await Promise.all(['guava-','log4j-api-','commons-lang3-'].map(library));
const classes=path.join(out,'classes');await rm(classes,{recursive:true,force:true});await mkdir(classes,{recursive:true});
await exec('unzip',['-q','-o',jar,'*.class','-d',classes],{maxBuffer:1<<24});
const probe=path.join(out,'probe');await mkdir(probe,{recursive:true});
const cp=[probe,classes,...libs].join(path.delimiter);
await exec('javac',['-nowarn','-cp',cp,'-d',probe,...['MobMoveProbe','ModelProbe','VillagerProbe','Path107Probe'].map(n=>path.join(root,`probes/${n}.java`))]);
const {stdout}=await exec('java',['-cp',cp,'Path107Probe'],{maxBuffer:1<<28});
const cases=stdout.trim().split('\n').filter(l=>l.startsWith('{')).map(l=>JSON.parse(l));
assert.equal(cases.length,64+56);
const digest=async name=>createHash('sha256').update((await exec('unzip',['-p',jar,name+'.class'],{encoding:'buffer',maxBuffer:1<<24})).stdout).digest('hex');
const names={yv:'EntityVillager',uy:'EntityAIOpenDoor',uc:'EntityAIDoorInteract',tz:'EntityAIBreakDoor',akn:'BlockDoor',ayg:'PathFinder'};
const reference={target:'Minecraft Java 1.7.10',clientSha1:'e80d9b3bf5085002218d4be59e668bac718abbc6',classes:Object.fromEntries(await Promise.all(Object.entries(names).map(async([c,n])=>[c,{name:n,sha256:await digest(c)}]))),
 method:'VillagerProbe world double (flat stone below y 0, real yv with its task list, real BlockDoor and PathFinder). A stone wall (y 0..3, 17 cells) with a wooden door (cells y 0 and 1, lower metadata = facing | open<<2, upper = 8 | hinge) across the walker. axis 0: wall along z at x 66, door (66,y,64), walker along x; axis 1: wall along x at z 66, door (64,y,66), walker along z. dir 0 walks from 62.5 to 69.5, dir 1 back. Villager profession 1, Entity.rand seed 4, navigator target set once the villager is on the ground (lead ticks), speed 0.6, 120 ticks. ticks are [x,y,z] after each Entity.onUpdate, doorMeta the lower half metadata after each tick, aux the aux effect events.',
 cases};
await writeFile(path.join(root,'../public/research/path107-door-reference.json'),JSON.stringify(reference)+'\n');
console.log(cases.length+' door cases');
