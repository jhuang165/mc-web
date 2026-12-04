// b108 support108: records what happens to doors (64, 71), beds (26) that lose a half and to blocks that need support inside an Explosion, from the unchanged 1.7.10 classes in
// PistonProbe's World harness (tools/probes/Support108Probe.java), into public/research/support-reference-108.json; src/support108-b108.test.js replays it in the port. Run with MC_RESEARCH=<tools/research> and MC_PROBE_LIBS=<guava, log4j-api, commons-lang3, netty-all jars>.
import {execFile} from 'node:child_process';import {promisify} from 'node:util';import {mkdir,readFile,writeFile,access,rm} from 'node:fs/promises';
import os from 'node:os';import {fileURLToPath} from 'node:url';import path from 'node:path';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const exec=promisify(execFile),root=path.dirname(fileURLToPath(import.meta.url)),exists=p=>access(p).then(()=>true,()=>false);
const researchDirs=[process.env.MC_RESEARCH,path.join(root,'research'),path.join(root,'../../tools/research')].filter(Boolean);
let research;for(const dir of researchDirs)if(await exists(path.join(dir,'minecraft-1.7.10.jar'))){research=dir;break;}
if(!research)throw new Error('Place minecraft-1.7.10.jar in tools/research or set MC_RESEARCH.');
const jar=path.join(research,'minecraft-1.7.10.jar'),out=path.join(research,'support108-probe');
assert.equal(createHash('sha1').update(await readFile(jar)).digest('hex'),'e80d9b3bf5085002218d4be59e668bac718abbc6');
async function library(prefix){
 for(const p of (process.env.MC_PROBE_LIBS||'').split(path.delimiter).filter(Boolean))if(path.basename(p).startsWith(prefix))return p;
 for(const dir of [path.join(os.homedir(),'Library/Application Support/minecraft/libraries'),path.join(os.homedir(),'.minecraft/libraries'),path.join(os.homedir(),'.gradle/caches')]){
  if(!await exists(dir))continue;const {stdout}=await exec('find',[dir,'-name',prefix+'*.jar','-not','-name','*sources*'],{maxBuffer:1<<24});const hit=stdout.split('\n').filter(Boolean).sort()[0];if(hit)return hit;
 }
 throw new Error(`Missing ${prefix}*.jar; list library JARs in MC_PROBE_LIBS.`);
}
const libs=await Promise.all(['guava-','log4j-api-','commons-lang3-','netty-all-'].map(library));
const classes=path.join(out,'classes');await rm(classes,{recursive:true,force:true});await mkdir(classes,{recursive:true});
await exec('unzip',['-q','-o',jar,'*.class','-d',classes],{maxBuffer:1<<24});
const probe=path.join(out,'probe');await rm(probe,{recursive:true,force:true});await mkdir(probe,{recursive:true});
const cp=[probe,classes,...libs].join(path.delimiter);
await exec('javac',['-nowarn','-cp',cp,'-d',probe,path.join(root,'probes/PistonProbe.java'),path.join(root,'probes/Support108Probe.java')],{maxBuffer:1<<24});
const {stdout}=await exec('java',['-cp',cp,'Support108Probe'],{maxBuffer:1<<28});
// A record keeps the cells around the pair/plant (not the floor), the dropped stacks "item:count:damage" (positions are not compared), and the World.rand state after the run (rng).
const records=stdout.trim().split('\n').filter(l=>l.startsWith('{')).map(l=>{
 const r=JSON.parse(l);
 return{name:r.name,kind:r.kind,cells:r.cells.filter(c=>!/^\d+,64,/.test(c)),drops:r.drops.map(a=>`${a[4]}:${a[5]}:${a[6]}`).sort(),rng:r.rng};
});
const digest=async name=>createHash('sha256').update((await exec('unzip',['-p',jar,name+'.class'],{encoding:'buffer',maxBuffer:1<<24})).stdout).digest('hex');
const names={akn:'BlockDoor',ajh:'BlockBed',ajr:'BlockBush',agw:'Explosion',akr:'BlockDynamicLiquid',app:'BlockPistonBase',apq:'BlockPistonExtension'};
const reference={target:'Minecraft Java 1.7.10',clientSha1:'e80d9b3bf5085002218d4be59e668bac718abbc6',classes:Object.fromEntries(await Promise.all(Object.entries(names).map(async([c,n])=>[c,{name:n,sha256:await digest(c)}]))),
 method:'Unchanged BlockDoor, BlockBed and the supported blocks in PistonProbe World/Chunk harness: setBlock to air, Explosion.doExplosionB over a chosen affected list (world Random seeds 1-8, size 4), a piston pushing into a half / a sticky piston retracting, BlockDynamicLiquid flowing into a half. Door at (10, 65..66, 8) on stone (10, 64, 8); bed foot (10, 65, 8) head (10, 65, 9); supported block at (10, 65, 8) with its support below (button: west); original ids. rng is World.rand.nextInt() after the run.',
 records};
await writeFile(path.join(root,'../public/research/support-reference-108.json'),JSON.stringify(reference)+'\n');
console.log(records.length,'records');
