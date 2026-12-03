// b101 abilities101: the multiplayer client's PlayerCapabilities flags, taken straight from S39PacketPlayerAbilities.
// Natively (bytecode-read bjb.a(hk)): NetHandlerPlayClient.handlePlayerAbilities sets disableDamage (bit 1), isFlying (2), allowFlying (4), isCreativeMode (8), flySpeed and walkSpeed
// on the player's capabilities, whatever the client's own game mode is; flight toggling (EntityPlayerSP.onLivingUpdate: allowFlying) and damage immunity (EntityPlayer.attackEntityFrom:
// disableDamage) read those flags. `null` (single player, or before the first S39) keeps the old rule: the flags follow the creative game mode.
let flags = null;
let allowEdit = null; // b105 abilities105: PlayerCapabilities.allowEdit, written only by a game type (S01/S07/S2B), null = the mode rule
export function setAbilityFlags(m) {
  // b105 abilities105: S39 carries no allowEdit (hk writes four flag bits and two speeds), so a connected player's allowEdit survives it
  flags = m && typeof m === 'object' && typeof m.allowFlying === 'boolean' ? { disableDamage: m.invulnerable === true, flying: m.flying === true, allowFlying: m.allowFlying, creative: m.creative === true } : null;
  if (!flags) allowEdit = null;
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
  allowEdit = mode !== 'adventure'; // b105 abilities105: ahk.a(yw) ends with yw.e = !isAdventure()
  if (creative) { flags.allowFlying = true; flags.creative = true; flags.disableDamage = true; }
  else { flags.allowFlying = false; flags.creative = false; flags.disableDamage = false; flags.flying = false; }
}
// b104 abilities104: ContainerRepair / ContainerEnchantment and their screens (GuiRepair bey.b: "Too Expensive!", the red cost, the take check; GuiEnchantment bfq.a: the button level check) read
// thePlayer.capabilities.isCreativeMode (yw.d, bytecode-read), i.e. the S39 flag on a multiplayer client. `mode` is the game-mode getter; the result is the containers' `creative` option.
export const capabilityCreative = (mode) => () => isCreativeMode(!!mode());
// b105 abilities105 (bytecode-read bjb.a(hd) S01, bjb.a(hs) S07, bao.a(int), bje.a(yz), bje.a(ahk), ahk.a(yw)): a new EntityClientPlayerMP has fresh PlayerCapabilities (allowEdit true, the rest false).
// S01 builds the controller and the player, then ends with `playerController.setGameType(hd.e())`; S07 (any respawn, same dimension too) builds a new player in bao.a(int), runs
// `bje.a(yz)` (the OLD game type's configurePlayerCapabilities on the new player), and ends with `setGameType(hs.e())`. Both leave the capabilities the game type's rewrite of a fresh set:
// creative: allowFlying, isCreativeMode, disableDamage true; any other mode: false; isFlying false; allowEdit = not adventure. S39 follows S01 (it overrides the four flags, never allowEdit);
// the server's S39 precedes S07 (server-survival.respawn), so it only reached the old player and S07 wipes it.
export function gameTypeCapabilities(mode) {
  const creative = mode === 'creative';
  return { disableDamage: creative, flying: false, allowFlying: creative, creative };
}
export const gameTypeAllowsEdit = (mode) => mode !== 'adventure';
/** S01 then its S39 (`s39` may be undefined): the game type's fresh capabilities, then the packet's flags on top. */
export function joinGameType(mode, s39) {
  flags = gameTypeCapabilities(mode); allowEdit = gameTypeAllowsEdit(mode);
  if (s39) setAbilityFlags(s39);
}
/** S07: the new player's capabilities are the game type's rewrite of a fresh set; an S39 before it is gone with the old player. */
export function respawnGameType(mode) { flags = gameTypeCapabilities(mode); allowEdit = gameTypeAllowsEdit(mode); }
/** b106 abilities106: isFlying after an S39 on the multiplayer client. A same-dimension respawn's S39 (`respawn` set) reaches the old player; S07's new player starts with isFlying false
 * whatever the packet said (Bytecode-read bjb.a(hs): a new bjf, then setGameType), so only a plain S39 carries the flag. */
export const flyingFromS39 = (a) => a?.flying === true && !a?.respawn;
/** PlayerCapabilities.allowEdit as the client reads it (EntityPlayer.isCurrentToolAdventureModeExempt, canPlayerEdit): the stored flag, else the mode (`modeAllows`: not adventure). */
export const allowsEdit = (modeAllows) => (flags && allowEdit !== null ? allowEdit : !!modeAllows);
