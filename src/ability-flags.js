// b101 abilities101: the multiplayer client's PlayerCapabilities flags, taken straight from S39PacketPlayerAbilities.
// Natively (bytecode-read bjb.a(hk)): NetHandlerPlayClient.handlePlayerAbilities sets disableDamage (bit 1), isFlying (2), allowFlying (4), isCreativeMode (8), flySpeed and walkSpeed
// on the player's capabilities, whatever the client's own game mode is; flight toggling (EntityPlayerSP.onLivingUpdate: allowFlying) and damage immunity (EntityPlayer.attackEntityFrom:
// disableDamage) read those flags. `null` (single player, or before the first S39) keeps the old rule: the flags follow the creative game mode.
let flags = null;
export function setAbilityFlags(m) {
  flags = m && typeof m === 'object' && typeof m.allowFlying === 'boolean' ? { disableDamage: m.invulnerable === true, flying: m.flying === true, allowFlying: m.allowFlying, creative: m.creative === true } : null;
}
export const abilityFlags = () => flags;
export const allowsFlight = (creativeMode) => (flags ? flags.allowFlying : !!creativeMode);
export const disablesDamage = (creativeMode) => (flags ? flags.disableDamage : !!creativeMode);
export const isCreativeMode = (creativeMode) => (flags ? flags.creative : !!creativeMode); // b102 abilities102: capabilities.isCreativeMode as the client reads it (bao.ao middle-click pick, bao.Y), from S39
// Batch 103 abilities103: which source each creative-dependent client rule reads (bytecode-read, jar 1.7.10).
//  capabilities (S39 flags): isCreativeMode (yw.d): item stack rules (ItemBucket abo, ItemBoat abj, ItemEgg ack, ItemSnowball adi, ItemEnderPearl aco, ItemExpBottle aed/acp, ItemPotion adp, ItemBow abm,
//    ItemLilyPad aej, ItemMonsterPlacer aee, ItemFireball acq, ItemDye acj, fireworks acs), GuiRepair bey / GuiEnchantment bfq cost text, middle-click pick (bao.ao), music (bao.Y: isCreativeMode && allowFlying);
//    disableDamage (yw.a): EntityPlayer.canEat (yz.g(boolean)) and damage; allowFlying: flight and music.
//  game mode (PlayerControllerMP.currentGameType, bje.k): GuiInventory/GuiContainerCreative screen choice (bfu.e / bfl.e), hunger and armour HUD (bje.b / f: survival or adventure), block reach 5.0 / 4.5 (bje.d),
//    entity reach 6.0 / 3.0 (bje.i, blt), instant break and the 5-tick hit delay (bje.c, bje.a), the stack restore of a block click (bje.a(yz,ahb,add,...)), creative slot and drop packets (bje.a(add,int), bje.a(add)).
//  allowEdit (yw.e) is not in S39: only ahk.a(yw), run by every PlayerControllerMP.setGameType, writes it (not adventure).
// PlayerControllerMP.setGameType (bje.a(ahk), run by S01, S07 and S2B reason 3) calls ahk.a(yw): creative sets allowFlying, isCreativeMode and disableDamage true; any other mode clears all three and isFlying,
// whatever the last S39 said. `applyGameType` does that to the stored flags (no-op without a connection).
export function applyGameType(mode) {
  if (!flags) return;
  const creative = mode === 'creative';
  if (creative) { flags.allowFlying = true; flags.creative = true; flags.disableDamage = true; }
  else { flags.allowFlying = false; flags.creative = false; flags.disableDamage = false; flags.flying = false; }
}
// b104 abilities104: ContainerRepair / ContainerEnchantment and their screens (GuiRepair bey.b: "Too Expensive!", the red cost, the take check; GuiEnchantment bfq.a: the button level check) read
// thePlayer.capabilities.isCreativeMode (yw.d, bytecode-read), i.e. the S39 flag on a multiplayer client. `mode` is the game-mode getter; the result is the containers' `creative` option.
export const capabilityCreative = (mode) => () => isCreativeMode(!!mode());
