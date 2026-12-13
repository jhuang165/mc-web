import {bootAssets} from "./boot-assets.js";
import {flatBlockItem,HOPPER_BLOCK,HOPPER_ITEM_URL} from "./flat-block-items.js";
import {versioned,unversioned} from './media-version.js';
import {requestAsset,retryAsset,retryUrl} from './asset-requests.js';
import {parseAnimationMcmeta,spriteFrames,SpriteAnimation,fetchMcmeta,TICKS_PER_SECOND} from './texture-animation.js';
import {colormapSource} from './colormap-source.js';
import {atlasMips,mipChain} from './render-settings.js';
import * as THREE from 'three';
import {setColormaps,itemGrassColor,PINE,BIRCH,FOLIAGE_BASIC,LILY_PAD_COLOR} from './biome-colors.js';
import {WOOL_COLORS,RED_FLOWER,RED_FLOWERS,YELLOW_FLOWER,SAPLING,WEB,LADDER,CARROTS,POTATOES,CACTUS,REEDS,TNT,SANDSTONE,MYCELIUM,STAINED_CLAY,LILY_PAD,FENCE,RAIL,MOB_SPAWNER,ANVIL,ENCHANTING_TABLE,BED,WOODEN_DOOR,IRON_DOOR,IRON_BARS,GLASS_PANE,isCrop,isFlower} from './world.js';
import {bedTexture} from './bed.js';
import {SHAPED_TILES,woodSlabTexture,wallTexture} from './shaped-blocks.js';
import {STEM_CAKE_TILES} from './stems-cake.js';
import {WART_TILES,wartStage} from './nether-wart.js';
import {REDSTONE_TILES} from './redstone-blocks.js';
import {REDSTONE2_TILES,redstone2TileName} from './redstone-blocks-2.js';
import {STAIRS} from './stairs.js';
import {isNetherBlock,isNetherFence,quartzTexture} from './nether-blocks.js';
import {STONE_BRICKS,DOUBLE_STONE_SLAB,STONE_SLAB,END_PORTAL_FRAME,CAULDRON,FLOWER_POT,SLAB_TEXTURES,stoneBrickTexture} from './stone-utility.js';
import {isDispenserPiston,iconNameForFace,blockForItem,PISTON_HEAD,DISPENSER,DROPPER} from './dispenser-piston.js';
import {CHEST_ICON_TEXTURES,chestIconTexture,drawChestIcon} from './chest-icon.js';
import {anaglyphRgba,anaglyphMultiplier,meshAnaglyph} from './anaglyph.js';
import {boxModelView} from './icon-cube.js';
import {boxQuads,rasterQuads,chestIconQuads,cactusIconQuads} from './icon-quads.js';
import {itemSpec,itemBlockId} from './item-boxes.js';
import {frameTile,blit,multiplyTile,convertTile,overTile,spriteLevels,putTile,rasterIcon,encodePngStored,pngDataUrl,hasTranslucent} from './atlas-texels.js';
import {decodePng} from './png-codec.js';
import {setIconResolver} from './gui-anaglyph.js';
import {terrainLayout,nonVanillaSizes,DEFAULT_MAX_TEXTURE_SIZE} from './terrain-layout.js';
// The atlas is laid out as the 1.7.10 TextureMap block atlas (Stitcher, executed: atlas-layout.js, research/atlas-stitcher.md): 512 px wide, 32 cells of 16 px.
export const TILE_SIZE=16;
export const TILES=['grass_top','grass_side','dirt','stone','log_oak','log_oak_top','leaves_oak','sand','planks_oak','brick','glass','bedrock','cobblestone','crafting_table_top','crafting_table_side','crafting_table_front','furnace_side','furnace_top','furnace_front_off','furnace_front_on','coal_ore','iron_ore','diamond_ore','gold_ore','wool_colored_white','torch_on','bookshelf','obsidian','snow','clay','gravel','iron_block','gold_block','diamond_block','farmland_dry','farmland_wet',...Array.from({length:8},(_,i)=>'wheat_stage_'+i),'tallgrass','hardened_clay','chest_front','chest_side','chest_top',...WOOL_COLORS.slice(1).map(c=>'wool_colored_'+c.texture)];
// Item and particle faces for the chest, cut from its entity texture (ModelChest UVs).
const CHEST_FACES={chest_front:[[14,33,14,10,1,6],[14,14,14,5,1,2],[1,1,2,4,7,5]],chest_side:[[0,33,14,10,1,6],[0,14,14,5,1,2]],chest_top:[[14,0,14,14,1,1]]};
// BlockFlower textures: dandelion, then the red flower's nine species by metadata.
TILES.push('web','flower_dandelion',...RED_FLOWERS.map(f=>'flower_'+f.texture),'ice','grass_side_snowed','sapling_oak','ladder','tnt_side','tnt_top','tnt_bottom',...['carrots','potatoes'].flatMap(n=>Array.from({length:4},(_,i)=>n+'_stage_'+i)));
// BlockReed (one crossed texture, tinted by the biome grass colour) and BlockCactus's side, top and bottom.
TILES.push('reeds','cactus_side','cactus_top','cactus_bottom');
// Mineshaft blocks: BlockRail uses rail_normal_turned for the curves (metadata 6-9).
TILES.push('rail_normal','rail_normal_turned','mob_spawner');
// BlockRailPowered / BlockRailDetector icons: the plain texture, and *_powered while metadata bit 8 is set (internal ids 135-137).
const STRAIGHT_RAIL_TILES=['rail_golden','rail_detector','rail_activator'];
TILES.push(...STRAIGHT_RAIL_TILES.flatMap(n=>[n,n+'_powered']));
TILES.push('beacon');
TILES.push('anvil_base','anvil_top_damaged_0','anvil_top_damaged_1','anvil_top_damaged_2');
// BlockEnchantmentTable.getIcon: bottom (side 0), top (side 1), otherwise the side texture.
TILES.push('enchanting_table_top','enchanting_table_side','enchanting_table_bottom');
TILES.push('red_sand','dirt_podzol_top','dirt_podzol_side','sandstone_top','sandstone_bottom','sandstone_normal','sandstone_carved','sandstone_smooth','mycelium_top','mycelium_side','waterlily',...WOOL_COLORS.map(c=>'hardened_clay_stained_'+c.texture));
const TREE_TEXTURES=['oak','spruce','birch','jungle','acacia','big_oak'];
TILES.push(...TREE_TEXTURES.slice(1).map(t=>'planks_'+t),'lapis_ore','redstone_ore','emerald_ore','pumpkin_side','pumpkin_top','pumpkin_face_off','vine','cocoa_stage_0','cocoa_stage_1','cocoa_stage_2','cobblestone_mossy','mushroom_brown','mushroom_red','mushroom_block_skin_brown','mushroom_block_skin_red','mushroom_block_skin_stem','mushroom_block_inside','deadbush','ice_packed','melon_side','melon_top','fern',
  ...TREE_TEXTURES.slice(1).flatMap(t=>['log_'+t,'log_'+t+'_top','leaves_'+t,'sapling_'+(t==='big_oak'?'roofed_oak':t)]),
  ...['sunflower','syringa','grass','fern','rose','paeonia'].flatMap(t=>['double_plant_'+t+'_bottom','double_plant_'+t+'_top']));
// BlockStairs.getIcon delegates to the model block: stone brick stairs need the stone brick texture.
if(!TILES.includes('stonebrick'))TILES.push('stonebrick');
// BlockDoor, BlockPane: the two halves of each door, the pane's end strip and the bars (blocks/ textures).
for(const t of ['door_wood_lower','door_wood_upper','door_iron_lower','door_iron_upper','glass_pane_top','iron_bars'])if(!TILES.includes(t))TILES.push(t);
// BlockBed: foot and head top, end and side textures (the bottom is planks_oak).
if(!TILES.includes('command_block'))TILES.push('command_block');
for(const t of ['noteblock','jukebox_side','jukebox_top'])if(!TILES.includes(t))TILES.push(t); // BlockNote and BlockJukebox
for(const t of ['bed_feet_top','bed_feet_end','bed_feet_side','bed_head_top','bed_head_end','bed_head_side'])if(!TILES.includes(t))TILES.push(t);
// BlockDispenser fronts and the piston's five textures (BlockPistonBase / BlockPistonExtension icons); furnace_top and furnace_side are shared with the furnace.
for(const t of ['dispenser_front_horizontal','dispenser_front_vertical','dropper_front_horizontal','dropper_front_vertical','piston_top_normal','piston_top_sticky','piston_side','piston_bottom','piston_inner'])if(!TILES.includes(t))TILES.push(t);
// Stone bricks, slabs, end portal frame, cauldron, flower pot (stone-utility-reference.json): original blocks/ textures.
for(const t of ['stonebrick_mossy','stonebrick_cracked','stonebrick_carved','stone_slab_top','stone_slab_side','endframe_top','endframe_side','endframe_eye','end_stone','cauldron_top','cauldron_inner','cauldron_side','cauldron_bottom','flower_pot','water_still','nether_brick','quartz_block_side','quartz_block_top','quartz_block_bottom','brick','cobblestone','planks_oak','sandstone_normal','sandstone_top','sandstone_bottom','dirt'])if(!TILES.includes(t))TILES.push(t);
// Redstone components (redstone-blocks.js): dust, lever, repeater and tripwire textures and the planks/stone/torch/slab ones they reuse.
for(const t of REDSTONE_TILES)if(!TILES.includes(t))TILES.push(t);
for(const t of REDSTONE2_TILES)if(!TILES.includes(t))TILES.push(t); // second redstone family (redstone-blocks-2.js): torches, lamps, redstone block, plates, comparator, daylight sensor, glowstone
for(const t of ['hopper_outside','hopper_inside','hopper_top'])if(!TILES.includes(t))TILES.push(t); // BlockHopper (hopper.js)
for(const t of ['brewing_stand','brewing_stand_base'])if(!TILES.includes(t))TILES.push(t); // BlockBrewingStand (brewing.js)
// Colored and storage blocks (colored-blocks.js): stained glass and panes in 16 colours, hay, coal, lapis, emerald, sponge, lit pumpkin face.
for(const t of ['hay_block_side','hay_block_top','coal_block','lapis_block','emerald_block','sponge','pumpkin_face_on',...['white','orange','magenta','light_blue','yellow','lime','pink','gray','silver','cyan','purple','blue','brown','green','red','black'].flatMap(c=>['glass_'+c,'glass_pane_top_'+c,'wool_colored_'+c])])if(!TILES.includes(t))TILES.push(t);
if(!TILES.includes('stone_slab_top'))TILES.push('stone_slab_top');
// Nether, End and quartz building blocks (nether-blocks.js); end_stone, nether_brick and quartz_block_side/top/bottom are already above.
for(const t of ['netherrack','soul_sand','quartz_ore','quartz_block_chiseled','quartz_block_chiseled_top','quartz_block_lines','quartz_block_lines_top'])if(!TILES.includes(t))TILES.push(t);
if(!TILES.includes('cobblestone'))TILES.push('cobblestone');
if(!TILES.includes('dragon_egg'))TILES.push('dragon_egg'); // dragon-egg.js
for(const t of SHAPED_TILES)if(!TILES.includes(t))TILES.push(t); // trapdoor, cobblestone_mossy (shaped-blocks.js)
for(const t of STEM_CAKE_TILES)if(!TILES.includes(t))TILES.push(t); // stem and cake textures (stems-cake.js)
for(const t of ['portal',...WART_TILES])if(!TILES.includes(t))TILES.push(t); // BlockPortal (animated in scene.js) and BlockNetherWart stages (nether-wart.js)
// BlockGrass overlay (RenderBlocks, Fancy graphics): grey, tinted per vertex by the chunk mesher over the untinted grass_side.
if(!TILES.includes('grass_side_overlay'))TILES.push('grass_side_overlay');
for(const t of ['double_plant_sunflower_front','double_plant_sunflower_back'])if(!TILES.includes(t))TILES.push(t); // the sunflower's head quads (RenderBlocks.renderBlockDoublePlant)
// Tile origins and sizes in pixels (terrain-layout.js). With no pack every tile is a 16 px cell: a tile named like a registered block sprite sits where the Stitcher put that
// sprite; the port-only tiles (the chest faces cut from the entity texture) take the first free cell in the area the native atlas leaves empty. When a resource pack gives
// sprites another size the blocks map is stitched again at those sizes (setTerrainSizes below); the bindings are live, so every importer sees the new layout.
let layout=terrainLayout(TILES),layoutVersion=0,knownSizes=new Map(),maxTexture=DEFAULT_MAX_TEXTURE_SIZE,mipSetting=0;
export let TILE_ORIGINS=layout.origins,TILE_SIZES=layout.sizes,ATLAS_WIDTH=layout.width,ATLAS_HEIGHT=layout.height,ATLAS_ROWS=ATLAS_HEIGHT/16;
export const tileSize=index=>TILE_SIZES[index];
const sameLayout=(a,b)=>a.width===b.width&&a.height===b.height&&a.sizes.every((s,i)=>s===b.sizes[i])&&a.origins.every((o,i)=>o[0]===b.origins[i][0]&&o[1]===b.origins[i][1]);
// Re-lays the atlas out for the pack's sprite sizes: `known` maps tile name -> square sprite size (a Map or object); `opts`: maxSize (GL_MAX_TEXTURE_SIZE), mip (the mipmap setting).
// Returns true when positions or the atlas size changed (callers re-mesh and re-upload). Vanilla sizes give the executed 512x256 layout.
export function setTerrainSizes(known=new Map(),opts={}){
 const map=known instanceof Map?new Map(known):new Map(Object.entries(known));
 if(opts.maxSize)maxTexture=opts.maxSize;if(opts.mip!==undefined)mipSetting=opts.mip;
 const next=terrainLayout(TILES,map,{maxSize:maxTexture,mip:mipSetting});
 knownSizes=map;
 const changed=!sameLayout(layout,next);
 if(changed){layout=next;TILE_ORIGINS=next.origins;TILE_SIZES=next.sizes;ATLAS_WIDTH=next.width;ATLAS_HEIGHT=next.height;ATLAS_ROWS=ATLAS_HEIGHT/16;NATIVE_RECTS.length=0;layoutVersion++;for(const f of[...relayoutListeners])f(layoutVersion);}
 return changed;
}
// The current layout, for the mesh workers (src/mesh-pool.js posts it, mesh-worker.js applies it) and for tests.
// Everything that bakes tileRect uvs into a geometry or a cache (uv-rebake.js) learns of a new layout here, synchronously, before the atlas pixels are redrawn.
const relayoutListeners=new Set();
export const onTerrainRelayout=fn=>{relayoutListeners.add(fn);return()=>relayoutListeners.delete(fn);};
export const terrainLayoutVersion=()=>layoutVersion;
export const terrainLayoutState=()=>({version:layoutVersion,sizes:nonVanillaSizes(knownSizes),maxSize:maxTexture,mip:mipSetting});
// Mipmap levels the atlas supports: the setting capped by the smallest sprite (TextureMap.loadTextureAtlas).
export const terrainMipCap=()=>layout.mipCap;
export const terrainLayoutInfo=()=>layout;
export const tileOrigin=index=>TILE_ORIGINS[index];
const tile=name=>TILES.indexOf(name);
export const tileByName=tile;
export const tileName=index=>TILES[index];

export const namedTile=tile;
// `meta` selects wool colours, flower variants and root-crop growth textures.
// `snowy` is true when the block above is a snow layer or snow block: BlockGrass then shows grass_side_snowed on its sides.
export function blockTile(id,face,lit=false,meta=0,snowy=false){
 if(id===1139)id=139;
 if(id===164)return tile('portal');
 if(id===170)return tile(WART_TILES[wartStage(meta)]); // BlockNetherWart.getIcon
 if(id===159||id===160)return tile(id===159?'pumpkin_stem_disconnected':'melon_stem_disconnected');
 if(id===161)return tile(face===2?'cake_top':face===3?'cake_bottom':face===1&&meta>0?'cake_inner':'cake_side'); // BlockCake.getIcon: inner on the west side of a cut cake

 if(id>=1140&&id<=1148)id-=1000;
 if(id>=140&&id<=148){const c=WOOL_COLORS[meta&15].texture;if(id===140)return tile('glass_'+c);if(id===141)return tile(face===2||face===3?'glass_pane_top_'+c:'glass_'+c);if(id===142)return tile('wool_colored_'+c);if(id===143){const a=meta&12;return tile(face===2&&a===0||face===3&&a===0||face<2&&a===4||face>3&&a===8?'hay_block_top':'hay_block_side');}if(id===144)return tile('coal_block');if(id===145)return tile('lapis_block');if(id===146)return tile('emerald_block');if(id===147)return tile('sponge');return tile(face===2||face===3?'pumpkin_top':face===[4,1,5,0][meta&3]?'pumpkin_face_on':'pumpkin_side');}
 if(id===1177||id===1178)id-=1000; // note block and jukebox items
 if(id===177)return tile('noteblock');
 if(id===178)return tile(face===2?'jukebox_top':'jukebox_side');
 if(id>=1165&&id<=1169)id-=1000; // shaped-blocks.js items
 if(id===1940||id===1941)id-=1778; // trapped chest 162 and ender chest 163 items (chest-blocks.js)
 if(id===163)return tile('obsidian'); // BlockEnderChest.getIcon is obsidian (the model comes from entity/chest/ender.png)
 if(id===165||id===166)return tile(woodSlabTexture(meta));
 if(id===167)return tile('planks_oak');
 if(id===168)return tile('trapdoor');
 if(id===169)return tile(wallTexture(meta));
 if(id===1101||id===1103||id===1104)id-=1000; // the stone bricks, slab and end portal frame items (1000 + block id) show their block's textures
 if(id>=1108&&id<=1113)id-=1000; // item ids of the lever, plates, button and hook
 if(id>=1120&&id<=1131)id-=1000; // item ids of the second redstone family (redstone-blocks-2.js)
 if(id>=1135&&id<=1137)id-=1000; // item ids of the powered, detector and activator rails
 if(id>=135&&id<=137)return tile(STRAIGHT_RAIL_TILES[id-135]+(meta&8?'_powered':''));
 if(id>=119&&id<=131)return tile(redstone2TileName(id,face));
 if(id===107)return tile('redstone_dust_cross');
 if(id===108)return tile('lever');
 if(id===109||id===111)return tile('stone');
 if(id===110)return tile('planks_oak');
 if(id===112)return tile(face===1?'repeater_off':face===0?'redstone_torch_off':'stone_slab_top');
 if(id===113)return tile('trip_wire_source');
 if(id===114)return tile('trip_wire');
 if(blockForItem(id)){id=blockForItem(id);meta=id===DISPENSER||id===DROPPER?3:1;} // item ids 1115-1117 draw as the native item meta
 if(STAIRS[id]){const m=STAIRS[id].model;return tile(m==='planks'?'planks_'+TREE_TEXTURES[STAIRS[id].modelDamage]:m==='sandstone'?(face===2?'sandstone_top':face===3?'sandstone_bottom':'sandstone_normal'):m==='quartz'?(face===2?'quartz_block_top':face===3?'quartz_block_bottom':'quartz_block_side'):m);}
 // BlockDoor.getIcon: the lower or upper half's texture by metadata (bit 3); BlockPane: glass / iron_bars sides, glass_pane_top ends.
 if(id===WOODEN_DOOR||id===IRON_DOOR)return tile((id===WOODEN_DOOR?'door_wood_':'door_iron_')+(meta&8?'upper':'lower'));
 // BlockBed.getIcon; `face` is this renderer's face index (+x, -x, +y, -y, +z, -z), the icon wants Minecraft's side number.
 if(id===139)return tile('command_block');
 if(id===BED)return tile(bedTexture([5,4,1,0,3,2][face]??1,meta));
 if(id===IRON_BARS)return tile('iron_bars');
 if(id===GLASS_PANE)return tile(face===2||face===3?'glass_pane_top':'glass');
 if(isDispenserPiston(id))return tile(iconNameForFace(id,meta,face));
 if(id===ENCHANTING_TABLE)return tile(face===2?'enchanting_table_top':face===3?'enchanting_table_bottom':'enchanting_table_side');
 if(id===173)return tile(meta===1?'obsidian':meta===2?'beacon':'glass'); // RenderBlocks.renderBlockBeacon: meta selects the box part (0 glass shell, 1 obsidian base, 2 beacon core)
 if(id===ANVIL)return tile(face===2?'anvil_top_damaged_'+(((meta&15)>>2)%3):'anvil_base');
 if(id===7)return tile('planks_'+(TREE_TEXTURES[meta&15]??'oak')); // b108 entnbt108: BlockWood.getIcon past its 6 woods is oak (a meta 9 is not spruce; executed)
 if(isNetherBlock(id)&&!STAIRS[id]){ // nether-blocks.js: netherrack, soul sand, End stone, nether brick, its fence, quartz ore and block
  if(id===157)return tile(quartzTexture(meta,face));
  return tile(id===156?'quartz_ore':id===151?'soul_sand':id===152?'end_stone':id===150?'netherrack':'nether_brick');
 }
 if(id===63)return tile('lapis_ore');
 if(id===64||id===65)return tile('redstone_ore');
 if(id===66)return tile('emerald_ore');
 if(id===67)return tile(face===2||face===3?'pumpkin_top':face===[4,1,5,0][meta&3]?'pumpkin_face_off':'pumpkin_side');
 if(id===68)return tile(['stone','cobblestone','stonebrick','stonebrick_mossy','stonebrick_cracked','stonebrick_carved'][meta]??'stone'); // BlockSilverfish.getIcon: metadata 0-5, anything else is stone
 // b83 plants83: types 6/7 (a rawDamage stack's) overrun BlockDoublePlant's icon arrays natively (ako.a(II), an AIOOBE); the port draws the sunflower.
 if(id===69)return tile('double_plant_'+(['sunflower','syringa','grass','fern','rose','paeonia'][meta&7]??'sunflower')+'_'+(meta&8?'top':'bottom'));
 if(id===4||id===70){const type=TREE_TEXTURES[(id===70?4:0)+(meta&3)]??'oak',axis=meta&12;return tile('log_'+type+((axis===0&&(face===2||face===3)||axis===4&&(face===0||face===1)||axis===8&&(face===4||face===5))?'_top':''));}
 if(id===5||id===71)return tile('leaves_'+(TREE_TEXTURES[(id===71?4:0)+(meta&3)]??'oak'));
 if(id===48){const t=Math.min(5,meta&7);return tile('sapling_'+(t===5?'roofed_oak':TREE_TEXTURES[t]??'oak'));} // b82 pots82: BlockSapling.getIcon clamp(meta & 7, 0, 5) (anj.a(II), bytecode-read): 6 and 7 are roofed oak
 if(id===72)return tile('vine');
 if(id===73)return tile('cocoa_stage_'+Math.min(2,meta>>2));
 if(id===74)return tile('cobblestone_mossy');
 if(id===75||id===76)return tile(id===75?'mushroom_brown':'mushroom_red');
 if(id===77||id===78){const cap=meta>=1&&meta<=9&&(face===2||face===0&&[3,6,9].includes(meta)||face===1&&[1,4,7].includes(meta)||face===4&&meta<=3||face===5&&meta>=7);return tile(cap?(id===77?'mushroom_block_skin_brown':'mushroom_block_skin_red'):meta===10&&face!==2&&face!==3?'mushroom_block_skin_stem':'mushroom_block_inside');}
 if(id===79||id===83)return tile('deadbush');
 if(id===80)return tile('ice_packed');
 if(id===81)return tile(face===2||face===3?'melon_top':'melon_side');
 if(id===82)return tile(face===2?'sandstone_top':face===3?'sandstone_bottom':'sandstone_normal');
 if(id===STONE_BRICKS)return tile(stoneBrickTexture(meta>3?0:meta&3));
 // BlockStoneSlab.getIcon: the double slab's bit 3 (43:8, 43:9) forces the top texture on every side; type 0 uses slab_side on the sides, the other types a per-face set.
 if(id===DOUBLE_STONE_SLAB||id===STONE_SLAB){const t=SLAB_TEXTURES[meta&7];return tile(id===DOUBLE_STONE_SLAB&&meta&8?t[1]:face===2?t[1]:face===3?t[2]:t[0]);}
 if(id===171)return tile('dragon_egg'); // BlockDragonEgg: one icon on every face
 if(id===END_PORTAL_FRAME)return tile(meta&16?'endframe_eye':face===2?'endframe_top':face===3?'end_stone':'endframe_side');
 if(id===CAULDRON)return tile(meta&32?'water_still':meta&16?'cauldron_inner':face===2?'cauldron_top':face===3?'cauldron_bottom':'cauldron_side');
 // BlockHopper.getIcon: the top rim on side 1, hopper_outside elsewhere; meta bit 16 is the renderer's inner wall (hopper_outside), bit 32 the bowl floor (hopper_inside).
 if(id===133)return tile(meta&32?'hopper_inside':meta&16?'hopper_outside':face===2?'hopper_top':'hopper_outside');
 if(id===134)return tile(meta&16?'brewing_stand_base':'brewing_stand');
 if(id===FLOWER_POT)return tile('flower_pot');
 if(id===84)return tile('fern');
 if(id===2&&meta===2)return tile(face===2?'dirt_podzol_top':face===3?'dirt':'dirt_podzol_side');
 if(id===6&&meta===1)return tile('red_sand');
 if(id===SANDSTONE)return tile(face===2?'sandstone_top':face===3?'sandstone_bottom':meta===1?'sandstone_carved':meta===2?'sandstone_smooth':'sandstone_normal');
 if(id===MYCELIUM)return tile(face===2?'mycelium_top':face===3?'dirt':'mycelium_side');
 if(id===STAINED_CLAY)return tile('hardened_clay_stained_'+WOOL_COLORS[meta&15].texture);
 if(id===LILY_PAD)return tile('waterlily');
 if(id===19)return tile('wool_colored_'+WOOL_COLORS[meta&15].texture);
 if(id===YELLOW_FLOWER)return tile('flower_dandelion');
 if(id===RED_FLOWER)return tile('flower_'+RED_FLOWERS[meta<RED_FLOWERS.length?meta:0].texture); // b82 pots82: BlockFlower.getIcon draws icon 0 (poppy) past its icons (alc.a(II), bytecode-read)
 if(id===1)return tile(face===2?'grass_top':face===3?'dirt':snowy?'grass_side_snowed':'grass_side');
 if(id===CARROTS||id===POTATOES)return tile((id===CARROTS?'carrots':'potatoes')+'_stage_'+(meta>=7?3:meta===6?2:meta>>1));
 if(id===WEB)return tile('web');
 if(id===LADDER)return tile('ladder');
 if(id===FENCE)return tile('planks_oak');
 if(id===RAIL)return tile(meta>=6?'rail_normal_turned':'rail_normal');
 if(id===MOB_SPAWNER)return tile('mob_spawner');
 // BlockTNT.getIcon: tnt_bottom below (side 0), tnt_top above (side 1), tnt_side around.
 if(id===TNT)return tile(face===2?'tnt_top':face===3?'tnt_bottom':'tnt_side');
 if(id===REEDS)return tile('reeds');
 if(id===CACTUS)return tile(face===2?'cactus_top':face===3?'cactus_bottom':'cactus_side');
 if(id===SAPLING)return tile('sapling_oak');
 if(id===46)return tile('snow');
 if(id===47)return tile('ice');
 if(id===4)return tile(face===2||face===3?'log_oak_top':'log_oak');
 if(id===13)return tile(face===2?'crafting_table_top':face===3?'planks_oak':face===1||face===5?'crafting_table_front':'crafting_table_side');
 if(id===14){const front=({2:5,3:4,4:1,5:0})[meta]??4;return tile(face===2||face===3?'furnace_top':face===front?(lit?'furnace_front_on':'furnace_front_off'):'furnace_side');}
 if(id===41||id===162)return tile(face===2||face===3?'chest_top':face===4?'chest_front':'chest_side');
 if(id===21)return tile(face===2||face===3?'planks_oak':'bookshelf');
 if(id===29||id===30)return tile(face===2?(id===30?'farmland_wet':'farmland_dry'):'dirt');
 if(id>=31&&id<=38)return tile('wheat_stage_'+(id-31));
 const name={2:'dirt',3:'stone',5:'leaves_oak',6:'sand',7:'planks_oak',8:'brick',9:'glass',11:'bedrock',12:'cobblestone',15:'coal_ore',16:'iron_ore',17:'diamond_ore',18:'gold_ore',19:'wool_colored_white',20:'torch_on',22:'obsidian',23:'snow',24:'clay',25:'gravel',26:'iron_block',27:'gold_block',28:'diamond_block',39:'tallgrass',40:'hardened_clay'}[id];return tile(name||'stone');
}
// TextureAtlasSprite.initSprite (bytecode-read and executed, tools/probes/StitcherProbe.java): the sprite's uv span is inset by 0.01 texel, in float arithmetic:
// inset = (float)(0.009999999776482582 / size), minU = x / W + inset, maxU = (x + w) / W - inset, the same for v. The default reproduces getMinU/getMaxU/getMinV/getMaxV;
// an explicit `inset` (texels, may be 0) is the plain geometric span the callers that never used icon uvs ask for. v0/v1 are flipped for the three.js textures (flipY).
const F=Math.fround,SPRITE_INSET=0.009999999776482582;
export function spriteUv(x,y,w,h,AW,AH){const iu=F(SPRITE_INSET/AW),iv=F(SPRITE_INSET/AH);return{minU:F(F(F(x)/F(AW))+iu),maxU:F(F(F(x+w)/F(AW))-iu),minV:F(F(F(y)/F(AH))+iv),maxV:F(F(F(y+h)/F(AH))-iv)};}
const NATIVE_RECTS=[];
export function tileRect(index,inset){const[x,y]=TILE_ORIGINS[index],S=TILE_SIZES[index];
 if(inset===undefined){let r=NATIVE_RECTS[index];if(!r){const s=spriteUv(x,y,S,S,ATLAS_WIDTH,ATLAS_HEIGHT);r=NATIVE_RECTS[index]={u0:s.minU,u1:s.maxU,v0:1-s.maxV,v1:1-s.minV};}return{...r};}
 return{u0:(x+inset)/ATLAS_WIDTH,u1:(x+S-inset)/ATLAS_WIDTH,v0:1-(y+S-inset)/ATLAS_HEIGHT,v1:1-(y+inset)/ATLAS_HEIGHT};}
// The tile whose cell contains the atlas uv (u right, v up as the textures are flipped), or -1: the inverse of tileRect for tests and probes.
export function tileAtUv(u,v){const x=Math.floor(u*ATLAS_WIDTH),y=Math.floor((1-v)*ATLAS_HEIGHT);return TILE_ORIGINS.findIndex((o,i)=>x>=o[0]&&x<o[0]+TILE_SIZES[i]&&y>=o[1]&&y<o[1]+TILE_SIZES[i]);}
// A resource pack tile may be larger than 16 px (HD) or an animation strip (width x n*width): the atlas keeps its 16 px cells and draws the first square frame, scaled.
function frameSize(source){return Math.max(1,Math.min(source.width||16,source.height||16));}
function image(name){const url=versioned('/media/1.7.10/'+name+'.png');return retryAsset(attempt=>requestAsset(()=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('Texture missing: '+name));i.src=retryUrl(url,attempt);})));}
export function createBlockAtlas(useDefaultAtlas=false){
 const canvas=document.createElement('canvas');canvas.width=ATLAS_WIDTH;canvas.height=ATLAS_HEIGHT;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;
 // The GL textures are DataTextures filled from exactly decoded PNG pixels (atlas-texels.js); the 2D canvas below only feeds icons and the fallback.
 let AW=ATLAS_WIDTH,AH=ATLAS_HEIGHT;const exact=new Map(),tsz=name=>TILE_SIZES[TILES.indexOf(name)]??TILE_SIZE;
 const atlasTexture=()=>{const t=new THREE.DataTexture(new Uint8Array(AW*AH*4),AW,AH,THREE.RGBAFormat,THREE.UnsignedByteType);t.flipY=true;t.magFilter=t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;};
 const texture=atlasTexture();const images=new Map(),icons=new Map();let biome='meadow',opaque=false,mipLevels=0,uploader=null;
 // Two atlases: `canvas`/`texture` carry the item colours (ColorizerGrass.getColor(0.5, 1.0) etc.: GUI icons, held and dropped blocks, particles);
 // `tcanvas`/`terrain` keep the grass, foliage, vine, reed and lily tiles grey and the grass side without its overlay, because the chunk
 // mesher multiplies the per-position biome colour (biome-colors.js) into the vertex colours as Block.colorMultiplier does.
 // `terrain` keeps grey tinted tiles and the grass side without its overlay (below); its level data is built per tile like `texture`.
 const terrain=atlasTexture();
 const css=c=>`rgb(${c>>16&255},${c>>8&255},${c&255})`;
 // 3D Anaglyph, item atlas: natively the texture is converted at upload (TextureUtil.anaglyphColor) and RenderBlocks then multiplies the
 // converted colour multiplier (blm reads EntityRenderer.anaglyphEnable), so a tinted tile is convert(texture) x convert(multiplier), not
 // convert(texture x multiplier). While the atlas is flagged `__agDone` its pixels are converted here (tile by tile, tint after) and the GL
 // upload hook leaves the canvas alone (anaglyph.js).
 const agConvert=c=>{const g=c.getContext('2d',{willReadFrequently:true}),d=g.getImageData(0,0,c.width,c.height);anaglyphRgba(d.data);g.putImageData(d,0,0);return c;};
 const agColor=c=>{const m=anaglyphMultiplier(c,true).map(v=>Math.round(v*255));return m[0]<<16|m[1]<<8|m[2];};
 function agFrame(source,frame,S=16){const c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=false;const f=frameSize(source);x.drawImage(source,0,(source instanceof HTMLCanvasElement?0:frame)*f,f,f,0,0,S,S);return agConvert(c);}
 function tinted(source,color,frame=0,ag=false,S=16){const c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d',{willReadFrequently:ag});const f=frameSize(source);x.drawImage(source,0,frame*f,f,f,0,0,S,S);if(ag)agConvert(c);x.globalCompositeOperation='multiply';x.fillStyle=color;x.fillRect(0,0,S,S);x.globalCompositeOperation='destination-in';x.drawImage(source,0,frame*f,f,f,0,0,S,S);return c;}
 function pixels(name){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.drawImage(images.get('colormap/'+name),0,0);return x.getImageData(0,0,256,256).data;}
 async function exactPng(name){if(name.startsWith('colormap/'))return null;try{const url=versioned('/media/1.7.10/'+name+'.png');return await requestAsset(async()=>{const r=await fetch(url);if(!r||!r.ok||!r.arrayBuffer)return null;return decodePng(new Uint8Array(await r.arrayBuffer()));});}catch{return null;}}
 const GRASS_TILES=['grass_top','tallgrass','fern','double_plant_grass_bottom','double_plant_grass_top','double_plant_fern_bottom','double_plant_fern_top'];
 // Item colours (b53lc, executed Item.getColorFromItemStack / Block.getRenderColor): grass, tall grass and ferns ColorizerGrass(0.5, 1.0); every leaf and the vine ColorizerFoliage basic 0x48B518
 // (not the D() 0x5BAB46 of the colormap), spruce 0x619961, birch 0x80A755; the lily pad 0x208030.
 // The grass side has no overlay in the item atlas: renderBlockAsItem draws getIcon(side) and the overlay is only added by the world render (bytecode-read, blm.a(aji, int, float)).
 // terrainMode: grey tinted tiles and no overlay in the grass side (the mesher adds both per position). Otherwise the item colours.
 // Block tile animation (batch 17): a tile whose png is a strip with a ".png.mcmeta" animation section animates as
 // TextureAtlasSprite.updateAnimation does (texture-animation.js, probed). `shown` is the frame index drawn per tile name.
 const shown=new Map();let anims=new Map(),animToken=0,lastTick=0;
 async function loadAnimations(bundle){
  const token=++animToken,next=new Map();
  await Promise.all(TILES.filter(n=>!CHEST_FACES[n]).map(async n=>{
   const img=images.get('blocks/'+n);if(!img||!(img.height>=2*img.width))return;
   const text=bundle?.['blocks/'+n+'.png.mcmeta'] ?? await fetchMcmeta(unversioned(versioned('/media/1.7.10/blocks/'+n+'.png')));if(text==null)return;
   try{const meta=parseAnimationMcmeta(text);if(meta)next.set(n,new SpriteAnimation(spriteFrames(meta,img.width,img.height)));}catch(e){console.warn('blocks/'+n+'.png.mcmeta: '+e.message);}
  }));
  if(token!==animToken)return;
  anims=next;shown.clear();for(const[n,a]of anims)shown.set(n,a.frameAtTick(lastTick));
  if(anims.size)redraw();
 }
 // Called each render with the 20 Hz client tick count; redraws only the tiles whose frame changed and re-uploads the atlas then.
 function animate(tick){
  lastTick=tick;if(!anims.size)return false;
  const changed=new Set();
  for(const[n,a]of anims){const f=a.frameAtTick(tick);if(shown.get(n)!==f){shown.set(n,f);changed.add(n);}}
  if(!changed.size)return false;
  icons.clear();
  // Only the changed tiles are written, level by level (atlas-upload.js, texSubImage2D); the whole-atlas upload is the fallback
  // before the first draw and when no renderer uploader is attached. On the sub-rect path the 2D canvases (read only by icons,
  // redraws and fallback uploads) are brought up to date lazily by syncCanvases.
  const sub=!!(uploader&&uploader.ready(texture)&&uploader.ready(terrain));
  for(const n of changed){const i=TILES.indexOf(n),[x,y]=tileOrigin(i);renderTile(texture,false,n,x,y,sub);renderTile(terrain,true,n,x,y,sub);stale.add(n);}
  if(sub)uploader.flush();else{texture.needsUpdate=true;terrain.needsUpdate=true;}
  return true;
 }
 const stale=new Set();
 function syncCanvases(){if(!stale.size)return;for(const n of stale)drawAtlas(ctx,false,new Set([n]));stale.clear();}
 // One tile's level 0 and mip levels as exact RGBA bytes. The source is the decoded PNG (exact: straight alpha, no canvas rounding); only a
 // file png-decode.js refuses (corrupt or truncated data; 16-bit, interlaced, palette and colour-keyed PNGs all decode, b79) or a failed byte fetch falls back to the 2D canvas, drawn into a 16 px
 // scratch canvas and read from there. Item atlas (not terrainMode) order, as natively: mip chain of the raw sprite, then the Anaglyph
 // conversion per level when on (TextureUtil upload), then the tint multiplier (converted when Anaglyph is on), then the grass overlay.
 const scratch=document.createElement('canvas');scratch.width=scratch.height=TILE_SIZE;const sctx=scratch.getContext('2d',{willReadFrequently:true});sctx.imageSmoothingEnabled=false;
 function exactLevels(terrainMode,name,n){
  const ag=!terrainMode&&canvas.__agDone===true,cv=ag?convertTile:d=>d;
  const S=tsz(name);if(CHEST_FACES[name]){const img=exact.get('entity/chest/normal');if(!img)return null;const s=img.width/64,k=S/TILE_SIZE,t=new Uint8Array(S*S*4);for(const[u,v,w,h,dx,dy]of CHEST_FACES[name])blit(t,S,img,u*s,v*s,w*s,h*s,dx*k,dy*k,w*k,h*k);return spriteLevels(t,n,S).map(cv);}
  const src=exact.get('blocks/'+name+(opaque&&name.startsWith('leaves_')?'_opaque':''));if(!src)return null;
  const chain=spriteLevels(frameTile(src,shown.get(name)??0,S),n,S);let mult=null;
  if(!terrainMode){const col=GRASS_TILES.includes(name)?itemGrassColor():name==='vine'?FOLIAGE_BASIC:name.startsWith('leaves_')?(name==='leaves_spruce'?PINE:name==='leaves_birch'?BIRCH:FOLIAGE_BASIC):name==='waterlily'?LILY_PAD_COLOR:null;if(col!=null)mult=anaglyphMultiplier(col,ag);}
  let levels=chain.map(d=>{d=cv(d);return mult?multiplyTile(d,mult):d;});
  return levels;
 }
 function canvasLevels(terrainMode,name,x,y,n){const S=tsz(name);if(scratch.width!==S){scratch.width=scratch.height=S;sctx.imageSmoothingEnabled=false;}sctx.setTransform(1,0,0,1,-x,-y);drawAtlas(sctx,terrainMode,new Set([name]));sctx.setTransform(1,0,0,1,0,0);return spriteLevels(Uint8Array.from(sctx.getImageData(0,0,S,S).data),n,S);}
 const tileLevels=(terrainMode,name,x,y,n)=>exactLevels(terrainMode,name,n)??canvasLevels(terrainMode,name,x,y,n);
 const levelArrays=tex=>tex.mipmaps.length?tex.mipmaps.map(m=>m.data):[tex.image.data];
 // Writes the tile into the CPU level arrays (the source of any whole-texture upload) and, with `sub`, queues it as GPU sub-rects (atlas-upload.js).
 function renderTile(tex,terrainMode,name,x,y,sub){const lv=tileLevels(terrainMode,name,x,y,Math.max(0,tex.mipmaps.length-1));const S=tsz(name);putTile(levelArrays(tex),AW,lv,x,y,S);if(sub){const conv=!terrainMode&&canvas.__agDone===true;for(let l=0;l<lv.length;l++){const w=Math.max(1,S>>l);uploader.queue(tex,l,x>>l,y>>l,w,w,lv[l],conv);}}}
 function drawAtlas(g,terrainMode,only=null){const ag=!terrainMode&&canvas.__agDone===true,col=c=>css(ag?agColor(c):c),grass=col(itemGrassColor()),foliage=col(FOLIAGE_BASIC),chestImg=images.get('entity/chest/normal'),chestScale=chestImg.width/64;TILES.forEach((name,i)=>{if(only&&!only.has(name))return;const [x,y]=tileOrigin(i),S=TILE_SIZES[i],k=S/TILE_SIZE;if(only)g.clearRect(x,y,S,S);const fr=shown.get(name)??0;if(CHEST_FACES[name]){const t=ag?document.createElement('canvas'):null;if(t)t.width=t.height=S;const tg=t?t.getContext('2d',{willReadFrequently:true}):g;if(t)tg.imageSmoothingEnabled=false;for(const[u,v,w,h,dx,dy]of CHEST_FACES[name])tg.drawImage(chestImg,u*chestScale,v*chestScale,w*chestScale,h*chestScale,(t?0:x)+dx*k,(t?0:y)+dy*k,w*k,h*k);if(t){agConvert(t);g.drawImage(t,x,y);}return;}let source=images.get('blocks/'+name+(opaque&&name.startsWith('leaves_')?'_opaque':''));if(!terrainMode){if(GRASS_TILES.includes(name))source=tinted(source,grass,fr,ag,S);else if(name==='vine')source=tinted(source,foliage,fr,ag,S);else if(name.startsWith('leaves_'))source=tinted(source,name==='leaves_spruce'?col(PINE):name==='leaves_birch'?col(BIRCH):foliage,fr,ag,S);else if(name==='waterlily')source=tinted(source,col(LILY_PAD_COLOR),fr,ag,S);else if(ag)source=agFrame(source,fr,S);}{const f=frameSize(source),kk=source instanceof HTMLCanvasElement?0:fr;g.drawImage(source,0,kk*f,f,f,x,y,S,S);}});}
 // Sprite sizes of the pack's images: the first square frame of each tile (animation strips are width x n*width); a chest face is 16 px per entity texture pixel scale.
 function packSizes(){const m=new Map();for(const n of TILES){let s;if(CHEST_FACES[n]){const img=images.get('entity/chest/normal');s=img?TILE_SIZE*Math.max(1,Math.round(img.width/64)):TILE_SIZE;}else{const im=images.get('blocks/'+n);if(!im)continue;s=frameSize(im);if(n.startsWith('leaves_')){const o=images.get('blocks/'+n+'_opaque');if(o)s=Math.max(s,frameSize(o));}}m.set(n,s);}return m;}
 // Stitches the blocks map again at the pack's sprite sizes (terrain-layout.js) and resizes the canvases and textures when the atlas size changed; `onRelayout` (the scene) re-meshes.
 function relayout(){if(setTerrainSizes(packSizes(),{mip:mipLevels}))relayoutApply();}
 function relayoutApply(){AW=ATLAS_WIDTH;AH=ATLAS_HEIGHT;if(canvas.width!==AW||canvas.height!==AH){canvas.width=AW;canvas.height=AH;ctx.imageSmoothingEnabled=false;}for(const t of[texture,terrain]){if(t.image.width===AW&&t.image.height===AH)continue;t.image={data:new Uint8Array(AW*AH*4),width:AW,height:AH};t.mipmaps=[];t.minFilter=THREE.NearestFilter;t.userData.mipKey=null;t.dispose();}api.layoutVersion=terrainLayoutState().version;if(typeof api.onRelayout==='function')api.onRelayout(terrainLayoutState());}
 function redraw(){if(!images.size)return;relayout();stale.clear();icons.clear();canvas.__agDone=!!meshAnaglyph.on;setColormaps(pixels('grass'),pixels('foliage'));ctx.clearRect(0,0,canvas.width,canvas.height);drawAtlas(ctx,false);buildLevels(texture,true);buildLevels(terrain,false);texture.needsUpdate=true;terrain.needsUpdate=true;}
 // TextureMap mipmaps (render-settings.js atlasMips): per-tile chains, NEAREST_MIPMAP_LINEAR when above level 0.
 // Rebuilds every tile's levels. TextureMap mipmaps (render-settings.js): per-sprite chains, NEAREST_MIPMAP_LINEAR when above level 0. The arrays of the item atlas carry `__agDone` while Anaglyph is on: they are already converted, so the upload hook skips them.
 function buildLevels(tex,item){const n=Math.min(mipLevels,4,terrainMipCap()),conv=item&&canvas.__agDone===true,lv=[tex.image.data];tex.image.data.fill(0);for(let l=1;l<=n;l++)lv.push(new Uint8Array((AW>>l)*(AH>>l)*4));TILES.forEach((name,i)=>{const [x,y]=tileOrigin(i);putTile(lv,AW,tileLevels(!item,name,x,y,n),x,y,TILE_SIZES[i]);});for(const d of lv)d.__agDone=conv;if(n===0){if(tex.mipmaps.length){tex.mipmaps=[];tex.minFilter=THREE.NearestFilter;tex.dispose();}return;}tex.mipmaps=lv.map((d,l)=>({data:d,width:AW>>l,height:AH>>l}));tex.minFilter=THREE.NearestMipmapLinearFilter;const key=lv.length+':'+tex.mipmaps.length;if(tex.userData.mipKey!==key)tex.dispose();tex.userData.mipKey=key;}
 // Icons are tagged with their item so a refresh can rebuild them from the current atlas (gui-anaglyph.js refreshIcons); ':ag' marks an icon
 // drawn from the already converted atlas, which the DOM conversion must not convert again. Chest icons draw the raw entity texture.
 const chestUrls=new Set();
 function icon(id,damage=0){const url=iconRaw(id,damage);return url+'#mcicon='+id+':'+damage+(canvas.__agDone===true&&!chestUrls.has(url)?':ag':'');}
 // Blocks whose item is a flat sprite in the inventory (RenderItem draws their icon texture, not a model): levers, plants, panes, rails, crops and so on.
const SPRITE_ICON=new Set([69,72,75,76,79,83,84,108,113,119,120,IRON_BARS,GLASS_PANE,141]);
const flatIcon=id=>SPRITE_ICON.has(id)||id===20||id===39||id===SAPLING||id===WEB||id===LADDER||id===LILY_PAD||id===REEDS||id===RAIL||(id>=135&&id<=137)||isFlower(id)||isCrop(id);
// A block item's box model (item-boxes.js itemSpec, or the unit cube) as a 64x64 icon at scale 4: executed boxes, renderItemIntoGUI's matrix, GL pixel-centre edges. null before the tiles load.
function boxIcon(id,damage){
 const spec=itemSpec(id,damage,blockTile),texOf=new Map();let missing=false;
 const tex=i=>{if(!texOf.has(i)){const l=exactLevels(false,TILES[i],0);texOf.set(i,l&&{data:l[0],w:TILE_SIZES[i],h:TILE_SIZES[i]});}const t=texOf.get(i);if(!t)missing=true;return t;};
 /* renderBlockAsItem type 13 (the cactus): full top and bottom, sides inset 1/16, not turned (item-render-reference.json) */
 if(id===CACTUS){const cq=cactusIconQuads(fi=>tex(blockTile(id,fi,false,damage)));return missing?null:pngDataUrl(encodePngStored(64,64,rasterQuads(64,64,cq,4,boxModelView(false))));}
 const quads=boxQuads(spec?spec.boxes:[[0,0,0,1,1,1]],(fi,k)=>tex(spec?spec.tileOf(fi,k):blockTile(id,fi,false,damage)),spec?.uvOf);
 return missing?null:pngDataUrl(encodePngStored(64,64,rasterQuads(64,64,quads,4,boxModelView(spec?spec.turned:true))));
}
// A translucent texel (ice, stained glass) drawn on the 2D canvas and read back by toDataURL drifts through premultiplied rounding. An icon
// with any translucent face texel is composed from the exact tile bytes instead (atlas-texels.js rasterIcon) and written as a PNG that reads
// back exactly; opaque icons keep the canvas path, which is lossless for them. layers: [tile index, canvas matrix, shade, drop].
function softIcon(layers,gl=false,H=gl?64:70){const tiles=[];let S=TILE_SIZE;for(const[i]of layers){const l=exactLevels(false,TILES[i],0);if(!l)return null;tiles.push(l[0]);S=Math.max(S,TILE_SIZES[i]);}
 // layers of different sizes (a pack with mixed sprite sizes) are sampled nearest at the largest
 layers.forEach(([i],k)=>{if(TILE_SIZES[i]!==S)tiles[k]=frameTile({width:TILE_SIZES[i],height:TILE_SIZES[i],data:tiles[k]},0,S);});
 if(!gl&&!tiles.some(hasTranslucent))return null;return pngDataUrl(encodePngStored(64,H,rasterIcon(64,H,layers.map(([,matrix,shade,drop],k)=>({tile:tiles[k],matrix,shade,drop,gl})),S))); }
function iconRaw(id,damage=0){syncCanvases();/* RenderBlocks.renderBlockAsItem: the dispenser draws its front as metadata 3, a piston as metadata 1 */if(blockForItem(id))damage=blockForItem(id)===DISPENSER||blockForItem(id)===DROPPER?3:1;if(flatBlockItem(id)===HOPPER_BLOCK)return HOPPER_ITEM_URL;/* BlockHopper.getItemIconName: the hopper item sprite in slots, not a cube (flat-block-items.js) */id=itemBlockId(id);const chest=chestIconTexture(id),key=id+':'+damage+(chest?':'+chest:'');if(icons.has(key))return icons.get(key);const c=document.createElement('canvas');c.width=64;c.height=70;const x=c.getContext('2d');x.imageSmoothingEnabled=false;
  // Chest family (render type 22): the executed ModelChest quads under the same matrix and GL edges (chest-item-model.js, chest-item-reference.json); drawChestIcon is the fallback before the PNG decodes.
  if(chest){const img=exact.get(chest);let url;if(img)url=pngDataUrl(encodePngStored(64,64,rasterQuads(64,64,chestIconQuads({data:img.data,w:img.width,h:img.height}),4)));else{drawChestIcon(x,images.get(chest));url=c.toDataURL();}icons.set(key,url);chestUrls.add(url);return url;}
  // RenderBlocks.renderBlockAsItem boxes (stairs, fence, gate, beacon, anvil, slabs, plates, buttons, carpet, trapdoor, the dragon egg, ... and the unit cube): the executed
  // item boxes under renderItemIntoGUI's matrix, rasterised with the GL's pixel-centre edges (icon-quads.js, item-render-reference.json). Sprite-like blocks follow below.
  if(!flatIcon(id)){const url=boxIcon(id,damage);if(url){icons.set(key,url);return url;}}
 if(flatIcon(id)){const i=blockTile(id,id===141?0:2,false,damage);{/* RenderItem.renderIcon: one textured quad, so GL pixel-centre edges like the box icons (no 4x4 anti-aliasing), in the sprite icons' 64x70 layout */const url=softIcon([[i,[58/16,0,0,58/16,3,5],0,0]],true,70);if(url){icons.set(key,url);return url;}}x.drawImage(canvas,...tileOrigin(i),TILE_SIZES[i],TILE_SIZES[i],3,5,58,58);}
  const url=c.toDataURL();icons.set(key,url);return url;
 }
 setIconResolver(icon);
 const names=()=>[...TILES.filter(n=>!CHEST_FACES[n]).map(n=>'blocks/'+n),...CHEST_ICON_TEXTURES,'blocks/grass_side_overlay','colormap/grass','colormap/foliage',...TILES.filter(n=>n.startsWith('leaves_')).map(n=>'blocks/'+n+'_opaque')];
 // Decode the same PNG for canvas icons and straight-alpha GPU pixels. A
 // selected pack or refresh must always go through the worker's individual URLs.
 async function loadTile(name,bundle){
  const encoded=bundle?.[name+'.png'];
  if(encoded){
   try{
    const img=new Image();
    img.src='data:image/png;base64,'+encoded;
    const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
    const [,pixels]=await Promise.all([img.decode(),name.startsWith('colormap/')?null:decodePng(bytes)]);
    return [img,pixels];
   }catch{ /* Recover a bad entry from its original URL. */ }
  }
  return [await image(name),await exactPng(name)];
 }
 async function populate(bundle){
  const nextExact=new Map();
  const next=await Promise.all(names().map(async name=>{
   const [img,pixels]=await loadTile(name,bundle);
   if(pixels)nextExact.set(name,pixels);
   return [name,name.startsWith('colormap/')?colormapSource(img,images.get(name),m=>console.warn(m)):img];
  }));
  images.clear();for(const[k,v]of next)images.set(k,v);
  exact.clear();for(const[k,v]of nextExact)exact.set(k,v);
  anims=new Map();shown.clear();redraw();await loadAnimations(bundle);
 }
 const ready=useDefaultAtlas?bootAssets().then(populate):populate();
 const reload=()=>populate();
 const api={texture,terrain,canvas,setMaxTextureSize(n){if(n>0&&n!==terrainLayoutState().maxSize&&setTerrainSizes(packSizes(),{maxSize:n,mip:mipLevels}))relayoutApply();},ready,reload,animate,setUploader(u){const old=uploader;uploader=u;return old;},icon,setBiome(value){biome=value;},get biome(){return biome;},get leavesOpaque(){return opaque;},setOpaqueLeaves(v){opaque=!!v;redraw();},setFiltering(levels,aniso,max=1){const a=Math.max(1,Math.min(aniso,max)),changed=levels!==mipLevels;mipLevels=levels;for(const t of[texture,terrain])if(t.anisotropy!==a){t.anisotropy=a;t.needsUpdate=true;}if(changed)redraw();}};
 return api;
}
