// b109 path109: records (A) EntityAIBreakDoor with the real setBlockToAir / drop path and (B) a zombie walking past fences, gates, cobblestone walls, over soul sand and at a ladder,
// from the unchanged 1.7.10 classes (tools/probes/Path109Probe.java) into public/research/path109-door-reference.json and path109-walk-reference.json.
import {execFile} from 'node:child_process';import {promisify} from 'node:util';import {mkdir,readFile,writeFile,access,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';import path from 'node:path';import os from 'node:os';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const exec=promisify(execFile),root=path.dirname(fileURLToPath(import.meta.url)),exists=p=>access(p).then(()=>true,()=>false);
const researchDirs=[process.env.MC_RESEARCH,path.join(root,'research'),path.join(root,'../../tools/research')].filter(Boolean);
let research;for(const dir of researchDirs)if(await exists(path.join(dir,'minecraft-1.7.10.jar'))){research=dir;break;}
if(!research)throw new Error('Place minecraft-1.7.10.jar in tools/research or set MC_RESEARCH.');
const jar=path.join(research,'minecraft-1.7.10.jar'),out=path.join(research,'path109-probe');
assert.equal(createHash('sha1').update(await readFile(jar)).digest('hex'),'e80d9b3bf5085002218d4be59e668bac718abbc6');
async function library(prefix){
 for(const p of (process.env.MC_PROBE_LIBS||'').split(path.delimiter).filter(Boolean))if(path.basename(p).startsWith(prefix))return p;
 for(const dir of [path.join(os.homedir(),'Library/Application Support/minecraft/libraries'),path.join(os.homedir(),'.minecraft/libraries'),path.join(os.homedir(),'.gradle/caches'),path.join(research,'libs-1.7.10')]){
  if(!await exists(dir))continue;const {stdout}=await exec('find',[dir,'-name',prefix+'*.jar','-not','-name','*sources*'],{maxBuffer:1<<24});const hit=stdout.split('\n').filter(Boolean).sort()[0];if(hit)return hit;
 }
 throw new Error(`Missing ${prefix}*.jar; list library JARs in MC_PROBE_LIBS.`);
}
const libs=await Promise.all(['guava-','log4j-api-','commons-lang3-','authlib-'].map(library).map(p=>p.catch(()=>null))).then(a=>a.filter(Boolean));
const classes=path.join(out,'classes');await rm(classes,{recursive:true,force:true});await mkdir(classes,{recursive:true});
await exec('unzip',['-q','-o',jar,'*.class','-d',classes],{maxBuffer:1<<24});
const probe=path.join(out,'probe');await rm(probe,{recursive:true,force:true});await mkdir(probe,{recursive:true});
const cp=[probe,classes,...libs].join(path.delimiter);
await exec('javac',['-nowarn','-cp',cp,'-d',probe,...['MobMoveProbe','VillagerProbe','ModelProbe','VillageLiveProbe','Path109Probe'].map(n=>path.join(root,`probes/${n}.java`))],{maxBuffer:1<<24});
const {stdout}=await exec('java',['-cp',cp,'Path109Probe'],{maxBuffer:1<<29});
const all=stdout.trim().split('\n').filter(l=>l.startsWith('{')).map(l=>JSON.parse(l)),doors=all.filter(r=>r.case==='door109'),walks=all.filter(r=>r.case==='walk109');
assert.equal(doors.length,6);assert.equal(walks.length,36);
const digest=async name=>createHash('sha256').update((await exec('unzip',['-p',jar,name+'.class'],{encoding:'buffer',maxBuffer:1<<24})).stdout).digest('hex');
const names={tz:'EntityAIBreakDoor',uc:'EntityAIDoorInteract',vv:'PathNavigate',ayg:'PathFinder',yq:'EntityZombie',akn:'BlockDoor',ald:'BlockFence'};
const classesRec=Object.fromEntries(await Promise.all(Object.entries(names).map(async([c,n])=>[c,{name:n,sha256:await digest(c).catch(()=>null)}])));
const base={target:'Minecraft Java 1.7.10',clientSha1:'e80d9b3bf5085002218d4be59e668bac718abbc6',classes:classesRec};
await writeFile(path.join(root,'../public/research/path109-door-reference.json'),JSON.stringify({...base,
 method:'Unchanged yq with CanBreakDoors (ZombieDoorWalkProbe scenario) in a world double whose setBlock (d(IIILaji;II)Z) writes the cell and runs notifyBlockChange, so BlockDoor.onNeighborBlockChange removes the lower half and drops the door item (Block.dropBlockAsItem, world random seed 2, doTileDrops on). Difficulty 2 and 3, 3 start cells, Entity.Random seed 0, 380 ticks. A tick is [x,y,z,collidedHorizontally,doorLowerId,doorLowerMeta,doorUpperId,tzCounter,uc.g,uc.h (float offsets taken at start),uc.f stopped,crack events (entityId|x,y,z|stage),aux events (event|x,y,z|data),item entities spawned this tick as [itemId,count,x,y,z,vx,vy,vz,delayBeforeCanPickup]].',
 records:doors})+'\n');
await writeFile(path.join(root,'../public/research/path109-walk-reference.json'),JSON.stringify({...base,
 method:'Unchanged yq (Normal, night, no village) with an untouched villager as attack target (setAttackTarget) in the VillageLiveProbe double: AttackOnCollide paths towards it. Obstacles are original ids: fence 85, nether fence 113, fence gate 107, cobblestone wall 139, soul sand 88, ladder 65 at y 0 on the stone floor (y<0). A tick is [x,y,z,onGround,collidedHorizontally,vx,vy,vz,pathLength,pathIndex,alive]; paths lists [tick, points] whenever the navigator path changed; contact is the first tick within 2 blocks of the target (compare only before it); cells are the non-floor cells [key,id,meta] at the end.',
 records:walks})+'\n');
console.log(doors.length+' door records, '+walks.length+' walk records');
