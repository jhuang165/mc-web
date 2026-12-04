// Live support/growth for population plants and BlockRedstoneOre activation.
import {normalCube,WATER,LILY_PAD} from './world.js';
import {cropDrops} from './farming.js';
import {populationDrops} from './population-content.js';
import {solidTopSurface} from './doors-panes.js';
import {FLOWER_POT,potContents,potDropEntry} from './stone-utility.js';
import {takeExplosionPop} from './explosion-pops.js'; // b109 support109
import {touchRedstoneOre,randomTickRedstoneOre} from './redstone-ore.js';
import {mushroomCanStay,mushroomSpread,isMushroom} from './plant-light.js';
const sides=[[0,1],[-1,0],[0,-1],[1,0]];
export function populationPlantCanStay(w,x,y,z,id=w.get(x,y,z)){
  const below=w.get(x,y-1,z),meta=w.getMeta(x,y,z);
  if(id===69)return meta&8?w.get(x,y-1,z)===69&&!(w.getMeta(x,y-1,z)&8):[1,2,29,30].includes(below)&&w.get(x,y+1,z)===69;
  // BlockDeadBush.canPlaceBlockOn: sand, hardened clay, stained clay or dirt (not grass); BlockTallGrass (grass/shrub/fern) is a plain BlockBush.
  if([39,79,83,84].includes(id))return id===79?[2,6,40,58].includes(below):[1,2,29,30].includes(below);
  // BlockMushroom.canBlockStay (plant-light.js): mycelium, podzol, or an opaque block below with full light < 13.
  if(isMushroom(id))return mushroomCanStay(w,x,y,z);
  // BlockFlowerPot.canBlockStay: the block below needs a solid top surface.
  if(id===FLOWER_POT)return solidTopSurface(w,x,y-1,z);
  if(id===73){const [dx,dz]=sides[meta&3];return w.get(x+dx,y,z+dz)===4&&(w.getMeta(x+dx,y,z+dz)&3)===3;}
  // BlockLilyPad.canBlockStay: still water (metadata 0) directly below.
  if(id===LILY_PAD)return below===WATER&&w.getMeta(x,y-1,z)===0;
  if(id===72)return normalCube(w.get(x,y+1,z))||sides.some(([dx,dz],i)=>(meta&(1<<i))&&(normalCube(w.get(x+dx,y,z+dz))||w.get(x,y+1,z)===72&&(w.getMeta(x,y+1,z)&(1<<i))));
  return true;
}
// BlockVine.func_150093_a: a face bit survives when its wall is a normal cube or the vine above carries the same face.
export function vineMeta(w,x,y,z){
  const meta=w.getMeta(x,y,z);let next=meta;
  if(meta>0)for(let i=0;i<4;i++){const bit=1<<i,[dx,dz]=sides[i];if((meta&bit)&&!normalCube(w.get(x+dx,y,z+dz))&&!(w.get(x,y+1,z)===72&&(w.getMeta(x,y+1,z)&bit)))next&=~bit;}
  return next;
}
export class PopulationBlocks{
  constructor(world,{drop=()=>{},apply=()=>{},random}={}){this.world=world;this.drop=drop;this.apply=apply;this.random=random;this.busy=false;}
  // BlockRedstoneOre.func_150185_e / updateTick (redstone-ore.js); `opts` = {rand, spawn} for the reddust sparkle.
  touch(x,y,z,opts={}){return touchRedstoneOre(this.world,x,y,z,{...opts,changed:this.apply});}
  randomTick(x,y,z,id){
    if(id===65)return randomTickRedstoneOre(this.world,x,y,z,{changed:this.apply});
    if(isMushroom(id)&&this.random){const to=mushroomSpread(this.world,x,y,z,this.random);if(to){this.world.set(to[0],to[1],to[2],id,true,0);this.apply([[to[0],to[1],to[2],0,id]]);}return true;}
    if(id===73&&this.random?.nextInt(5)===0){const m=this.world.getMeta(x,y,z);if((m>>2)<2){this.world.set(x,y,z,73,true,m+4);this.apply([[x,y,z,73,73]]);}return true;}
    return false;
  }
  watch(){const next=this.world.onChange,w=this.world;w.onChange=(x,y,z,old,now)=>{next?.(x,y,z,old,now);this.neighbours(x,y,z);};return this;}
  // The neighbour update of a cell that changed (World.notifyBlocksOfNeighborChange): onChange runs it; b107 support107: Fluids write with world.put, which skips onChange, so main.js
  // calls it from fluids.writers (water entering the lower half of a double plant must take the upper half with it, as setBlock's notification does).
  neighbours(x,y,z){const w=this.world;{
    // b109 support109: a change made while a scan runs (a popped block's own removal) is queued and scanned after it, not dropped: BlockVine's neighbour rule makes a hanging vine chain
    // fall block by block (executed: support-reference-109.json vinehang / vinechain), and the old busy guard stopped the chain at the first pop.
    if(this.busy){(this.queue??=[]).push([x,y,z]);return;}this.busy=true;const changes=[];
    try{for(let todo=[[x,y,z]];todo.length;){const [x,y,z]=todo.shift();for(const [a,b,c] of [[x,y,z],[x,y-1,z],[x,y+1,z],[x-1,y,z],[x+1,y,z],[x,y,z-1],[x,y,z+1]]){
      const id=w.get(a,b,c);if(id===72&&populationPlantCanStay(w,a,b,c,id)){const nm=vineMeta(w,a,b,c);if(nm!==w.getMeta(a,b,c)){w.put(a,b,c,72,nm,true);changes.push([a,b,c,72,72]);}continue;} // BlockVine (aoh.e): the shed faces are a flag 2 write, nobody is told
      if(![39,69,72,73,75,76,79,83,84,LILY_PAD,FLOWER_POT].includes(id)||populationPlantCanStay(w,a,b,c,id))continue;
      const m=w.getMeta(a,b,c),drops=takeExplosionPop(w,a,b,c)??(id===39?cropDrops(39):populationDrops(id,m)??[{id,count:1}]); // b109 support109: the stacks an explosion's cascade drew
      if(id===FLOWER_POT){const held=potDropEntry(potContents(w,a,b,c));if(held)drops.push(held);} // b81: the tile's ItemStack(Item, 1, Data)
      if(id===73)w.put(a,b,c,0,0,true);else w.set(a,b,c,0); // BlockCocoa: setBlock(air, 0, 2) tells nobody; the others notify through onChange (queued above)
      changes.push([a,b,c,id,0]);this.drop(drops,a,b,c);
      if(id===69&&!(m&8)&&w.get(a,b+1,c)===69){w.set(a,b+1,c,0);changes.push([a,b+1,c,69,0]);}
    }if(this.queue?.length)todo.push(...this.queue.splice(0));}}finally{this.busy=false;this.queue=null;}
    if(changes.length)this.apply(changes);
  }}
}
