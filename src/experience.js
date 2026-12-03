import { isFrozen } from "./saved-order.js"; // b62: an unloaded chunk's entities are in no chunk list (getEntitiesWithinAABB misses them)
import { ringEntityActive } from './streaming-ticks.js';
import { inLava, waterAcceleration } from './fluids.js';
import { moveEntity, entityPushOut } from './entities.js';
import { LAVA, slipperiness } from './world.js';
import { explosionImpact } from './explosion.js';
import { orderTargets } from "./candidate-order.js"; // b73
import {mhSin} from "./lighting.js";
import {freshEntityRandom} from "./java-random.js";
import { FISHING_SMELT_EXPERIENCE } from "./fishing-content.js";
import { NETHER_SMELT_EXPERIENCE } from "./nether-blocks.js";
import { keptBaseRestore } from "./entity-base-nbt.js"; import { ensureUuid } from "./entity-uuid.js"; // b88 entnbt88
export const levelCost = level => xpBarCap(level); // b100 entnbt100: yz.bP is int arithmetic that wraps (a huge level gives a nonpositive cap)
export class Experience {
 constructor(data={}){data=data&&typeof data==='object'?data:{};const i32=v=>Math.max(-2147483648,Math.min(2147483647,Math.trunc(v)));this.total=Number.isFinite(data.total)?i32(data.total):0;this.score=Number.isFinite(data.score)?Math.max(-2147483648,Math.min(2147483647,Math.floor(data.score))):Math.max(0,this.total);this.update();
  // b98 entnbt98 (executed, entnbt97-reference.json xp rows): EntityPlayer.readEntityFromNBT keeps XpLevel and XpTotal as raw ints and XpP as a raw float (negative, above 1, NaN, infinite), and writeEntityToNBT writes them back; only a record that carries level and progress keeps them apart from the total
  const bar=Experience.readProgress(data.progress);if(Number.isInteger(data.level)&&data.level>=-2147483648&&data.level<=2147483647&&bar!==undefined){this.level=data.level;this.progress=bar;this.points=Math.floor(this.progress*levelCost(this.level));this.levelState=true;}}
 // JSON has no NaN or infinity: serialize() writes them as strings.
 static readProgress(v){if(typeof v==='number')return Math.fround(v);if(v==='NaN'||v===null)return NaN;if(v==='Infinity')return Infinity;if(v==='-Infinity')return -Infinity;return undefined;}
 update(){let points=Math.max(0,this.total);this.level=0;while(points>=levelCost(this.level)){points-=levelCost(this.level++);}this.points=points;this.progress=points/levelCost(this.level);}
 // b100 entnbt100 (bytecode-read yz.v, yz.s): addExperience first adds n to the Score (a wrapping int add, DataWatcher 18), then clamps n to MAX_INT - experienceTotal, adds it to the total (int), and the bar by (float)n / (float)cap; each full bar is a(1): XpLevel + 1 (int, below 0 resets level, bar and total to 0).
 add(n){n=Number.isFinite(n)?Math.max(0,Math.min(2147483647,Math.floor(n))):0;this.score=(this.score+n)|0;const room=(2147483647-this.total)|0,m=n>room?room:n;this.total=(this.total+m)|0;if(!this.levelState){this.update();return;}const f=Math.fround;this.progress=f(this.progress+f(f(m)/f(levelCost(this.level))));if(this.progress===Infinity){const e=infiniteBarEnd(this.level);this.level=e.level;this.progress=e.progress;if(e.reset)this.total=0;}for(let guard=0;this.progress>=1&&Number.isFinite(this.progress)&&guard<1000000;guard++){this.progress=f(f(this.progress-1)*f(levelCost(this.level)));this.level=(this.level+1)|0;if(this.level<0){this.level=0;this.progress=0;this.total=0;break;}this.progress=f(this.progress/f(levelCost(this.level)));}this.points=Math.floor(this.progress*levelCost(this.level));}
 // EntityPlayer.addExperienceLevel: paying an anvil cost changes the level, retaining
 // experienceTotal and the fractional bar. Those fields no longer derive from total.
 addLevels(n){if(!Number.isInteger(n))return;this.level=(this.level+n)|0;if(this.level<0){this.level=0;this.progress=0;this.total=0;}this.levelState=true;this.points=Math.floor(this.progress*levelCost(this.level));}
 // EntityPlayer.addExperienceLevel [yz.a(I)] for each level gained: a multiple of 5 plays
 // random.levelup at (level > 30 ? 1 : level / 30F) * 0.75F, pitch 1, unless the last one
 // (field_82249_h, not saved) is within 100 ticks of ticksExisted. Returns the volume or 0.
 levelUp(oldLevel,ticks){const f=Math.fround;for(let l=oldLevel+1;l<=this.level;l++)if(l%5===0&&f(this.lastLevelUp||0)<f(ticks)-100){this.lastLevelUp=ticks;return f(f(l>30?1:f(l/30))*f(0.75));}return 0;}
 // b100 entnbt100 (bytecode-read yz.e): getExperiencePoints is int level * 7 (wraps), 100 when that is above 100; a negative level (or a wrapped product) gives a negative count, which drops nothing (onDeathUpdate loops while > 0).
 deathPoints(){const p=Math.imul(this.level|0,7);return p>100?100:p;} // b105 console105 (bytecode-read yz.e): the orb count from the level at the time, nothing is cleared (the dead EntityPlayerMP keeps its experience until the respawn)
  death(){const dropped=this.deathPoints();this.total=0;this.levelState=false;this.update();return dropped;}
 serialize(){return{total:this.total,score:this.score,...(this.levelState?{level:this.level,progress:Number.isFinite(this.progress)?this.progress:String(this.progress)}:{})};}
}
export const splitExperience=n=>{const out=[];for(const size of [2477,1237,617,307,149,73,37,17,7,3,1])while(n>=size){out.push(size);n-=size;}return out;};
export function oreExperience(block,random=Math.random){return block===15?Math.floor(random()*3):block===17?3+Math.floor(random()*5):0;}
export const SMELT_EXPERIENCE={367:1,360:.7,"351:4":.2,324:.35,302:.7,304:1,303:1,301:.1,9:.1,3:.1,308:.15,203:.35,205:.35,319:.35,306:.3,40:.35};
// FurnaceRecipes.func_151398_b keys the experience by the output stack; cactus green (dye
// damage 2) gives 0.2, so damaged outputs are looked up as "id:damage" first.
SMELT_EXPERIENCE["351:2"]=.2;
Object.assign(SMELT_EXPERIENCE,NETHER_SMELT_EXPERIENCE);
Object.assign(SMELT_EXPERIENCE,FISHING_SMELT_EXPERIENCE); // cooked cod and salmon: 0.35 each
export const smeltExperience=s=>s?SMELT_EXPERIENCE[`${s.id}:${s.damage||0}`]??SMELT_EXPERIENCE[s.id]??0:0;
// EntityXPOrb.getTextureByXP (sq.f): the 16x16 frame of experience_orb.png.
export const orbIcon=v=>v>=2477?10:v>=1237?9:v>=617?8:v>=307?7:v>=149?6:v>=73?5:v>=37?4:v>=17?3:v>=7?2:v>=3?1:0;
// RenderXPOrb.func_76986_a (bnp.a): the tint cycles with (xpColor + partial) / 2
// through MathHelper.sin; each channel is truncated to 0..255.
export function orbColor(color,partial){const f=Math.fround,t=f(f(color+f(partial))/2);return [Math.trunc(f(f(f(mhSin(t)+1)*0.5)*255)),255,Math.trunc(f(f(f(mhSin(f(t+f(4.1887903)))+1)*f(0.1))*255))];}
// EntityXPOrb [sq] from the 1.7.10 JAR, replayed in src/xp-orbs.test.js against the unchanged
// onUpdate (tools/probes/XpOrbProbe.java). A 0.5 x 0.5 box; `y` is its bottom and posY (`posY`,
// kept for exact arithmetic) is 0.25 above it. Not saved: px/py/pz (lastTickPos, equal to
// prevPos for an orb), `color` (xpColor, ticks since spawn or load), the player search state
// (`retarget`, xpTargetColor, and `target`) and `bb` (rebuilt from the position on load).
const f=Math.fround,SIZE=0.5,HALF=0.25,LIFETIME=6000,EYE=f(1.62);
const strip=({px,py,pz,posY,bb,color,retarget,target,who,dead,inWeb,fallDistance,collidedH,...o})=>o;
const boxAt=(x,posY,z)=>[x-HALF,posY-HALF,z-HALF,x+HALF,posY-HALF+SIZE,z+HALF];
let nextId=0;
// The EntityXPOrb(world, x, y, z, value) constructor at posY `y`: rotationYaw, then motion from
// Math.random(), each (float)(r * 0.2 [- 0.1]) * 2F.
export function newOrb(value,x,y,z,random=Math.random,ids=null){
 random();
 const vx=f(f(random()*0.2-0.1)*2),vy=f(f(random()*0.2)*2),vz=f(f(random()*0.2-0.1)*2);
 return seed({x,y:y-HALF,z,value,age:0,health:5,fire:0,vx,vy,vz,onGround:false},y,ids);
}
const seed=(o,posY=o.y+HALF,ids=null)=>({...o,posY,bb:boxAt(o.x,posY,o.z),px:o.x,py:o.y,pz:o.z,color:0,retarget:0,target:false,id:ids?ids.take():nextId++,fallDistance:0});
export class ExperienceOrbs {
 // `random` is the orbs' Entity.rand (lava and pickup sounds, push-out speed); `wet(orb)` is
 // Entity.isWet (rain; EntityXPOrb.handleWaterMovement never sets inWater).
 constructor(saved=[],random=Math.random,ids=null){
  this.random=random;this.ids=ids;
  // Entity.rand: each native orb owns one (pickup sound, lava fizz, push-out); the default Math.random host gives each orb its own, an injected `random` stays shared. The constructor's motion draws (newOrb) are Math.random.
  this.entityRandom=random===Math.random?freshEntityRandom:null;this.rands=new WeakMap();this.sounds=[];this.cooldown=0; // ids: entity-ids.js, the shared Entity.nextEntityID when the caller has one
  this.orbs=Array.isArray(saved)?saved.slice(0,512).filter(o=>o&&[o.x,o.y,o.z,o.value].every(Number.isFinite)).map(o=>{
   // Saves before 0.21.4 stored the remaining lifetime (`life`) instead of xpOrbAge.
   const age=Number.isFinite(o.age)?o.age:Number.isFinite(o.life)?LIFETIME-o.life:0,n=k=>Number.isFinite(o[k])?o[k]:0;
   return seed({x:o.x,y:o.y,z:o.z,value:o.value,age:Math.trunc(age),health:Number.isFinite(o.health)?o.health&255:5,fire:Math.trunc(n('fire')),vx:n('vx'),vy:n('vy'),vz:n('vz'),onGround:!!o.onGround,...(o.invulnerable===true?{invulnerable:true}:{}),/* b86 summon86: Entity.writeToNBT's Invulnerable (sa.e, every entity) */...keptBaseRestore(o)/* b88 entnbt88: Air, UUID, Dimension, the raw PortalCooldown (was clamped to 1..300) */},undefined,ids);
  }).filter(o=>o.age<LIFETIME):[]; // b76: native keeps Value 0 or above 2477, a negative Age and Health 0 (an orb dies when hit, EntityXPOrb.attackEntityFrom)
 }
 rng(o){if(!this.entityRandom)return this.random;let r=this.rands.get(o);if(!r)this.rands.set(o,r=this.entityRandom());return r;}
 // `p` is the spawn point (posY): EntityXPOrb.getXPSplit pieces, one orb each.
 // whole (b96 mobrec96, executed cow/pig/chicken breeding): EntityAIMate.spawnBaby makes ONE EntityXPOrb of the rolled value, no getXPSplit pieces (only a mob's death splits).
 spawn(value,p,whole=false){for(const n of (whole?[Math.max(0,Math.floor(value))]:splitExperience(Math.max(0,Math.floor(value)))).slice(0,128)){const o=newOrb(n,p.x,p.y,p.z,Math.random,this.ids);this.orbs.push(o);this.joined?.(o);}} // joined: entity-simulation.js (entityWalkers), the orb's place in World.loadedEntityList
 // EntityXPOrb.attackEntityFrom [sq.a(ro,F)]: health -= amount, truncated; dead at 0. It does
 // not check isDead, so later hits in the same tick keep counting down.
 hurt(o,source,amount){if(o.invulnerable)return;/* b85 fire85: sq.a tests isEntityInvulnerable first */o.velocityChanged=true;/* Entity.setBeenAttacked (S12 by the tracker) */o.health=Math.trunc(o.health-amount);if(o.health<=0)o.dead=true;}
 // Explosion.doExplosionA visits existing orbs before any blocks are removed or ore XP spawns.
 // EntityXPOrb inherits Entity.getEyeHeight = 0: use posY (the box centre) for the push.
 explode(world,x,y,z,size,exploder=null){
  for(const o of this.orbs)if(o!==exploder)this.explodeOne(world,o,x,y,z,size);
  this.orbs=this.orbs.filter(o=>!o.dead);
 }
 // b83 blastorder83: one orb's turn in doExplosionA's single list (the caller filters the dead orbs after the pass).
 explodeOne(world,o,x,y,z,size){
  if(!ringEntityActive(world,o)||o.dead||isFrozen(o))return;
  const hit=explosionImpact(world,x,y,z,size,o.x,o.posY,o.z,o.posY,o.bb);
  if(!hit)return;
  this.hurt(o,'explosion',hit.damage);
  // Explosion applies motion even when attackEntityFrom returns false or kills the entity.
  o.vx+=hit.push[0];o.vy+=hit.push[1];o.vz+=hit.push[2];
 }
 // EntityPlayer.onLivingUpdate (alive players, any game mode) collides the player's box grown by
 // (1, 0.5, 1) with each orb; EntityXPOrb.onCollideWithPlayer [sq.b_] needs xpCooldown 0 and
 // sets it to 2, plays random.orb (0.1, 0.5 * ((r - r) * 0.7 + 1.8)) at the player and adds
 // the value. EntityPlayer.onUpdate counts the cooldown down first, so the player takes at most
 // one orb every other tick. Returns the value picked up.
 // EntityPlayer.onUpdate: xpCooldown counts down once per tick, before the pickup pass.
 coolDown(){if(this.cooldown>0)this.cooldown--;}
 // b74 order74: the orbs in the pickup box, for the one pass of pickup-order.js (the list gives every orb; the cooldown is tested in takeOne, as onCollideWithPlayer does).
 pickupCandidates(feet,width=0.6,height=1.8){
  const r=f(width)/2,a=[feet.x-r-1,feet.y-0.5,feet.z-r-1,feet.x+r+1,feet.y+f(height)+0.5,feet.z+r+1];
  const near=[];
  for(const o of this.orbs){
   if(o.dead||isFrozen(o))continue;
   const b=o.bb;
   if(b[3]>a[0]&&b[0]<a[3]&&b[4]>a[1]&&b[1]<a[4]&&b[5]>a[2]&&b[2]<a[5])near.push({key:o,ref:o,box:b,posY:o.posY});
  }
  return near;
 }
 // EntityXPOrb.onCollideWithPlayer for one listed orb: nothing while xpCooldown is above 0 (or the orb is gone). Returns the value taken, or null when refused.
 takeOne(o,feet){
  if(o.dead||this.cooldown)return null;
  this.cooldown=2;
  const rr=this.rng(o),r1=rr(),r2=rr();
  this.sounds.push({name:'random.orb',volume:f(0.1),pitch:f(f(0.5)*f(f(f(f(r1)-f(r2))*f(0.7))+f(1.8))),x:feet.x,y:feet.y,z:feet.z});
  o.dead=true;this.orbs=this.orbs.filter(x=>x!==o);
  return o.value;
 }
 collect(feet,width=0.6,height=1.8){
  this.coolDown();
  if(this.cooldown)return 0;
  for(const {ref:o} of orderTargets(this.pickupCandidates(feet,width,height))){ // b73: the world's list order decides which orb is taken first (the cooldown then holds the rest back)
   const v=this.takeOne(o,feet);
   if(v!==null)return v;
  }
  return 0;
 }
 // EntityXPOrb.onUpdate [sq.h] for every orb; `player` is the server player's feet (EntityPlayerMP,
 // getEyeHeight 1.62F) or null. A client world's orbs (object-tracker.js) pass the client player's eye height, 0.12F.
 tick(world,player,eye=EYE){
  for(const o of this.orbs)this.tickOne(world,o,player,eye);
  this.reap();
 }
 reap(){this.orbs=this.orbs.filter(o=>!o.dead);}
 // One orb's update, where a walk that holds every kind in one list (entity-simulation.js (entityWalkers)) reaches it.
 // `players` (optional, positions) is the whole player list of a server world: the orb then keeps its `who` (EntityXPOrb.closestPlayer) until it is gone or farther than
 // 8 blocks, as the original does; without it `player` is the one player (single player), where keeping and re-picking are the same.
 tickOne(world,o,player,eye=EYE,players=null){
  if(o.dead||!ringEntityActive(world,o))return;
  o.px=o.x;o.py=o.y;o.pz=o.z;
  // Entity.onEntityUpdate: EntityXPOrb.handleWaterMovement pushes with the unshrunk box only;
  // then the fire countdown (onFire 1 when the counter is a multiple of 20) and lava (lava 4,
  // setFire(15)), and the void below -64.
  if(world.getMeta){const {push}=waterAcceleration(world,o.bb);o.vx+=push[0];o.vy+=push[1];o.vz+=push[2];}
  if(o.fire>0){if(o.fire%20===0)this.hurt(o,'onFire',1);o.fire--;}
  if(world.getMeta&&inLava(world,o.bb)){this.hurt(o,'lava',4);o.fire=Math.max(o.fire,300);}
  if(o.posY<-64)o.dead=true;
  o.vy-=0.029999999329447746;
  // The orb's cell is lava: thrown up and sideways with a fizz (0.4, 2 + r * 0.4).
  if(world.get(Math.floor(o.x),Math.floor(o.posY),Math.floor(o.z))===LAVA){
   const r=this.rng(o);
   o.vy=0.20000000298023224;o.vx=f(f(f(r())-f(r()))*f(0.2));o.vz=f(f(f(r())-f(r()))*f(0.2));
   this.sounds.push({name:'random.fizz',volume:f(0.4),pitch:f(2+f(f(r())*f(0.4))),x:o.x,y:o.posY-HALF,z:o.z}); // b84 rain84: at the feet (posY - yOffset)
  }
  // func_145771_j at the box centre; unlike EntityItem the result does not set noClip.
  const push=entityPushOut(world,o.x,(o.bb[1]+o.bb[4])/2,o.z,o.bb,this.rng(o));
  if(push)o[['vx','vy','vz'][push[0]]]=push[1];
  // Every 20 - entityId % 100 ticks of xpColor (every tick once that is below 1) an orb with no
  // target, or one farther than 8 blocks, looks for the closest player within 8 (distance
  // squared < 64, from posY to the player's feet).
  if(players){
   if(o.who&&!players.includes(o.who))o.who=null; // the player left this world (the original's list drops a removed player, a stale reference would only linger)
   if(o.retarget<o.color-20+o.id%100){
    const dist=(p)=>(o.x-p.x)**2+(o.posY-p.y)**2+(o.z-p.z)**2;
    if(!o.who||dist(o.who)>64){ // World.getClosestPlayerToEntity(this, 8.0): strictly inside the range, the first of equals wins
     let best=64;o.who=null;
     for(const p of players){const d=dist(p);if(d<best){best=d;o.who=p;}}
    }
    o.retarget=o.color;
   }
   player=o.who;o.target=!!o.who;
  }else if(o.retarget<o.color-20+o.id%100){
   const d2=player?(o.x-player.x)**2+(o.posY-player.y)**2+(o.z-player.z)**2:Infinity;
   if(!o.target||d2>64)o.target=d2<64;
   o.retarget=o.color;
  }
  if(o.target&&player){
   const dx=(player.x-o.x)/8,dy=(player.y+eye-o.posY)/8,dz=(player.z-o.z)/8,d=Math.sqrt(dx*dx+dy*dy+dz*dz);
   let pull=1-d;
   if(pull>0){pull*=pull;o.vx+=dx/d*pull*0.1;o.vy+=dy/d*pull*0.1;o.vz+=dz/d*pull*0.1;}
  }
  this.move(world,o,o.vx,o.vy,o.vz);
  const fr=o.onGround?f(slipperiness(world.get(Math.floor(o.x),Math.floor(o.bb[1])-1,Math.floor(o.z)))*f(0.98)):f(0.98);
  o.vx*=fr;o.vy*=0.9800000190734863;o.vz*=fr;
  if(o.onGround)o.vy*=-0.8999999761581421;
  o.color++;
  if(++o.age>=LIFETIME)o.dead=true;
 }
 // Entity.moveEntity with stepHeight 0; the tail hurts on cactus and fire cells and runs the
 // fire counter (fireResistance 1), with a rain fizz when wet. The orb's tick moves by its motion;
 // a piston push (TileEntityPiston, piston-push.js) by the push delta.
 move(world,o,dx,dy,dz){
  const self=this,rng=this.rng(o);
  moveEntity(world,o,SIZE,SIZE,dx,dy,dz,0,{hurt:(source,n)=>this.hurt(o,source,n),get wet(){return !!self.wet?.(o);},
   fizz:()=>this.sounds.push({name:'random.fizz',volume:f(0.7),pitch:f(f(1.6)+f(f(f(rng())-f(rng()))*f(0.4))),x:o.x,y:o.bb[1],z:o.z})}); // b84 rain84: the feet, after the move
  o.posY=o.bb[1]+HALF;
 }
 serialize(){return this.orbs.map(o=>this.serializeOne(o));}
 serializeOne(o){ensureUuid(o);return strip(o);} // b88 entnbt88: the orb's UUID is drawn on its first save and kept (Entity.writeToNBT)
}

// b99 entnbt99 (bytecode-read bbv, GuiIngame.func_73828_d "expBar"): the bar is drawn only while xpBarCap() (yz.bP: 17 below level 15, 17+(l-15)*3 from 15, 62+(l-30)*7 from 30, all int
// arithmetic that wraps) is above 0; the fill width is (int)(xpP * 183F) and is drawn only above 0, so a NaN, zero or negative XpP draws no fill and an XpP above 1 draws a fill wider than the
// 182-pixel track (f2i saturates at the int range). Returns the pixel width of the fill.
export function xpBarCap(level) { level |= 0; return level >= 30 ? (62 + Math.imul(level - 30 | 0, 7)) | 0 : level >= 15 ? (17 + Math.imul(level - 15, 3)) | 0 : 17; }
export function xpBarFill(progress, level) {
  if (!(xpBarCap(level) > 0)) return 0;
  const x = Math.fround(Math.fround(progress) * 183), w = Number.isNaN(x) ? 0 : x >= 2147483647 ? 2147483647 : x <= -2147483648 ? -2147483648 : Math.trunc(x);
  return w > 0 ? w : 0;
}

// b101 entnbt101 (bytecode-read yz.v / yz.a(I) / yz.bP): native `while (bH >= 1F) { bH = (bH - 1F) * cap; addExperienceLevel(1); bH /= cap(new level); }` does NOT hang on an Infinity XpP: the
// bar stays +Infinity while the cap is above 0 (Inf * c, Inf / c), and ends at the first level whose int-wrapped cap is below 0 (Inf / negative = -Infinity, the loop test fcmpl fails). A
// negative cap flips the sign each step (Inf * negative = -Inf, -Inf / negative = +Inf) until the cap is 0 or above (-Inf / c = -Infinity); a cap of exactly 0 gives Inf * 0 = NaN, which also
// ends the loop (NaN fails fcmpl). If the level counter passes MAX_INT first, yz.a(I) sees a negative level and resets level, bar and total to 0, so the bar is 0 and the loop ends. Native needs
// about 3e8 iterations for this; the port jumps to the end state (the cap is plain int arithmetic with a step of 7 from level 30, so the crossing level is a division).
// Returns {level, progress, reset} for a loop entered at `level` with progress +Infinity.
export function infiniteBarEnd(level) {
  const TWO31 = 2147483648, TWO32 = 4294967296, MAX = 2147483647;
  const wrapped = L => (((62 + (L - 30) * 7) % TWO32) + TWO32) % TWO32; // cap(L) mod 2^32, for L >= 30
  if (level + 1 < 0) return { level: 0, progress: 0, reset: true }; // a negative saved level: yz.a(1) still leaves it below 0, which resets level, bar and total
  const cap = xpBarCap(level);
  const cross = (from, negative) => { // first level >= from (>= 30) whose cap is negative / not negative
    const r = wrapped(from);
    if (negative) return r >= TWO31 ? from : from + Math.ceil((TWO31 - r) / 7);
    return r < TWO31 ? from : from + Math.ceil((TWO32 - r) / 7);
  };
  if (cap === 0) return level + 1 > MAX ? { level: 0, progress: 0, reset: true } : { level: level + 1, progress: NaN, reset: false };
  const L = cap > 0 ? cross(Math.max(level + 1, 30), true) : cross(level + 1, false);
  if (L > MAX) return { level: 0, progress: 0, reset: true };
  return { level: L, progress: -Infinity, reset: false };
}
