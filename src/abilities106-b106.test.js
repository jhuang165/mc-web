// b106 abilities106: BlockDoublePlant.onBlockHarvested (ako.a, Bytecode-read) in breakPlayerBlock, and isFlying after a respawn's S39.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World, DOUBLE_PLANT } from './world.js';
import { Farming } from './farming.js';
import { Trees } from './trees.js';
import { Survival } from './survival.js';
import { ItemEntities } from './item-entities.js';
import { ExperienceOrbs } from './experience.js';
import { JavaRandom } from './java-random.js';
import { breakPlayerBlock } from './block-break-simulation.js';
import { flyingFromS39, respawnGameType, setAbilityFlags, isCreativeMode } from './ability-flags.js';

const X = 44, Y = 12, Z = 47;
function pair(mode, type = 0) {
  const world = new World('b106-double-plant');
  world.set(X, Y - 1, Z, 2, false, 0); world.set(X, Y, Z, DOUBLE_PLANT, false, type); world.set(X, Y + 1, Z, DOUBLE_PLANT, false, 8);
  const survival = new Survival({ slots: [] }, mode), items = new ItemEntities(() => 0.5);
  return { world, items, state: { world, survival, items, xpOrbs: new ExperienceOrbs([], () => 0.5), farming: new Farming(world), trees: new Trees(world, { random: new JavaRandom(9) }), heldTool: 0 } };
}
const brk = (t, dy) => breakPlayerBlock(t.state, [X, Y + dy, Z], { creative: t.state.survival.creative, random: () => 0.5 });

test('a Creative player breaking either half of a double plant removes both, with no drop', () => {
  for (const dy of [0, 1]) {
    const t = pair('creative');
    assert.ok(brk(t, dy));
    assert.equal(t.world.get(X, Y, Z), 0); assert.equal(t.world.get(X, Y + 1, Z), 0);
    assert.equal(t.items.items.length, 0);
  }
});

test('a Survival player breaking the top half destroys the lower half, which drops itself', () => {
  const t = pair('survival', 1);
  assert.ok(brk(t, 1));
  assert.equal(t.world.get(X, Y, Z), 0); assert.equal(t.world.get(X, Y + 1, Z), 0);
  assert.equal(t.items.items.length, 1);
  assert.equal(t.items.items[0].stack?.damage ?? t.items.items[0].damage, 1);
});

test('breaking the lower half in Survival drops once and takes the top half with it', () => {
  const t = pair('survival');
  assert.ok(brk(t, 0));
  assert.equal(t.world.get(X, Y + 1, Z), 0);
  assert.equal(t.items.items.length, 1);
});

test('double tallgrass dropped by its top half needs shears (nothing without)', () => {
  const t = pair('survival', 2);
  assert.ok(brk(t, 1));
  assert.equal(t.world.get(X, Y, Z), 0);
  assert.equal(t.items.items.length, 0);
});

test('a respawn S39 never leaves the player flying; a plain S39 does', () => {
  assert.equal(flyingFromS39({ flying: true }), true);
  assert.equal(flyingFromS39({ flying: true, respawn: { rain: false } }), false);
  assert.equal(flyingFromS39({ flying: false }), false);
  setAbilityFlags({ creative: true, flying: true, allowFlying: true, invulnerable: true });
  respawnGameType('survival');
  assert.equal(isCreativeMode(false), false);
});
