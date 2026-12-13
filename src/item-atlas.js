// The item atlas (TextureMap type 1, textures/atlas/items.png) and the block atlas cells that items draw from (TextureMap type 0, ItemBlock icons with getSpriteNumber() 0:
// flowers, torch, web, bars, saplings, levers ...): the port's flat item sprites are cells of a 256 x 256 (items) or 512 x 256 (blocks) canvas texture laid out by the
// executed 1.7.10 Stitcher (item-atlas-layout.js / atlas-layout.js, public/research/stitcher-reference.json via tools/verify-stitcher.mjs), and every sprite samples it
// through the TextureAtlasSprite uv with the 0.01 px inset (initSprite: getMinU/getMaxU/getMinV/getMaxV, float32), the way the held 2D item, the dropped sprite and the item
// frame draw it natively. Natively an item whose sprite number is 0 binds the block atlas; here a /media/1.7.10/blocks/<name>.png url takes a cell of the blocks sheet
// (tinted inventory tiles such as grass or leaves keep their own data urls: natively the tint is a vertex colour, here it is baked).
//
// Each sprite is a three.js Texture that shares the sheet's Source (so the sheet uploads once) and carries `userData.st` = (scaleU, scaleV, offsetU, offsetV): the native sprite
// uv in three's texture space (v up). Materials that sample sprites (entityMaterial, glintMesh, the projectile's worldMaterial uvTransform) apply it to the geometry's 0..1
// uv, because ShaderMaterials ignore Texture.matrix; they hold this very vector, so a re-stitch moves every user. Sprites that are not in a layout (potion composites, baked tints,
// skulls) keep their own textures and an identity transform.
//
// Resource packs with higher resolution: a sheet starts on the native layout (all sprites at the vanilla sizes). When a sprite image turns out to have another size, the sheet
// is stitched again with the sizes seen so far (unseen sprites keep their vanilla size) by the ported Stitcher (stitcher.js: largest first, power-of-two growth) and every sprite
// is drawn at its own size, 1:1, not scaled to a 16 px cell. Not modelled: item mip levels (none natively), the 1.8 interpolate flag, and exact Anaglyph conversion of translucent texels (the canvas is read back at upload, see anaglyph.js).
import * as THREE from "three";
import { NATIVE_ITEM_SPRITES, NATIVE_ITEM_ATLAS_WIDTH, NATIVE_ITEM_ATLAS_HEIGHT } from "./item-atlas-layout.js";
import { NATIVE_BLOCK_SPRITES, NATIVE_ATLAS_WIDTH, NATIVE_ATLAS_HEIGHT } from "./atlas-layout.js";
import { stitch } from "./stitcher.js";
import { decodePng } from "./png-decode.js";
import { onResourcesRefreshed } from "./resource-refresh.js";
import { versioned, unversioned } from "./media-version.js";
import { tileByName, TILE_ORIGINS, TILE_SIZES, ATLAS_WIDTH, ATLAS_HEIGHT, spriteUv, onTerrainRelayout } from "./block-textures.js";

const F = Math.fround, INSET = 0.009999999776482582;
const KINDS = {
  items: { prefix: "/media/1.7.10/items/", native: NATIVE_ITEM_SPRITES, width: NATIVE_ITEM_ATLAS_WIDTH, height: NATIVE_ITEM_ATLAS_HEIGHT },
  blocks: { prefix: "/media/1.7.10/blocks/", native: NATIVE_BLOCK_SPRITES, width: NATIVE_ATLAS_WIDTH, height: NATIVE_ATLAS_HEIGHT },
};
// The layout of a sheet: Map name -> [x, y, w, h] and the atlas size. `known` maps sprite name -> [w, h] of the sprites whose pack image was seen; every other sprite keeps its
// vanilla size. With no size differing from vanilla this is the executed layout itself (the ported Stitcher gives the same result, stitcher-b64.test.js), otherwise it is stitched again.
export function sheetLayout(kind, known = new Map()) {
  const k = KINDS[kind], cells = new Map();
  let same = true;
  for (const [name, [w, h]] of known) { const n = k.native[name]; if (!n || n[2] !== w || n[2] !== h) same = false; }
  if (same) {
    for (const [name, [x, y, size]] of Object.entries(k.native)) cells.set(name, [x, y, size, size]);
    return { width: k.width, height: k.height, cells, hd: false };
  }
  const out = stitch(Object.entries(k.native).map(([name, [, , size]]) => { const [w, h] = known.get(name) ?? [size, size]; return { name, width: w, height: h }; }));
  for (const s of out.sprites) cells.set(s.name, [s.x, s.y, s.w, s.h]);
  return { width: out.width, height: out.height, cells, hd: true };
}
// TextureAtlasSprite.initSprite's uv of a cell (v down, as the native getMinV/getMaxV return it), float32 like the original. `cell` = [x, y, w, h], `atlas` = { width, height }.
export function spriteUvOf(cell, atlas) {
  const [x, y, w, h] = cell, iu = F(INSET / atlas.width), iv = F(INSET / atlas.height);
  return {
    minU: F(F(F(x) / F(atlas.width)) + iu), maxU: F(F(F(x + w) / F(atlas.width)) - iu),
    minV: F(F(F(y) / F(atlas.height)) + iv), maxV: F(F(F(y + h) / F(atlas.height)) - iv),
  };
}
// uv transform of three's flipped textures for a uv rectangle: texture uv (u, v) in 0..1 -> (u * sx + ox, v * sy + oy).
const transformOf = ({ minU, maxU, minV, maxV }) => [maxU - minU, maxV - minV, minU, 1 - maxV];

function spriteName(kind, url) {
  const prefix = KINDS[kind].prefix;
  if (typeof url !== "string" || !url.startsWith(prefix)) return null;
  const rest = unversioned(url).slice(prefix.length);
  if (!rest.endsWith(".png")) return null;
  const name = rest.slice(0, -4);
  return Object.hasOwn(KINDS[kind].native, name) ? name : null;
}
// The sprite name of an item texture url (a /media items png that the Stitcher laid out), or null.
export const itemSpriteName = (url) => spriteName("items", url);
// The sprite name of a block texture url that is a cell of the block atlas, or null.
export const blockSpriteName = (url) => spriteName("blocks", url);
// The uv of a sprite in the sheet as it is laid out now (the vanilla layout until a pack with other sprite sizes is seen).
export function itemSpriteUv(name) { return sheetUv("items", name); }
export function blockSpriteUv(name) { return sheetUv("blocks", name); }
function sheetUv(kind, name) {
  if (kind === "blocks" && terrainTile(name) >= 0) { const i = terrainTile(name), [x, y] = TILE_ORIGINS[i]; return spriteUv(x, y, TILE_SIZES[i], TILE_SIZES[i], ATLAS_WIDTH, ATLAS_HEIGHT); }
  const a = sheets[kind], l = a ? a.layout : sheetLayout(kind); return spriteUvOf(l.cells.get(name), l);
}
// The same rectangle as a uv transform of three's flipped textures.
export function itemSpriteTransform(name) { return transformOf(itemSpriteUv(name)); }
export function blockSpriteTransform(name) { return transformOf(blockSpriteUv(name)); }

// One blocks map (batch 66): natively the item renderer reads the same TextureMap of blocks (TextureMap.locationBlocksTexture) as the chunks. Once the scene binds its terrain atlas
// (bindTerrainAtlas, scene.js), a block sprite takes its cell from that atlas as laid out by terrain-layout.js (block-textures.js tileRect / TILE_ORIGINS), HD sizes included, and its
// texture is a sibling of the terrain DataTexture that shares its Source (one upload) and mirrors its filters and mip levels. The grey `terrain` atlas is the right one: tints are
// the item pass colour (item-passes.js). Without a bound atlas (tests, no DOM) the sheet below stitches its own blocks cells as before.
let terrainAtlas = null, terrainSubscribed = false;
const terrainEntries = new Map();
const terrainTile = (name) => (terrainAtlas ? tileByName(name) : -1);
const MIRRORED = ["mipmaps", "minFilter", "magFilter", "anisotropy", "generateMipmaps", "flipY", "format", "type", "unpackAlignment", "colorSpace"];
function terrainSt(name) { const i = tileByName(name), [x, y] = TILE_ORIGINS[i], S = TILE_SIZES[i], u = spriteUv(x, y, S, S, ATLAS_WIDTH, ATLAS_HEIGHT); return transformOf(u); }
function terrainSibling(name) {
  const tex = new THREE.DataTexture(null, 1, 1);
  tex.source = terrainAtlas.terrain.source;
  for (const k of MIRRORED) Object.defineProperty(tex, k, { get: () => terrainAtlas.terrain[k], set() {}, configurable: true });
  tex.userData.st = new THREE.Vector4(...terrainSt(name));
  tex.userData.itemSprite = name;
  tex.userData.terrainSibling = true;
  tex.needsUpdate = true;
  terrainEntries.set(name, tex);
  return tex;
}
// Called by the scene with its createBlockAtlas() result. Rebinding (a second scene) moves the siblings to the new atlas.
export function bindTerrainAtlas(atlas) {
  const previous = terrainAtlas;
  terrainAtlas = atlas;
  if (!terrainSubscribed) {
    terrainSubscribed = true;
    onTerrainRelayout(() => { for (const [name, tex] of terrainEntries) tex.userData.st.set(...terrainSt(name)); });
  }
  if (previous && previous !== atlas) for (const tex of terrainEntries.values()) { tex.source = atlas.terrain.source; tex.needsUpdate = true; }
  // The terrain texture is disposed when the atlas is resized or its mip chain changes (immutable GL storage): the siblings share its GL texture, so they go with it.
  atlas.terrain.addEventListener("dispose", () => { for (const tex of terrainEntries.values()) tex.dispose(); });
}
export const terrainSiblingCount = () => terrainEntries.size;
export const isTerrainSprite = (tex) => !!tex?.userData?.terrainSibling;

const sheets = { items: null, blocks: null };
function getSheet(kind) {
  if (sheets[kind]) return sheets[kind];
  // b75 skintex75: the sheet is a DataTexture of straight-alpha pixels (decoded PNG bytes copied into the cells), not a 2D canvas, which would premultiply translucent texels.
  const layout = sheetLayout(kind), pixels = new Uint8Array(layout.width * layout.height * 4);
  const texture = new THREE.DataTexture(pixels, layout.width, layout.height, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.flipY = true; texture.premultiplyAlpha = false; texture.unpackAlignment = 4; texture.generateMipmaps = false;
  texture.magFilter = texture.minFilter = THREE.NearestFilter; texture.needsUpdate = true;
  return (sheets[kind] = { kind, pixels, texture, layout, known: new Map(), entries: new Map(), generation: 0 });
}
// e.img is a source { naturalWidth, naturalHeight, data }: data = RGBA straight-alpha bytes of the whole strip (png-decode.js, or a canvas read back when the decoder refused the file).
export function drawEntry(a, e) {
  if (!e.img) return;
  const cell = a.layout.cells.get(e.name), src = e.img, w = src.naturalWidth, h = Math.min(src.naturalHeight, w), W = a.layout.width;
  const f = Math.min(e.frame, Math.max(0, Math.floor(src.naturalHeight / w) - 1)); // frame `e.frame` of an animation strip (0 unless TextureClock / TextureCompass set it)
  const cw = Math.min(cell[2], w), ch = Math.min(cell[3], h);
  for (let y = 0; y < cell[3]; y++) a.pixels.fill(0, ((cell[1] + y) * W + cell[0]) * 4, ((cell[1] + y) * W + cell[0] + cell[2]) * 4);
  for (let y = 0; y < ch; y++) a.pixels.set(src.data.subarray(((f * w + y) * w) * 4, ((f * w + y) * w + cw) * 4), ((cell[1] + y) * W + cell[0]) * 4);
}
function refreshGpu(a, resized) {
  if (resized) { a.texture.dispose(); for (const e of a.entries.values()) e.tex.dispose(); }
  a.texture.needsUpdate = true;
  for (const e of a.entries.values()) e.tex.needsUpdate = true; // sibling textures re-enter the upload path; the shared Source uploads once
}
function applyUv(a, e) { e.tex.userData.st.set(...transformOf(spriteUvOf(a.layout.cells.get(e.name), a.layout))); }
// Stitch again with the sprite sizes seen so far, resize the canvas and redraw every requested sprite; the sprites' uv vectors are updated in place.
function relayout(a) {
  let layout;
  try { layout = sheetLayout(a.kind, a.known); } catch (err) { console.warn(a.kind + " atlas: " + err.message); return false; }
  a.layout = layout;
  a.pixels = new Uint8Array(layout.width * layout.height * 4);
  a.texture.image = { data: a.pixels, width: layout.width, height: layout.height }; // the siblings share this Source
  for (const e of a.entries.values()) { applyUv(a, e); drawEntry(a, e); }
  refreshGpu(a, true);
  return true;
}
function setImage(a, e, img) {
  e.img = img;
  const w = img.naturalWidth, h = Math.min(img.naturalHeight, w), cell = a.layout.cells.get(e.name), native = KINDS[a.kind].native[e.name];
  if (!w) return;
  if (w === native[2] && h === native[2]) a.known.delete(e.name); else a.known.set(e.name, [w, h]);
  if (cell[2] !== w || cell[3] !== h) { if (relayout(a)) return; }
  drawEntry(a, e); refreshGpu(a, false);
}
// A strip as a straight-alpha source: PNG bytes decoded without a canvas; null when the decoder refuses them (the Image path below is the fallback).
async function decodedSource(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const png = await decodePng(new Uint8Array(await r.arrayBuffer()));
    return { naturalWidth: png.width, naturalHeight: png.height, data: png.data };
  } catch { return null; }
}
function canvasSource(img) {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  return { naturalWidth: c.width, naturalHeight: c.height, data: g.getImageData(0, 0, c.width, c.height).data };
}
async function request(a, e, gen) {
  const url = versioned(KINDS[a.kind].prefix + e.name + ".png", gen);
  let src = await decodedSource(url);
  if (!src) src = await new Promise((resolve) => { // fallback: the browser's decoder through a canvas (premultiplied round trip)
    const img = new Image();
    img.onload = () => { try { resolve(canvasSource(img)); } catch { resolve(null); } };
    img.onerror = () => resolve(null);
    img.src = url;
  });
  if (src && a.generation <= gen) setImage(a, e, src);
}
function sheetTexture(kind, name) {
  if (kind === "blocks" && terrainTile(name) >= 0) return terrainEntries.get(name) ?? terrainSibling(name);
  if (typeof globalThis.document?.createElement !== "function") return null; // tests may stub a partial document
  const a = getSheet(kind);
  let e = a.entries.get(name);
  if (!e) {
    // The shared source is { data, width, height }. A plain Texture would
    // select WebGL's DOM-image overload and fail when this sprite is drawn.
    const tex = new THREE.DataTexture(null, 1, 1);
    tex.flipY = a.texture.flipY;
    tex.unpackAlignment = a.texture.unpackAlignment;
    tex.source = a.texture.source;
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.userData.st = new THREE.Vector4(...transformOf(spriteUvOf(a.layout.cells.get(name), a.layout)));
    tex.userData.itemSprite = name;
    tex.needsUpdate = true;
    e = { name, tex, img: null, frame: kind === "items" ? pendingFrames.get(name) ?? 0 : 0 };
    a.entries.set(name, e);
    request(a, e, a.generation);
  }
  return e.tex;
}
// The sprite texture of an item url that the Stitcher laid out (the item atlas, or a block atlas cell for a /media blocks png), or null (not laid out, or no DOM: tests).
export function itemAtlasTexture(url) {
  if (frameUrlResolver) url = frameUrlResolver(url) ?? url; // a cut frame of a pack-animated sprite (item-animation.js) is the sprite's own cell, which shows the current frame
  const item = itemSpriteName(url);
  if (item) return sheetTexture("items", item);
  const block = blockSpriteName(url);
  return block ? sheetTexture("blocks", block) : null;
}
// TextureClock / TextureCompass: the sprite's cell shows strip frame `frame` (the native sprite uploads the current frame's pixels into its atlas cell every tick, so every
// view of the item shows the same frame). No effect without a DOM or before the sprite is requested; a later request starts at the frame set here.
export function setItemAtlasFrame(name, frame) {
  const a = sheets.items, e = a?.entries.get(name);
  if (!e) { pendingFrames.set(name, frame); return; }
  if (e.frame === frame) return;
  e.frame = frame;
  if (e.img) { drawEntry(a, e); refreshGpu(a, false); }
}
const pendingFrames = new Map();
// item-animation.js registers how a cut frame url (a data url) maps back to its sprite url; the atlas cell then follows setItemAtlasFrame for every item sprite with a pack .mcmeta
// strip (TextureAtlasSprite.updateAnimation runs for every sprite of the items TextureMap in 1.7.10, not only the clock and compass).
let frameUrlResolver = null;
export function setFrameUrlResolver(fn) { frameUrlResolver = fn; }
// Resource pack change (also the Anaglyph toggle): every sprite image is read again and the sheets redrawn (and stitched again when the sprite sizes changed) and re-uploaded.
onResourcesRefreshed(async (gen) => {
  await Promise.all(Object.values(sheets).filter(Boolean).map(async (a) => {
    a.generation = gen;
    await Promise.all([...a.entries.values()].map((e) => request(a, e, gen)));
    refreshGpu(a, false);
  }));
});
