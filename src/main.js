import { refreshResources, onResourcesRefreshed } from "./resource-refresh.js"; // first: registers every pack-dependent texture as it loads
import { pickupSize } from "./sleeper-eye.js"; // b105 credit105
import { cartInventoryAt } from "./cart-inventory.js";
import { heldLightCell } from "./held-light.js";
import { isStemCake, popDrops } from './stems-cake.js';
import { maxHealthOf } from "./mob-riding.js";
import { applyDismount } from "./multiplayer/client-dismount.js";
import { hasVoidParticles } from "./void-fog.js";
import { StreamStorage } from './streaming-storage.js';
import { isColoredBlock, carpetNeighbourChange, coloredPickDamage, COLORED_ITEM_OFFSET, CARPET } from './colored-blocks.js';
import { ContainerResidency } from './container-residency.js';
import { acquireWorldWriter } from './world-lock.js';
import { readWorldShelf, writeWorldShelf, deleteStoredWorld, readChunkEdits, readRuntimeState, chunkRecords, writeBaseColumns, readBaseColumns, listBaseColumns } from './world-storage.js';
import {PopulationBlocks} from './population-blocks.js';
import {hasSavedStructures as hasSavedPopulation} from './structure-simulation.js';
import {restorePopulation,restorePopulationColumns} from './population-runtime.js';
import {setPopulationBlockMapper} from './population-world.js';
import {isJavaLandscape, streamedWorldType, javaSeed} from "./java-world.js";
import { particleSetting } from "./particle-settings.js";
import "./style.css";
import "./minecraft-ui.css";
import "./container-ui.css";
import "./menu-screens.css";
import { Gui, textHtml } from "./menu-ui.js";
import { createMenus } from "./menus.js";
import { SpCapeStore, applyLocalCape, capeTexture, chooseCapeFile } from "./sp-cape.js"; // b72 spcapes
import { SpSkinStore, applyLocalSkin, skinTexture, chooseSkinFile } from "./sp-skin.js"; // b73 skins73
import { commandBlockScreen } from "./command-block-screen.js";
import { folderName, LANG, t as langT } from "./menu-screens.js";
import { initResourcePacks } from "./resource-packs.js";
import { worldDifficulty, deleteWorldStorage, HARDCORE_KICK } from "./hardcore.js";
import { importSaveFolder, entriesFromFileList, entriesFromDirectoryHandle, indexSave } from "./save-folder-import.js";
import { importWholeSave, regionFiles } from "./whole-save-import.js";
import { canGoEndless, endlessCopy } from "./endless-world.js";
import {guiScale,durabilityBar,tooltipLines,anvilName,anvilCost,pendingContainerStacks,withGlint,itemTint} from "./gui.js";
import { stackHasEffect } from "./armor-enchantments.js";
import { ITEM_SPAWN_EGG, ITEM_EXP_BOTTLE, spawnEggIconHtml } from "./spawn-eggs.js";
import { spawnEggMob } from "./spawn-egg-use.js";
import { isThrowable } from "./player-throw-simulation.js";
import { ITEM_POTION, itemPasses, itemPassColor } from "./item-passes.js";
import {AnvilContainer,nativeStackToLive} from './anvil-container.js';
import {EnchantingContainer} from './enchanting-container.js';
import {MerchantContainer,merchantDecorationsHtml,offerItemAt} from './merchant-ui.js';
import {villagerInteract,villagerClearCustomer,villagerOffers,villagerUseRecipe,villagerHover} from './villager.js';
import {withinEnchantReach} from './enchanting-table.js';
import {damagedAnvilMetadata,ANVIL_DAMAGE_CHANCE} from './anvil.js';
import {treePickDamage} from './wood-types.js';
import { rawIconDamage } from './raw-damage.js'; // b108 entnbt108
import { migrateSettings, renderDistanceBlocks, SOUND_CATEGORIES, soundLevel, CHAT_SETTING_DEFAULTS } from "./settings.js";
import { MouseLook, setAngles } from "./mouse-look.js";
import * as THREE from "three";
import {
  World,
  HEIGHT,
  BLOCKS,
  PHYSICS,
  hashSeed,
  collides,
  raycast,
  WOOL,
  isLiquid,
  DYE,
  RED_FLOWER,
  YELLOW_FLOWER,
  isFlower,
  isCrop,
  SNOW_LAYER,
  SAPLING,
  WEB,
  ICE,
  WATER,
  snowSelectionHeight,
  FIRE,
  LAVA,
  LADDER,
  TNT,
  SAND,
  CACTUS,
  REEDS,
  ANVIL,
  ENCHANTING_TABLE,
  WOODEN_DOOR,
  IRON_DOOR,
  BED,
  PUMPKIN,
  JACK_O_LANTERN,
  normalCube as isNormalCube,
  selectionBounds,
} from "./world.js";
import { Plants, REEDS_ITEM, REED_BOUNDS, CACTUS_SELECTION } from "./plants.js";
import { FallingBlocks } from "./falling.js";
import { ForeignTicks, attachTickTree } from "./tile-ticks.js";
import { ladderBounds, ladderSupported, isOnLadder } from "./ladders.js";
import { stepBlock } from "./step-block.js"; // b71 steps71
import { snowFalls } from "./snow.js";
import { flowerCanStay, JRandom } from "./flowers.js";
import { Trees } from "./trees.js";
import { VoxelScene } from "./scene.js";
import { PLAYER_PICKUP_LIFT, MOB_PICKUP_LIFT } from "./drop-renderer.js"; // b80 mpcmd80: EntityPickupFX end point (a mob collector is 0.5 below its feet)
import { SoundBank } from "./audio.js";
import { randomSuperSecretEvent, SUPER_SECRET_SOUND } from "./post-shaders.js";
import { breakSound, placeSound, hitSound, footstepSound, placesSilently } from "./block-sounds.js";
import { Weather, isWet, canLightningStrikeAt, simulationKey } from "./weather.js";
import { tickWeatherSimulation } from "./weather-simulation.js";
import { RemoteLightning } from "./multiplayer/client-lightning.js"; // b66 mplightning
import { isBlockSound } from "./multiplayer/server-place-sound.js"; // b74 mpsounds74: S29 block place sounds
import { PlayerAnimation, SWING_SECONDS } from "./animation.js";
import { showsPumpkinBlur } from "./wearable-heads.js";
import { PlayerBody, PlayerRenderer, STEVE_URL, nextView, thirdPersonCamera, playerShadowCaster, sleeperShadowCaster } from "./player-renderer.js";
import { FirstPerson, itemTexture, setCompassTextureFrame } from "./first-person.js";
import { ITEM_COMPASS, COMPASS_FRAMES, COMPASS_STRIP, compassAngle, createCompass, tickCompass, setCompassWorld } from "./compass.js";
import { compassFrameCount, spriteEpoch } from "./sprite-frames.js";
import { InventoryPlayerView, PAPERDOLL_LAYOUTS } from "./inventory-player.js";
import { HorsePreviewView, HORSE_PREVIEW_LAYOUT } from "./horse-preview.js";
import {Experience,ExperienceOrbs,smeltExperience,xpBarFill,xpBarCap} from "./experience.js";
import {ExperienceRenderer} from "./experience-renderer.js";
import {plantedBlock,cropItem} from './crops.js';
import { NetherLive } from './nether-portal-live.js'; // nether portal lighting/removal and nether wart
import {Farming,cropDrops,farmNeighbourChange} from "./farming.js";
import { washStacks, burnStacks } from "./fluid-wash.js";
import { plantDropDamage, plantPick } from "./plant-damage.js"; // b82 pots82; b83 plants83 plantPick
import { meterPercent } from "./mining-crack.js"; // b82 pots82
import { spActiveChunkSource } from "./sp-active-chunks.js"; // b69 spfarming
import { spGateConfig } from "./sp-chunk-gate.js"; // b94 spcopy94
import { EntityWorld, ENTITY_TYPES, HOSTILE, heldAttackDamage, pushBox, setEntityBoxes } from "./entities.js";
import { wakeSavedSleeper, mobInBox, BedSleep, BED_DIR, BED_TEXT, Beds, activateBed, bedRespawnPosition, nextMorning, verifyRespawn } from "./bed.js";
import { showChatLine, PLAYER_NAME } from "./death-messages.js";
import { clientWake, clientSleepTick, sleepText } from "./multiplayer/client-sleep.js"; // b66 mpsleep
import { deathComponent, chatTextComponent, senderComponent } from "./team-names.js";
import { ChatUi, printChat, chat } from "./chat-ui.js";
import { spTabComplete } from "./sp-tabcomplete.js"; // b70 sptab70
import { translation, fontWidth } from "./chat-component.js";
import { lookupStat, statComponent, statHover, profilerTick } from "./commands-extra.js";
import { achievementComponent } from "./chat-multi.js";
import { chatDisplay } from "./server-broadcast.js";
import { applyPlayerOp } from "./player-op.js";
import { Profiler } from "./profiler.js";
import { HitboxRenderer, collectHitboxes, crashStep, crashReport, showCrashReport, KEY_C, KEY_F3, KEY_B, KEY_S, KEY_T } from "./debug-keys.js";
import { DebugOverlay, selectSection, nativeYaw, readMemory, rendererStats, entityStats, columnStats, heightValue, floorD } from "./debug-overlay.js";
import { parseJsonNbt } from "./json-nbt.js";
import { itemStackFromNbt } from "./region-import.js";
import { breakSoundPitch } from "./mob-equipment.js";
import { NBT } from "./nbt.js";
import { chatCanOpen } from "./chat.js";
import { PlayerListUi, playerListVisible } from "./player-list.js";
import { takeScreenshot, downloadBlob } from "./screenshot.js";
import { composeWithDom } from "./screenshot-compose.js";
import { Achievements, BY_ID as BY_ACHIEVEMENT } from "./achievements.js";
import { AchievementToast } from "./achievements-ui.js";
import { Stats } from "./stats.js";
import { Scoreboard, scoreboardToJSON, scoreboardFromJSON } from "./scoreboard.js";
import { ScoreboardLive, SidebarUi } from "./scoreboard-live.js";
import { createClientScoreboard, applyScoreboardMessage } from "./multiplayer/client-scoreboard.js"; // b64 mpscoreboard
import { applyStatsMessage } from "./multiplayer/client-stats.js";
import { StatsLive, watchMobStats, watchDrops, addFallStat } from "./stats-live.js";
import { watchMobs, craftedAchievement, smeltedAchievement, pickedAchievement, pigFall } from "./achievements-live.js";
import { keyName as inventoryKeyName } from "./menu-screens.js";
import { BINDINGS, KeyBindings, HeldKeys, HOTBAR, lwjglCode, mouseCode, storedKeyCodes, keyDisplayString } from "./keybindings.js";
import { writeOptionsTxt, applyOptionsTxt } from "./options-txt.js";
import { FrameLimiter, limitFramerate } from "./frame-limit.js";
import { createCommandRunner, tr } from "./commands.js";
import { runCommandCart } from "./command-cart.js";
import { LanSession, LAN_NOTICE } from "./lan.js";
import { DedicatedClient, restoreReplica } from "./multiplayer/client.js";
import { mountSeat } from "./multiplayer/client-ride-seat.js"; // b77 mpvelocity77
import { ownVelocity } from "./multiplayer/server-velocity.js"; // b77 mpvelocity77
import { RemotePlayers } from "./multiplayer/presence.js";
import { pickPlayer } from "./multiplayer/server-pvp.js"; // b63 mppvp: the client's aim at another player (C02 attack)
import { RemoteMobs, isMobSound } from "./multiplayer/remote-mobs.js";
import { dropTilesIn } from "./multiplayer/client-tiles.js"; // b73 streamfix73
import { ClientPistons } from "./multiplayer/client-pistons.js"; // b66 mppistons
import { applySpawnerDelay } from "./multiplayer/client-spawners.js"; // b65 mpspawners2
import { predictAnimalUse } from "./multiplayer/animal-use.js"; // b61
import { RemoteVehicles, riderPacket } from "./multiplayer/remote-vehicles.js"; // b61 mpvehicles; b86 seat86: riderPacket (C0C)
import { RemoteDispense } from "./multiplayer/client-dispense.js";
import { S27ClientBlocks, clientBallFx, ballWet, ballWater } from "./multiplayer/client-explosion.js"; // b80 mpfx80
import { multiplayerScreen, profileScreen } from "./multiplayer/screen.js";
import { serverListScreen, ServerList, disconnectedScreen, disconnectHeading } from "./multiplayer/server-list-gui.js"; // b68 mpping
import { skinCanvas } from "./skin.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";
import { applyHealthMessage } from "./multiplayer/server-survival.js";
import { applyHurtMessage, applyEffectMessage, applyEffectEnd, tickClientHealth } from "./multiplayer/client-health.js"; // b60
import { inventoryFields, applySlots, pickupFit } from "./multiplayer/server-items.js";
import { createCommandHost, ruleOn } from "./command-host.js";
import { replayPlayerCommands } from "./away-commands.js";
import { gameRule, setGameRuleSource } from "./game-rules.js";
import { adventureExempt } from "./adventure.js";
import { SHADOWS, vehicleShadowCasters } from "./shadows.js";
import { isSlimeLike, slimeHeight } from "./slime.js";
import { MobRenderer } from "./mob-renderer.js";
import { ChestRenderer } from "./chest-renderer.js";
import { awayTimeShift } from "./away-time-shift.js";
import { CHEST, settleFacing, adoptChest, migrateChestFacing, chestPair, tickLid } from "./chest.js";
import { isChestBlock, ENDER_CHEST, newEnderTile, enderDisplayParticles } from "./chest-blocks.js";
import { DISPENSER, DROPPER, PISTON_HEAD, isDispenserPiston, itemForBlock, headBaseId } from "./dispenser-piston.js";
import { DispenserContainer, DISPENSER_TITLE } from "./dispenser-container.js";
import { replaceableCell, netherFizz, equipArmor } from "./sp-dispense76.js";
import { HopperContainer, Hoppers, HOPPER, hopperActive } from "./hopper.js";
import { Survival, ITEMS, burnTime, gameModeOf } from "./survival.js";
import { stackName } from "./item-names.js";
import { containerTitle } from "./container-names.js";
import { namedTitle, pruneTableNames } from "./tile-names.js";
import { ContainerScreen, makeStack, copyStack } from "./inventory.js";
import { CreativeScreen, CREATIVE_TABS, SEARCH, SURVIVAL_TAB, tabArea, itemTab, GUI_WIDTH } from "./creative.js";
import { ItemEntities } from "./item-entities.js";
import { Projectiles, mobTargets, thrownHit, forgetOwnerBodies, saveTntPlacer, loadTntPlacer, giveStashDeathBody } from "./projectiles.js";
import { EyesOfEnder, spawnEyeShatter, spawnEyeTrail } from "./eye-of-ender-live.js";
import { MapsClock } from "./maps-clock-live.js";
import { ITEM_FILLED_MAP, mapStore } from "./maps.js";
import { FireworkRockets, dispenseFirework, setRocketEntityBoxes } from "./fireworks-live.js";
import { ITEM_FIREWORK_STAR } from "./fireworks.js"; // b82 entities82: the star icon's two passes
import { FireworkParticles } from "./firework-particles.js";
import { EndPortalRenderer } from "./end-portal-renderer.js";
import { BEACON, Beacons, validPrimary, validSecondary } from "./pyramid.js";
import { tickBeacons } from "./pyramid-live.js";
import { BeaconRenderer } from "./pyramid-renderer.js";
import { BeaconContainer } from "./pyramid-container.js";
import { beaconDecorationsHtml, beaconUiHtml, beaconTooltip } from "./pyramid-gui.js";
import { slotAt, slotDrawOps, slotDrawHtml, merchantArrowDraw, anvilDecorationsHtml, refreshAnvil, enchantDecorationsHtml, refreshEnchantOptions } from "./container-widgets.js";
import { Fishing } from "./fishing-simulation.js";
import { FISHING_ROD, rodState } from "./fishing-content.js";
import { liveFishStack } from "./fishing-loot.js";
import { applyCritFx } from "./multiplayer/client-crit-fx.js"; // b73 particles73
import { RemoteFishing } from "./multiplayer/client-fishing.js"; // b64 mpstats2: the server's bobbers
import { WitchPotions } from "./witch-potions.js";
import {impactPlayerPearl} from './pearl-player.js';
import { Arrows, arrowTargets, bowStage, bowFov, easeFov, ARROW, BOW, canDraw } from "./bow.js";
import { canSeeSky } from "./weather.js";
import { Fluids, eyeInWater, viewpointBlock } from "./fluids.js";
import { ScreenOverlays } from "./screen-overlays.js";
import { clientInsideOpaque, insideOverlayBlock, playerBrightness, worldFov, entityFizz } from "./fire-fx.js";
import { insideOpaqueBlock } from "./suffocation.js";
import { BRIGHTNESS } from "./lighting.js";
import { getRespiration } from "./enchantments.js";
import { Fire } from "./fire.js";
import { difficultySetting, localDifficulty, InhabitedTime } from "./difficulty.js";
import { isInvisible } from "./mob-effects.js";
import { DimensionWorld } from './dimension-world.js';
import { showEndCredits } from './end-credits.js';
import { gamePaused, deadTickPlan, TickClock, StatsLoad } from "./screen-pause.js";
import { DimensionLive, TILE_KEYS, storedRecord, dimensionOf, rootIdOf, viewId, bedExplosion, mcYaw, advanceWorldClock } from './dimension-live.js'; // Nether/End travel (dimensions track)
import { awayCatchUp } from "./away-track.js"; // batch 60: the tracker ticks of the entities that stayed loaded while the player was away
import { PortalTimer, splashBreak, NIGHT_VISION, BLINDNESS, NAUSEA, INVISIBILITY } from "./potion-fx.js";
import { primeTnt, TNT_SIZE, TNT_Y_OFFSET } from "./explosion.js";
import { entityBaseSave, entityBaseRestore } from "./entity-base-nbt.js"; // b87 summon87
import { TntRenderer } from "./tnt-renderer.js";
import { finishDrinking as finishBucketDrinking, rayTraceBlocks } from "./buckets.js";
import { finishDrinkingItem } from "./potion-use.js";
import { potionColor as damageColor, POTION_TYPES, durationString } from "./potions.js";
import { BREWING_STAND, brewingView, bubbleHeight } from "./brewing.js";
import { BrewingContainer } from "./brewing-container.js";
import { wireInvClicks, applyInv, wireCreative, creativePick } from "./multiplayer/client-inventory.js"; // b60: window 0; b61: C10 from the Creative screen
import { bookOpensOnUse, bookMessage } from "./multiplayer/client-books.js"; // b66 mpbooks
import { boatPlaceEntities, mobBallLists } from "./boat-place-entities.js"; // b87 boatcheck87
import { crystalBox } from "./ender-crystal.js"; // b88 boatray88: EntityEnderCrystal's box [y - 1, y + 1]
import { clientUseItem, clientEntityBoxes } from "./client-item-use.js"; // b85 mppredict85; b86 predict86: the boat checks' entity copies
import { rightClickSwings, clientWithholdsPlace } from "./right-click-swing.js"; // b80 spswing80 (b83 attack83: the C08 255)
import { clientPlacementBlocker } from "./multiplayer/client-placement-entities.js"; // b82 mpplace82
import { chargeServerCopy } from "./server-copy-stat.js"; // b82 mpplace82
import { recordAux, noteEvent } from "./multiplayer/client-music.js"; // b66 mpbooks
import { applyMapMessage, connectMaps, disconnectMaps } from "./multiplayer/client-maps.js"; // b69 mpmaps
import { applyChunkMessage, presentCells } from "./multiplayer/client-chunks.js"; // b71 mpchunks
import { ItemTrackClient } from "./multiplayer/client-itrack.js"; // b72 mpcadence72
import { buildWindow, wireClicks, wireStation, applyWindow, applyBlockActions, inventoryWire, litFurnaceData, dispenserAux } from "./multiplayer/client-containers.js";
const finishDrinking = (player) => finishDrinkingItem(player, finishBucketDrinking);
import { captureBucketTarget } from "./buckets-simulation.js";
import { HUNGER, POISON } from "./status-effects.js";
import { PlayerMotion, fovMultiplier, setAbilitySpeeds, shownAbilitySpeeds } from "./player-movement.js";
import { setAbilityFlags, respawnGameType, flyingFromS39, allowsEdit, allowsFlight, isCreativeMode, disablesDamage, capabilityCreative } from "./ability-flags.js"; // b101 abilities101; b104 abilities104: capabilityCreative
import { aimedPickEntity, entityPickAction } from "./entity-pick.js"; // b104 abilities104
import { abilitySpeedsOf, abilityRecordFields, clientModeOf } from "./multiplayer/abilities.js"; // b100 abilities100
import { drainKnockback } from "./player-knockback.js";
import { deathThrow, hitPoseSource } from "./death-throw.js";
import { hurtNonLiving } from "./falling-hurt.js";
import { spawnRunningParticles, freshRandom } from "./particles.js";
import { sparkleHeight, useBoneMeal } from "./bone-meal.js";
import { enterWater, drownBubbles, burst, potionColor, potionParticles, itemCrumbs, boneMealSparkles } from "./fx.js";
import { JavaRandom } from "./lighting.js";
import { useDragonEgg, clientDragonEgg } from "./dragon-egg-live.js";
import { spawnDragonIfAbsent } from "./dragon-mobs.js";
import { restoredMotion } from "./player-nbt.js";
import { vitalsLayout, heartsHtml, foodHtml, mountHeartLayout, mountHeartsHtml, REGENERATION, WITHER_EFFECT } from "./damage-hud.js";
import { hurtCameraRoll, JUMP_BOOST } from "./damage-fx.js";
import { displayTicks } from "./display-ticks.js";
import { importedRuntime, importedDimensionState } from "./world-import.js";
import { collectBases, basesFromJson } from "./whole-save-json.js";
import { tickWorldSystems } from "./world-tick.js";
import { sensorSky } from "./daylight-sensor-time.js"; // b88 tiles88
import { heldTiles, tilesReplaced } from "./container-tiles.js"; // b88 tiles88
import { installTileSwaps, swapChestRecord } from "./container-tiles.js"; // b89 tiles89
import { captureMovementInput } from "./player-input.js";
import { movePlayer } from "./player-physics.js";
import { UseHold } from "./use-hold.js";
import { tickPlayerEnvironment, finishPlayerMovement, landPlayer, playerMoveTail } from "./player-environment.js";
import { tickEntitySimulation, finishEntitySimulation, entityWalkers, watchJoin, isWalked, vehicleTargets, thrownAtVehicleOrHanging } from "./entity-simulation.js";
import { ObjectTracker, birthWalks, objectViews, vehicleViews, hangingViews, knotViews, aimBox, aimKnotBox, rideCopy, boatSeat, clientRiderFall } from "./object-tracker.js";
import { pushClientPlayer, CLIENT_PUSHES_PLAYER } from "./client-push.js";
import { tickPlayerItemUse } from "./player-item-use.js";
import { predictUse, slotReplacesUse, finishPredictedUse } from "./multiplayer/client-use-predict.js";
import { tickLivingSimulation, drainMobEvents, explodeEvent, spawnLoot } from "./living-simulation.js";
import { tickPlayerMining } from "./player-mining.js";
import { createServerDig } from "./server-dig.js";
import { playerMiningState } from "./enchantment-effects.js";
import { applyExplosion } from "./explosion-simulation.js";
import { breakPlayerBlock } from "./block-break-simulation.js";
import { createCrystalFireLayer } from "./crystal-fire-layer.js";
import { createPrediction, dryPlace, dryBreak, dryActivate, dryUse, dryBucketUse, heldPlan, applyHeldPlan, dryFlint, dryPot, throwsPotion, activatesOnClick, useKind, activateSound, tracedBucket, drawPrediction, revertPrediction as revertCells } from "./client-prediction.js";
import { shapedPick } from "./shaped-blocks.js";
import { stoneUtilityPick, CAULDRON, serializePots, restorePots } from "./stone-utility.js";
import { horseSeatsFor as seatsFor } from "./horse-live.js";
import { copySeat } from "./horse-copy.js";
import { HorseContainer, canInteract as horseReach, canWearArmor as horseWearsArmor } from "./horse-gear.js";
import { riddenHorse, ridingHorse, jumpBar } from "./horse-gear-live.js";
import { mountBodyYaw, localMountYaw, windowHorseMob } from "./multiplayer/client-rider-pose.js";
import { MpHorseRider, mountedHorse } from "./multiplayer/client-horse.js"; // b77 mphorseclient77: the jump counter, C0B 6 / 7 and the HUD of a horse the server carries
import { HorseGearRenderer } from "./horse-gear-renderer.js";
import { leadViews } from "./multiplayer/remote-leads.js"; // b62
import { SpamCounter, chatPacket, serverClick } from "./server-handlers.js";
import { capturePlayerAction, dispatchPlayerAction as dispatchPlayerActionRaw, captureReleaseAction, dispatchReleaseAction } from "./player-actions.js";
import { fromOriginal, toOriginal } from "./block-registry.js";
import { normalizeFlatOptions } from "./flat-world.js";
import { bonusChestDue, placeBonusChest } from "./bonus-world.js";
import { ORIGINAL_ITEMS } from "./original-items.js";
import { setOriginalBlockMapper } from "./mineshaft-world.js";
import { spawnerDisplayEntity } from "./mob-spawner.js";
import { cartSpawnerDisplayEntity } from "./cart-spawner-display.js";
import { watchSpawnerBlocks } from "./spawner-block.js";
import { Rails } from "./rails.js";
import { Torches } from "./torches.js";
import { RedstoneBlocks, isRedstoneBlock, itemOfBlock as redstoneItemOf } from "./redstone-blocks.js";
import { createRedstoneRuntime } from "./redstone-runtime.js";
import { createRecordHud } from "./jukebox.js";
import { discName } from "./note-jukebox-content.js";
import { MusicTicker, ambientMusicType, recordSound } from "./music.js";
import { MoodSound, moodLight } from "./cave-ambience.js";
import { status as bossStatus } from "./boss-bar.js";
import { countHtml, zeroCountHtml, tooltipHtml, drawLabels, drawLabel, xpLevelHtml, bitmapHtml } from "./bitmap-text.js";
import { labelsHtml, shellHtml, placeShell, drawBeaconLabels } from "./container-screens.js";
import { entityDisplayName } from "./entity-names.js";
import { Doors, WOODEN_DOOR_ITEM, IRON_DOOR_ITEM, blockItemId, solidTopSurface } from "./doors-panes.js";
import { spawnPointOf } from "./dimension-spawning.js"; // SpawnerAnimals' spawn point: the Overworld's in every dimension
import { MinecartRenderer } from "./minecart-renderer.js";
import { CartSounds } from "./cart-sounds.js";
import { BoatRenderer } from "./boat-renderer.js";
import { Boats, BOAT_ITEM, boatClearCell } from "./boats.js";
import { clientBoatCopyBoxes } from "./boats.js"; // b89 mpobjects89
import { boatBoxProvider, clientBoatBoxProvider } from "./entity-collision.js";
import { placementEntityBlocker } from "./placement-entities.js";
import { linkVehicleRiders } from "./vehicle-riders.js";
import { Hanging, pickHanging, hangingArrowTargets } from "./hanging.js";
import { orderGroups, stampSavedOrder, restoreSavedOrder, liveLists, liveOrder } from "./saved-order.js";
import { reachesDragon } from "./dragon-parts.js";
import { HangingRenderer } from "./hanging-renderer.js";
import { SKULL, SKULLS, Skulls, installSkullBreak } from "./skull.js";
import { spawnRedstoneDrop } from "./redstone-drops.js"; // b83 mppiston83
import { SkullRenderer } from "./skull-renderer.js";
import { skinBook } from "./skull-skins.js";
import { EnchantingBooks, EnchantingScreenExtras } from "./enchanting-book-live.js";
import { EnchantingBookRenderer, EnchantingGuiBookView } from "./enchanting-book-renderer.js";
import { applyFallingTileData } from "./falling-tiles.js"; // b77 fallingblock77
import { Signs, isSign, signShouldPop, signDrops } from "./signs.js";
import { SignRenderer } from "./sign-renderer.js";
import { openSignEditor } from "./sign-editor.js";
import { openBookUi } from "./book-ui.js";
import { ITEM_WRITABLE_BOOK, applyBookEdit, applyBookSign } from "./books.js";
import { applyHangingEdit } from "./hanging-interaction.js";
import { createPlayerRider, captureVehicleAction, dispatchVehicleAction, moveRidingPlayer, finishVehicleTick, restorePlayerVehicle, detachPlayerVehicle, vehicleSystem } from "./vehicle-simulation.js";
import { startDeathRide, tickDeathRide, releaseDeathRide } from "./death-ride.js"; // b97 horse97: the dying rider keeps its seat through the death ticks
import { StreamPrefetch } from "./streaming-generator.js";
import { createRing, attachRing, fullColumn } from "./headless-columns.js";
import { seedRingChest } from "./ring-chests.js";
import { applyTiles } from "./tile-sync.js";
import { wrapMobHooks, wrapRandomTickLight, residentOnly } from "./headless-env.js";
import { startLoading, setStage, STAGES, loadingScreen, downloadTerrainScreen, errorScreen, nextPaint, nextFrame, SpawnAreaLog } from "./loading-screen.js";
import { saveExitScreen } from "./save-exit.js";
import { gameOverScreen, exportScreen, notesScreen, signEditHost } from "./modal-dialogs.js";
import { NOTES } from "./notes-content.js";
import { runSteps, taskPause } from "./steps.js";
import { MeshPool, meshWorkersEnabled } from "./mesh-pool.js";
import { presolveWorld } from "./spawn-presolve.js";
import { blankLoading, arrivalWarmer } from "./travel-loading.js";
import "./lang-hooks.js";
import { loadLanguageManifest, selectLanguage, setForceUnicodeFont, translate } from "./lang.js";
import { loadFontResources, onFontChange, font, setFontAnaglyph } from "./font-renderer.js";
import { EntityIds } from "./entity-ids.js";
import { restoreStructureEntities, saveStructureEntities, tickMinecartSimulation, tickBoatSimulation, tickSpawnerSimulation, tickSpawnersClient, spawnerBurst, pickMinecart } from "./structure-simulation.js";
import { ringEntityActive } from "./streaming-ticks.js";
import { trackedWithin, ROCKET_TRACKING } from "./ring-events.js";
// Generation version 10 (live mineshafts) maps original block ids while a World is built; the
// entry module already holds the registry, so the mapper is set before any World exists.
setOriginalBlockMapper(fromOriginal);
setPopulationBlockMapper(fromOriginal);

const cube = `<svg viewBox="0 0 32 36" fill="none" aria-hidden="true"><path d="m16 1 15 8.5v17L16 35 1 26.5v-17Z" fill="currentColor"/><path d="m1 9.5 15 8.7 15-8.7M16 18v17" stroke="#192a22" stroke-width="1.5"/><path d="M8.5 5.2 23.5 14M8.5 14 23.5 5.2M8.5 14v16.7M23.5 14v16.7M1 18l15 8.5L31 18" stroke="#192a22" stroke-width="1" opacity=".4"/></svg>`;
const arrow = '<span aria-hidden="true">↗</span>';
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const storageKey = "blockworld.worlds.v1";
let worlds = [], worldsError = null;
try {
  worlds = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (!Array.isArray(worlds)) worlds = [];
} catch {
  worlds = [];
}
// Device preferences with the GameSettings defaults of 1.7.10 (settings.js): sensitivity 0..1,
// FOV in degrees, render distance in chunks (12, the 64-bit JVM default), invertMouse off and a
// level of 1 for every SoundCategory (soundLevel reads a missing category as 1).
let options = {
  settingsVersion: 3,
  sensitivity: 0.5,
  invertMouse: false,
  soundLevels: Object.fromEntries(SOUND_CATEGORIES.map(([k]) => [k, 1])),
  bobbing: true,
  fov: 70,
  distance: 12,
  sound: true,
  guiScale:0,
  particles:0,
  // GameSettings.difficulty: the EnumDifficulty id, Normal by default; singleplayer applies it
  // to the world being played.
  difficulty:2,
  // GameSettings.gammaSetting: 0 Moody (the 1.7.10 default) to 1 Bright.
  gamma: 0,
  // Video settings (render-settings.js): Fancy graphics, Smooth Lighting Maximum, Clouds on, Mipmap Levels 4, Anisotropic Off.
  graphics: true,
  ao: 2,
  clouds: true,
  mipmapLevels: 4,
  anisotropic: 1,
  // Max Framerate 120 and Use VSync on (frame-limit.js); pauseOnLostFocus (F3+P) and advancedItemTooltips (F3+H).
  maxFps: 120,
  vsync: true,
  pauseOnLostFocus: true,
  advancedTooltips: false,
  // Chat Settings (ScreenChatOptions): visibility, colours, links, opacity, scale, width and heights at the GameSettings defaults.
  ...CHAT_SETTING_DEFAULTS,
};
try {
  // options.txt (options-txt.js) is mirrored on the device; it is read when no browser save exists.
  const json = localStorage.getItem("blockworld.settings"), txt = localStorage.getItem("blockworld.options.txt");
  const saved = json ? JSON.parse(json) : txt ? applyOptionsTxt({ settingsVersion: 3 }, txt).options : {};
  options = { ...options, ...migrateSettings(saved) };
} catch {}
// GameSettings.keyBindings (keybindings.js): LWJGL codes, mouse buttons as -100 + button.
const binds = new KeyBindings(storedKeyCodes(options));
options.keyBindings = binds.saved();
delete options.keys;
// Minecraft.runGameLoop's Display.sync (frame-limit.js) and GameSettings.hideGUI (F1, not saved).
const frameLimiter = new FrameLimiter();
let hideGUI = false;
chat.applySettings(options);
options.particles = particleSetting(options.particles);
// GuiScreenOptionsSounds has no mute switch: Master Volume is the only off control.
options.sound = true;
options.difficulty = difficultySetting(options.difficulty);
// The difficulty in every system that reads World.difficultySetting.
function updateDifficulty() {
  // MinecraftServer.func_147139_a: a hardcore world runs on Hard whatever GameSettings.difficulty says (hardcore.js).
  const d = worldDifficulty(active, options.difficulty);
  if (survival) survival.difficulty = d;
  if (mobs) mobs.difficulty = d;
  if (fire) fire.L.difficulty = d;
}
// Apply the saved client preference to current runtimes (weather is replaced on load).
function updateParticleOptions() {
  const setting = particleSetting(options.particles);
  scene.particles.setting = scene.explosionParticles.setting = scene.fx.setting = setting;
  projectiles.particleSetting = weather.particleSetting = setting;
  objectTracker.sims.balls.particleSetting = setting;
  // RenderGlobal uses one client World.rand; keep it separate from server simulation.
  scene.particles.worldRandom = projectiles.particleRandom = scene.fx.worldRandom = scene.explosionParticles.worldRandom;
  objectTracker.sims.balls.particleRandom = scene.explosionParticles.worldRandom;
  const viewer = [position.x, position.y + PHYSICS.eye, position.z];
  scene.explosionParticles.viewer = projectiles.particleViewer = scene.fx.viewer = viewer;
  objectTracker.sims.balls.particleViewer = viewer;
}
function updateGuiScale(){document.documentElement.style.setProperty('--gui-scale',guiScale(innerWidth,innerHeight,Number(options.guiScale)||0));}
window.addEventListener('resize',updateGuiScale);updateGuiScale();
let screen = "home",
  world,
  active,
  flying = false,
  grounded = false,
  yaw = 0,
  pitch = 0,
  velocity = new THREE.Vector3(),
  position = new THREE.Vector3(),
  previous = new THREE.Vector3(),
  keys = new HeldKeys(binds), // KeyboardEvent codes held; clear() is KeyBinding.unPressAllKeys
  target = null,
  elapsed = 0,
  accumulator = 0,
  lastFrame = performance.now(),
  lastSave = 0,
  frames = 0,
  fps = 0,
  fpsTime = 0,
  debug = false,
  lockFallback = false,
  saved = true;
const editActionLog = []; // Development-only bounded edit/release action trace; never part of a save.
const useHold = new UseHold(); // Minecraft.rightClickDelayTimer: a held use button repeats eating every 4 ticks
let eyeRay = null; // the view ray of the last frame, for the bucket's liquid trace
const entityIds = new EntityIds(); // Entity.nextEntityID: one counter for every world and entity list (entity-ids.js)
let fire,fluids,farming,experience=new Experience(),xpOrbs=new ExperienceOrbs(undefined,undefined,entityIds),xpRenderer,playerTicks=0;
let weather = new Weather(), trees, plants, falling, foreignTicks;
const bedSleep = new BedSleep(); // EntityPlayer's sleeping state and bed spawn point (bed.js)
const playerHitBox = () => { const lying = bedSleep.sleeping, w = lying ? 0.1 : PHYSICS.width / 2; return [position.x - w, position.y, position.z - w, position.x + w, position.y + (lying ? 0.2 : PHYSICS.height), position.z + w]; }; // b104 credit104 (yz.a(III) setSize(0.2, 0.2)): a lying player is a 0.2 x 0.2 projectile target
// EntityTNTPrimed entities (explosion.js primeTnt). Explosions draw ray lengths,
// drops, chained fuses and sound pitch from the saved weather.random World.rand.
let primed = [], genPrimed = null;
const joinedAs = (kind) => (e) => mobs?.joined(e, kind); // World.spawnEntityInWorld: a new entity's place in the loaded-entity list (entity-simulation.js entityWalkers)
watchJoin(primed, joinedAs("tnt"));
let entityTick = null; // this tick's { state, hooks } for tickEntitySimulation, which the walk in EntityWorld.tickMobs reads
let objectTracker = new ObjectTracker(10, Math.random, entityIds); // Batch 42: the client view of items, orbs, arrows, thrown entities, falling blocks and TNT
// Batch 44: the client copies spawn their own impact, trail, splash and rocket particles (object-tracker.js `hooks.particle`, `drainEvents`)
function bindObjectTracker() {
  objectTracker.hooks.rides = (live) => rider.vehicle === live; // Batch 51: the ridden boat's copy takes the live boat's state (batch 56: it runs its own physics, object-tracker.js rideBoat)
  // Batch 57: the ridden boat copy's landing reaches the client player's own fall sounds (EntityPlayerSP.playSound); the damage is the server's (object-tracker.js clientRiderFall)
  objectTracker.hooks.riderFall = (distance, seat, w) => { const jump = survival.effects?.get?.(JUMP_BOOST); for (const s of clientRiderFall(distance, seat, w, { creative: survival.creative, amplifier: jump ? jump.amplifier : -1 })) sounds?.play(s.name, { volume: s.volume, pitch: s.pitch }); };
  objectTracker.hooks.particle = (name, x, y, z, vx, vy, vz) => name === "fireworksSpark" ? fireworkFx.spawnSpark(x, y, z, vx, vy, vz) : scene?.fx.spawn(name, x, y, z, vx, vy, vz);
  // Batch 45: the client copies' own sounds (impact, splash, step, rocket launch) and the entities their arrows and hooks search (the client mob copies and the player)
  // Their sounds are logged (object-tracker.js `sound`) but not played: the client world's playSoundAtEntity reaches only RenderGlobal.playSound
  // (bma.a(String,DDDFF)), whose body is a bare return in 1.7.10 (lead, javap), so the client copies are silent and only the server's sound packet is heard.
  objectTracker.hooks.clientTargets = () => {
    const out = [];
    // (batch 50: a removed mob's copy stays until its S13 is flushed, one tick later, so it is still a target for that tick: `dying`)
    for (const [live, en] of [...(mobs?.tracker?.entries ?? []), ...(mobs?.tracker?.dying ?? []).map((d) => [d.live, d])]) {
      const c = en.client;
      if (!c.present || !(live.health > 0)) continue;
      // The ender dragon is not collidable (EntityDragon.canBeCollidedWith is false): its seven client parts are, while the world lists them (reachesDragon)
      if (c.dragon?.parts) { for (const p of c.dragon.parts) out.push({ ref: c, kind: "dragonPart", box: p.box, answers: true, reach: (area) => reachesDragon(c, area) }); continue; }
      if (live.type === "ender_crystal") { out.push({ ref: c, box: crystalBox(c.x, c.y, c.z) }); continue; } // b88 boatray88: the crystal's box is centred on posY
      const [w, h] = mobs.size(live);
      out.push({ ref: c, box: [c.x - w / 2, c.y, c.z - w / 2, c.x + w / 2, c.y + h, c.z + w / 2] });
    }
    // Batch 47: the other collidables of the client world are the client copies of the boats, minecarts, paintings, item frames and leash knots the tracker spawned (object-tracker.js
    // vehicleTargets: their own boxes; the live boat or cart only while the client player rides it). EntityBoat, EntityMinecart, EntityHanging answer attackEntityFrom with true on a
    // client world (executed, tracker-hits-reference.json). The renderers still draw the live entities.
    out.push(...objectTracker.vehicleTargets((live) => rider.vehicle === live));
    out.push({ ref: "player", box: playerHitBox(), immune: survival.creative });
    return out;
  };
  // Batch 47: what the tracker follows besides the lists trackObjects passes: the live boats and carts, paintings and item frames, and the leash knots (a summoned knot stands on its floored tile)
  objectTracker.hooks.extraLists = () => liveLists(mobs, { boat: (boats?.carts ?? []).filter((b) => !b.dead), minecart: (minecarts?.carts ?? []).filter((m) => !m.dead), painting: (hanging?.pickable() ?? []).filter((e) => e.kind === "painting"), itemFrame: (hanging?.pickable() ?? []).filter((e) => e.kind !== "painting"), leashKnot: (mobs?.knotList ?? []).filter((k) => !k.dead) }); // b61: frozen entities are in no tracker
  objectTracker.hooks.rained = (x, y, z) => !world.dimension && rainAt(x, y, z); // b83 rain83: the client world's canLightningStrikeAt, for a TNT copy's moveEntity isWet
  objectTracker.hooks.ignite = (ref, fire) => { if (ref?.present !== undefined && ref.type) ref.fire = fire; }; // a client mob copy's Entity.fire (zeroed at its next update, entity-tracker.js)
  objectTracker.hooks.clientOf = (live) => live === "player" ? "player" : live && typeof live === "object" ? mobs?.tracker?.clientIfTracked(live) ?? null : null;
  const balls = objectTracker.sims.balls;
  if (scene) { balls.useEffects(scene.effectRenderer); balls.particleSetting = projectiles.particleSetting; balls.particleRandom = projectiles.particleRandom; balls.particleViewer = projectiles.particleViewer; }
}
const THROWN_KINDS = ["snowball", "egg", "enderPearl", "potion", "expBottle"];
const thrownOf = (kind) => [...projectiles.balls, ...(mobs?.potions?.balls ?? [])].filter((b) => b.kind === kind); // the witch's potions are tracked like the player's
const viewBalls = (balls) => balls.map((b) => THROWN_KINDS.includes(b.kind) ? objectViews(objectTracker, [b], b.kind)[0] : b);
let populationBlocks, netherLive;
let sounds,
  firstPerson,
  screenOverlays,
  mobs,
  mobRenderer,
  chestRenderer,
  endPortalRenderer,
  tntRenderer,
  aimedEntity = null,
  horseGearRenderer = null,
  eating = null;
// Generated-structure entities (structure-simulation.js): mineshaft spawners and chest minecarts.
let cartSounds = null, spawners = null, minecarts = null, minecartRenderer = null, aimedCart = null;
// Boats (boats.js): their own system and renderer next to the minecarts.
let boats = new Boats({ ids: entityIds }), boatRenderer = null;
const placementEntities = placementEntityBlocker(() => ({ mobs, vehicles: [minecarts?.carts, boats?.carts], falling: falling?.entities, primed })); // b81 collide81 (block placement)
// World.getCollidingBoundingBoxes adds EntityBoat's box: the player and mobs stand on and bump into boats (entity-collision.js).
const clientBoatCopies = () => (multiplayer ? clientBoatCopyBoxes(remoteVehicles?.boats) : objectTracker.vehicleTargets().filter((t) => t.kind === "boat").map((t) => t.box)); // b89 mpobjects89: the multiplayer client player on the remote boat copies
setEntityBoxes(clientBoatBoxProvider(clientBoatCopies, boatBoxProvider({ get carts() { return boats?.carts; } }))); // b88 boatray88: the client player on the boat copies
setRocketEntityBoxes(boatBoxProvider({ get carts() { return boats?.carts; } })); // b69: a firework rocket stops against boats (fireworks-live.js)
// Paintings and item frames (hanging.js): live entities, their renderer and the one under the crosshair.
let hanging = new Hanging({ ids: entityIds }), hangingRenderer = null, aimedHanging = null;
// Signs (signs.js): the tile entities (text) of every sign block, drawn by sign-renderer.js.
let signs = new Signs(), signRenderer = null, skullRenderer = null;
// TileEntityEnchantmentTable books (enchanting-book-live.js), their renderer, and the open screen's book and galactic names.
const enchantBooks = new EnchantingBooks(ENCHANTING_TABLE);
let enchantBookRenderer = null, enchantExtras = null;
// Beacons (pyramid.js): the tile entities (levels, powers) of every beacon block, drawn by pyramid-renderer.js.
let beacons = new Beacons(), beaconRenderer = null;
// Live redstone and pistons (redstone-runtime.js), rebuilt for each world that loads.
let redstoneRuntime = null, tickTree = null;
// Hopper tick host: the shared inventory-transfer.js stores, EntityItem pickup and live comparator notifications.
const hopperTiles = new Hoppers({
  get world() { return world; },
  chests: () => survival.chests,
  seedChest: (x, y, z) => seedRingChest(world, survival.chests, x, y, z, containerResidency),
  containerReady: (x, z) => containerResidency?.reach(x, z) ?? true,
  furnaces: () => survival.furnaces,
  dispensers: () => (survival.dispensers ??= {}),
  hoppers: () => (survival.hoppers ??= {}),
  brewing: () => (survival.brewing ??= {}),
  maxStack: (s) => survival.inventory.maxStack(s),
  burnTime,
  items: () => items.items,
  cartAt: (x, y, z) => cartInventoryAt(minecarts?.carts, x, y, z), // b70 carts70: chest and hopper minecarts in the cell (TileEntityHopper.func_145893_b)
  active: (x, z) => hopperActive(world, x, z), // the window, and ring columns that take writes (hopper.js)
  changed: (keys) => { saved = false; redstoneRuntime?.containerClosed(keys); },
});
let rider = createPlayerRider();
let onboardVehicle = null; // the vehicle the mount.onboard line was last shown for
const animation = new PlayerAnimation();
// GameSettings.thirdPersonView: 0 first person, 1 behind, 2 in front (F5).
// Not saved, like 1.7.10.
let thirdPersonView = 0, playerRenderer;
const playerBody = new PlayerBody();
// Sprint/sneak state, move input and the sneak eye drop (player-movement.js).
const motion = new PlayerMotion();
// The player's Entity.rand (the sprint particle's offsets).
// Entity.rand of the player (java.util.Random, seeded from the clock).
const playerRandom = new JavaRandom(Math.floor(Math.random() * 2 ** 48));
let collidedH = false, walkFrozen = false;
let stepDistance = 0,
  wasInWater = false;
let scene;
// Mouse movement gathered between frames (MouseHelper deltas), the cinematic camera filters, and
// GameSettings.smoothCamera: not saved to options.txt, so it starts off every session.
const mouseLook = new MouseLook(), mouseDelta = { x: 0, y: 0 };
let smoothCamera = false;
let inhabited = new InhabitedTime();
let survival = new Survival({}, "creative"),
  mining = null,
  mineHeld = false,
  mineCooldown = 0,
  fallDistance = 0,
  landedFall = 0,
  containerView = null;
// Dropped items as EntityItem physics objects (see item-entities.js).
const items = new ItemEntities();
items.rain = rainAt; // b83 rain83: moveEntity's isWet in the rain (item-entities.js)
items.joined = (e) => mobs?.joined(e, "item");
// Every system reads the game rules of the world being played (game-rules.js); a /gamerule edit applies on the next read.
setGameRuleSource((name) => ruleOn(active, name));
// gamerule doTileDrops: block drops are skipped while it is false (commands.js / command-host.js).
{ const dropBlock = items.dropBlock; items.dropBlock = function (...a) { return active && !ruleOn(active, "doTileDrops") ? undefined : dropBlock.apply(this, a); }; }
// Thrown snowballs and their particles (see projectiles.js).
const projectiles = new Projectiles();
projectiles.joined = (e) => mobs?.joined(e, "thrown");
const maps = new MapsClock(); // maps-clock-live.js: filled maps and the clock icon
const compass = createCompass();
let compassEpoch = 0, compassShownFrames = COMPASS_FRAMES;
const eyes = Object.assign(new EyesOfEnder(), { ids: entityIds }); // eye-of-ender-live.js: flying eyes of ender
const rockets = new FireworkRockets(); // fireworks-live.js: firework rockets in flight
rockets.joined = (e) => mobs?.joined(e, "rocket"); // the rocket's place in the loaded-entity list (entity-simulation.js entityWalkers)
// The scene is created in start(), so particles look up its effect renderer when they spawn.
const fireworkFx = new FireworkParticles({ effects: { add: (p) => scene.effectRenderer.add(p) }, playSound: (name, x, y, z, volume, pitch, distanceDelay) => sounds.play(name, { volume, pitch, position: { x, y, z }, distanceDelay: !!distanceDelay }) });
// The fishing rod's bobber (fishing-simulation.js).
const fishing = Object.assign(new Fishing(), { ids: entityIds });
// Arrows in flight or stuck in blocks (bow.js) and the eased field-of-view modifier the
// bow draw drives (EntityRenderer.fovModifierHand and its previous value).
const arrows = new Arrows();
arrows.joined = (e) => mobs?.joined(e, "arrow");
const bowFovState = { prev: 1, cur: 1 };
$("#app").innerHTML = `
 <div id="viewport" aria-label="Interactive voxel world"></div><div id="vignette"></div><div id="pumpkin-blur" hidden></div>
 <div id="gui" class="hidden"></div>
 <section id="hud" class="hidden" aria-label="Game heads-up display"><div class="game-top"><button class="game-brand" id="pause-button">${cube}<span>BLOCKWORLD<small id="world-label"></small></span><span class="pause-symbol">Ⅱ</span></button><div class="game-status"><span class="status-dot"></span><span id="save-label">Saved on this device</span><button id="fullscreen" aria-label="Toggle fullscreen">⛶</button></div></div><div id="crosshair">＋</div><pre id="debug" class="hidden"></pre><div id="block-label"></div><div id="jump-hud" class="hidden"><div class="experience-track"><div id="jump-fill"></div></div></div><div id="experience-hud" class="hidden"><div id="experience-level"></div><div class="experience-track"><div id="experience-fill"></div></div></div><div id="survival-hud" class="survival-hud hidden"></div><div id="mining-meter" class="mining-meter hidden" role="progressbar" aria-label="Mining progress" aria-valuemin="0" aria-valuemax="100"><i></i></div><div id="flight-label" class="flight-label"><span id="mode-label">CREATIVE</span> <span>·</span> <b id="movement-label">WALKING</b></div><div class="hotbar" id="hotbar"></div><div class="game-help">W A S D <span>move</span> <i>·</i> SPACE <span>jump</span> <i>·</i> LMB <span>break</span> <i>·</i> RMB <span>use / place</span> <i>·</i> E <span>inventory</span> <i>·</i> ESC <span>pause</span></div><div id="mobile-controls"><div class="dpad"><button data-key="KeyW">↑</button><button data-key="KeyA">←</button><button data-key="KeyS">↓</button><button data-key="KeyD">→</button></div><div class="touch-actions"><button id="touch-break">Break</button><button id="touch-place">Use</button><button id="touch-inventory">Bag</button><button id="touch-fly">Fly</button><button data-key="Space">Jump</button></div></div></section>
 <div class="modal-overlay hidden" id="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"></div><div id="toast" role="status"></div><input id="file-input" type="file" accept=".json,application/json" hidden><input id="folder-input" type="file" webkitdirectory multiple hidden>
 <div id="loading"><span>Loading terrain</span></div>`;
// 1.7.10 achievements (achievements.js): unlocks show the toast and the chat line; they are saved with the world.
const achievementToast = new AchievementToast({
  scale: () => guiScale(innerWidth, innerHeight, Number(options.guiScale) || 0),
  icon: (id, damage) => icon(id, damage),
  keyName: () => inventoryKeyName(binds.code("key.inventory")),
  playing: () => screen !== "home",
});
// Statistics (stats.js): the per-world counters behind the Statistics screen and stats/<uuid>.json; awards in stats-live.js.
const stats = new Stats(), statsLive = new StatsLive(stats);
let statsWaiter = null; // b63 mpstats: the Statistics screen waiting for S37
watchDrops(items, statsLive);
// player-actions.js dispatch plus the use stat of a placed or applied item (ItemStack.tryPlaceItemIntoWorld).
function dispatchPlayerAction(state, action, hooks) {
  const acted = dispatchPlayerActionRaw(state, action, hooks);
  statsLive.placed(acted, action.heldTool);
  return acted;
}
let achievementsFor = null, achievementTicks = 0;
const achievements = new Achievements({
  onUnlock: (a) => {
    achievementToast.show(a);
    // StatisticsFile.func_150873_a: chat.type.achievement with StatBase.func_150955_j, whose hover shows the achievement.
    printChat(achievementComponent(PLAYER_NAME, a.id, scoreboard.formatName(PLAYER_NAME)));
    saved = false;
  },
});
// The world scoreboard (scoreboard.js, data/scoreboard.dat), its criteria hooks and the sidebar (scoreboard-live.js).
const scoreboard = new Scoreboard(), scoreboardLive = new ScoreboardLive({ scoreboard, stats, achievements, name: () => PLAYER_NAME }), sidebar = new SidebarUi(document);
scoreboard.onChange = () => { saved = false; };
const mpBoard = createClientScoreboard(); // b64 mpscoreboard: the dedicated server's scoreboard as S3B-S3E describe it (multiplayer only; never saved)

// Open to LAN for this tab (lan.js); it lasts until the world is left.
const lan = new LanSession();
let serverDeathShown = false; // the server broadcast this death (a /kill), so the client does not print it a second time
function applyServerPlayerOp(message) {
  if (message.op === 'kill') serverDeathShown = true;
  applyPlayerOp(message, { survival, experience, commandHost, renderHotbar, renderVitals, makeStack });
}
let aimedRemotePlayer = null; // b63 mppvp: the other player under the crosshair (multiplayer/server-pvp.js pickPlayer)
let mpHorse = null; // b77 mphorseclient77: MpHorseRider
let remoteVehicles = null, aimedRemoteVeh = null, mpRiding = false; // b61: the dedicated world's minecarts and boats (multiplayer/remote-vehicles.js), the one under the crosshair, and whether the server seats this player
let mpPlayerRows = []; // b63: the last S0C-style player rows (id, x, y, z), for the arrow pickup fly-in
let remotePistons = null; // b66 mppistons: the dedicated world's moving piston blocks (multiplayer/client-pistons.js)
const spCapeStore = new SpCapeStore(localStorage); // b72 spcapes
const spSkinStore = new SpSkinStore(localStorage); // b73 skins73
let multiplayer = null, remotePlayers = null, remoteMobs = null, remoteDispense = null, remoteFishing = null, remoteLightning = null, aimedRemoteMob = null, worldWriterAvailable = false; // remoteMobs: the dedicated world's mobs (multiplayer/remote-mobs.js)
const mpPlacementEntities = clientPlacementBlocker(() => ({ players: remotePlayers?.entries, mobs: remoteMobs, vehicles: remoteVehicles, primed: remoteDispense?.primed, falling: remoteDispense?.falling })); // b82 mpplace82: the client copies' checkNoEntityCollision

function multiplayerDefaults() {
  try { return JSON.parse(localStorage.getItem('mc-web-server') || '{}'); } catch { return {}; }
}
let steveSkin = null;
function showMultiplayer() {
  if (!steveSkin) { steveSkin = new Image(); steveSkin.onload = () => gui.build(); steveSkin.src = STEVE_URL; }
  const loadSkin = (api) => async (hash) => {
    if (!hash) return null;
    try { const r = await fetch(api.skinUrl(hash)); return r.ok ? await skinCanvas(await r.blob()) : null; } catch { return null; }
  };
  // b68 mpping: GuiMultiplayer first; Join Server / Direct Connect open the sign-in and join screen for that address.
  const list = mpServerList ??= new ServerList();
  const openList = () => gui.show(serverListScreen({ list, show: s => gui.show(s), back: () => gui.show(menus.mainMenu()), join: (url) => {
    gui.show(multiplayerScreen({ back: openList, defaults: { ...multiplayerDefaults(), url }, connect: joinMultiplayer,
      profile: (api, screen) => gui.show(profileScreen({ api, back: () => gui.show(screen), steve: steveSkin, loadSkin: loadSkin(api) })) }));
  } }));
  openList();
}
let mpServerList = null; // b68 mpping
function leaveMultiplayer() {
  setAbilityFlags(); setAbilitySpeeds(); // b101 abilities101: flags back to the game-mode rule; b100 abilities100: single player uses the default speeds again
  disconnectMaps(); // b69 mpmaps
  multiplayer?.close(); multiplayer = null; remoteItems.clear(); requestedPickups.clear(); takenDrops.clear(); remoteOrbs.clear(); for (const k of Object.keys(mpInv)) delete mpInv[k]; xpOrbs.orbs = []; remoteMobs = null; remotePistons = null; aimedRemoteMob = null;
  remoteVehicles?.clear(); remoteVehicles = null; aimedRemoteVeh = null; mpRiding = false; mpHorse = null; // b61
  remoteLightning = null; // b66 mplightning
  remotePlayers?.resetSkin(playerRenderer); remotePlayers?.applyCape(playerRenderer, null); remotePlayers?.clear(); remotePlayers = null; mpBoard.reset(); // b64 mpscoreboard
}
function sendMultiplayerInput(controls = IDLE_INPUT) {
  multiplayer?.send({ type: 'input', controls, yaw, pitch, current: survival.inventory.current, ...inventoryFields(survival.inventory, mpInv, tickCounter, true), ...(mpRiding ? { ride: riderPacket(controls) } : {}) }); // b59: counts and tags, `rest` when changed, `ack` of the last S2F slot; b86 seat86: a rider's C0C
}
// Cells from a tick (S22/S21 equivalents) or a placement resend (the clicker's two S23 packets).
const s27Blocks = new S27ClientBlocks(); // b80 mpfx80: the client's own S27 block pass (multiplayer/client-explosion.js)
function applyMultiplayerCells(changes) {
  if (!multiplayer?.ready || !active?.remote) return;
  const cells = [];
  for (const [x, y, z, id, meta] of presentCells(world, changes)) { // b71 mpchunks: nothing for a column the server has not sent or has unloaded
    const old = world.get(x, y, z);
    s27Blocks.note(x, y, z, old, world.getMeta(x, y, z)); // b80 mpfx80: this tick's dispFx S27 sees the cell as it was and leaves the server's change alone
    world.put(x, y, z, id, meta, false); cells.push([x, y, z, old, id]);
  }
  if (cells.length) scene.updateBlocks(cells);
}
// Item entities of a Survival server (EntityItem): one stable object per wire id so the drop renderer keeps its mesh; positions interpolate from the previous tick.
// Pickup stays the server's call: the client names the items in reach that its inventory has room for, the server repeats the test and answers with a stack.
let mpFurnaces = {}; // b60: the server's lit furnaces as scene.setFurnaces data
const itrackClient = new ItemTrackClient(); // b72 mpcadence72: client copies of the server's items and orbs (multiplayer/client-itrack.js)
const remoteItems = new Map(), requestedPickups = new Map(), mpInv = {}, remoteOrbs = new Map(), takenDrops = new Set(); // b61: takenDrops: ids of stacks partly taken (NetHandlerPlayClient.handleCollectItem removed the entity and only a re-track re-adds it): not drawn, still collectable
function syncMultiplayerItems(list) {
  const seen = new Set();
  for (const d of list) {
    seen.add(d.i);
    let e = remoteItems.get(d.i);
    if (!e) remoteItems.set(d.i, e = { px: d.x, py: d.y, pz: d.z, mx: 0, my: 0, mz: 0, dead: false });
    Object.assign(e, { px: e.x ?? d.x, py: e.y ?? d.y, pz: e.z ?? d.z, stack: d.stack, x: d.x, y: d.y, z: d.z, age: d.age, hover: d.hover, delay: d.delay, eid: d.i, burning: !!d.b }); // b81 throwfire81: `b` the copy's fire flag
  }
  for (const id of [...remoteItems.keys()]) if (!seen.has(id)) { remoteItems.delete(id); requestedPickups.delete(id); takenDrops.delete(id); }
  items.items = [...remoteItems.values()];
  scene.setDrops(takenDrops.size ? items.items.filter(e => !takenDrops.has(e.eid)) : items.items);
  if (!multiplayer?.ready) return; // b85 pickup85: EntityItem.onCollideWithPlayer has no game-mode test; a Creative player collects too
  const inv = survival.inventory, wanted = [], fits = [], byStack = new Map(items.items.map(e => [e.stack, e]));
  const pick = pickupSize(bedSleep.sleeping, PHYSICS.width, PHYSICS.height); // b105 credit105
  items.collect(position, pick.width, pick.height, stack => {
    const e = byStack.get(stack);
    const fit = e ? pickupFit(inv, stack) : 0; // a partial fit takes part of the stack and leaves the rest on the ground
    if (e && fit > 0 && !(requestedPickups.get(e.eid) > tickCounter - 10)) { wanted.push(e.eid); fits.push(fit); requestedPickups.set(e.eid, tickCounter); }
    return false; // nothing leaves the list here; the server removes the item
  });
  items.items = [...remoteItems.values()]; // collect filters the list; it is rebuilt from the map
  if (wanted.length) multiplayer.pickup(wanted.slice(0, 16), fits.slice(0, 16));
}
// Batch 61 (mpdispense): the arrows, thrown items, fireballs, rockets and primed TNT that the server's dispensers fired (multiplayer/client-dispense.js). The rows are drawn like the
// local ones: scene.setArrows / setProjectiles each tick, primed TNT through the TNT renderer's list (see `tntRows`).
// b85 mphook85: the client world's collidable entities for the thrown lane's arrow and hook copies (clientTargets of the single-player tracker, for the dedicated server's mob and player copies).
const mpPlayerBoxOf = (e) => { const b = e.body, w = PHYSICS.width / 2; return [b.x - w, b.y, b.z - w, b.x + w, b.y + PHYSICS.height, b.z + w]; };
function mpCopyTargets() {
  const out = [];
  for (const { client: c, mob } of remoteMobs?.copies.values() ?? []) {
    if (!c.present || !(mob.health > 0)) continue;
    if (c.dragon?.parts) { for (const p of c.dragon.parts) out.push({ ref: c, kind: "dragonPart", box: p.box, answers: true, reach: (area) => reachesDragon(c, area) }); continue; }
    if (mob.type === "ender_crystal") { out.push({ ref: c, box: crystalBox(c.x, c.y, c.z) }); continue; } // b88 boatray88: the crystal's box
    const [w, h] = remoteMobs.factory.size(mob);
    out.push({ ref: c, box: [c.x - w / 2, c.y, c.z - w / 2, c.x + w / 2, c.y + h, c.z + w / 2] });
  }
  for (const [id, e] of remotePlayers?.entries ?? []) if (e.body) out.push({ ref: e, kind: "player", box: mpPlayerBoxOf(e), answers: true });
  out.push({ ref: "player", box: playerHitBox(), immune: survival.creative });
  return out;
}
function mpCopyRefOf(sh) {
  if (sh?.p !== undefined) return sh.p === multiplayer?.id ? "player" : remotePlayers?.entries.get(sh.p) ?? null;
  if (sh?.m !== undefined) return remoteMobs?.copies.get(sh.m)?.client ?? null;
  return null;
}
function makeRemoteDispense() {
  const play = (name, x, y, z, volume, pitch) => sounds?.play(name, { position: { x, y, z }, volume, pitch });
  return new RemoteDispense({
    sound: play,
    knock: (mx, my, mz) => { velocity.x += mx; velocity.y += my; velocity.z += mz; }, // b78 mpexplosion78: S27 motion (NetHandlerPlayClient.handleExplosion)
    explode: (x, y, z, size, cells) => { const cleared = [], own = multiplayer?.ready && active?.remote; scene.explosionParticles.burst(Math.fround(x), Math.fround(y), Math.fround(z), Math.fround(size), cells ?? [], { viewer: [position.x, position.y + PHYSICS.eye, position.z], cell: own ? (bx, by, bz, r) => s27Blocks.cell(world, bx, by, bz, r, cleared) : null }); if (cleared.length) scene.updateBlocks(cleared); /* b80 mpfx80: doExplosionB(true) clears the listed blocks on the client */ play('random.explode', x, y, z, 4, (1 + (Math.random() - Math.random()) * 0.2) * 0.7); }, // World.newExplosion's sound
    splash: (x, y, z, damage) => splashBreak(scene.fx, scene.fx.worldRandom, damage, x, y, z),
    // b84 mpthrown84: the tracker lane's own client copies (multiplayer/thrown-copy.js) draw their particles and take the live world and player
    copyParticle: (name, x, y, z, vx, vy, vz) => name === "fireworksSpark" ? fireworkFx.spawnSpark(x, y, z, vx, vy, vz) : scene?.fx.spawn(name, x, y, z, vx, vy, vz),
    copyWorld: () => world, copyPlayer: () => position,
    // b85 mphook85: what an arrow or hook copy searches (EntityArrow / EntityFishHook.onUpdate on a client world): the mob copies, the other players' copies (EntityOtherPlayerMP.attackEntityFrom answers true) and the local player
    copyTargets: () => mpCopyTargets(), copyRefOf: sh => mpCopyRefOf(sh), copyHasAngler: id => id === multiplayer?.id || !!remotePlayers?.entries.has(id),
    fishHooks: rows => remoteFishing?.lane(rows),
    copyBalls: (balls) => { if (scene) { balls.useEffects(scene.effectRenderer); balls.particleSetting = projectiles.particleSetting; balls.particleRandom = projectiles.particleRandom; balls.particleViewer = projectiles.particleViewer; } },
    firework: (x, y, z, vx, vy, vz, fireworks) => fireworkFx.spawnStarter(x, y, z, vx, vy, vz, fireworks),
    spark: (...a) => fireworkFx.spawnSpark(...a),
    poof: row => projectiles.clientImpact(row),
    shatter: (x, y, z) => spawnEyeShatter(scene.fx, x, y, z), // b64 mpend2: a server eye of ender broke
    eyeTrail: (row, vx, vy, vz) => spawnEyeTrail(scene.fx, row, vx, vy, vz), // b65 mpdragon2: the flying eye's portal trail (the copy draws it, as EntityEnderEye.onUpdate does)
    ballFx: row => clientBallFx(row, { spawn: (...a) => scene.fx?.spawn(...a), wet: r => ballWet(world, r), water: r => ballWater(world, r), world }), ballWet: r => ballWet(world, r), // b82 mpball82: the copy's flow push; the angles' isInWater // b80 mpfx80: ze.h's smoke (and bubbles in water) on the client copy; b81 blast81: with the tracker field the copy flies itself (`world` for the setPositionAndRotation2 box lift)
    spawnerBurst: (x, y, z) => spawnerBurst(x, y, z, scene.explosionParticles.worldRandom, (name, px, py, pz) => scene.fx.spawn(name, px, py, pz)), // b65 mpspawners2: aux 2004
    spawnerDelay: (x, y, z, key) => applySpawnerDelay({ spawners, copies: remoteVehicles?.copies }, x, y, z, key), // b65: the spawner's block event 1
    spawnerPuff: (x, y, z, w, h) => burst(scene.fx, "explode", 20, { x, y, z, width: w, height: h }, scene.explosionParticles.worldRandom), // b65: entity status 20
    // b63 (mpprojectiles2): S0D collect for an arrow: EntityPickupFX flies it to whoever took it (this player, or another one from the last player rows)
    collect: (i, by, at) => {
      const who = by === multiplayer?.id ? position : mpPlayerRows.find(q => q.id === by && !q.far);
      if (at && who) scene.drops.flyIn({ stack: { id: ARROW, count: 1, damage: 0 }, x: at.x, y: at.y, z: at.z, px: at.x, py: at.y, pz: at.z, age: 0, hover: 0 }, who);
    },
  });
}
const tntRows = () => (remoteDispense?.primed.length ? [...primed, ...remoteDispense.primed] : primed);
// b64 mpstats2: the server's fish hooks (multiplayer/client-fishing.js): this player's own bobber with the first-person line, the others on their anglers' bodies.
// b67 entityprobes2: the own bobber's third-person line leaves from the player's own body (RenderFish reads the local player's renderYawOffset), not the camera eye;
// the body's feet are lowered by ySize as the single-player tick does (the local player's posY).
function ownFishingAngler() {
  const b = playerBody;
  return { px: b.px, py: b.py - motion.prevYSize, pz: b.pz, x: b.x, y: b.y - motion.ySize, z: b.z, prevRenderYawOffset: b.prevRenderYawOffset, renderYawOffset: b.renderYawOffset };
}
function tickRemoteFishing() {
  const own = remoteFishing.own(multiplayer.id);
  rodState.cast = !!own;
  scene.setFishing(own ? { hook: own, first: !thirdPersonView, sneaking: !!motion.sneaking, swing: Math.min(1, animation.swingTime / SWING_SECONDS), angler: ownFishingAngler() } : null);
  scene.setOtherFishing(remoteFishing.others(multiplayer.id).map(h => { const e = remotePlayers?.entries.get(h.angler); return e ? { hook: h, angler: e.body, sneaking: !!e.state?.sneak } : null; }).filter(Boolean));
}
function tickRemoteDispense() { scene.setArrows(remoteDispense.arrows); scene.setProjectiles(remoteDispense.balls, projectiles.particles);
  scene.setFalling?.(remoteDispense.falling ?? []); // b89 mpobjects89: the falling-block copies (S0E type 70), drawn as the block
}
// Experience orbs of the server (EntityXPOrb): plain objects the orb renderer reads (x, y, z, previous position, value, colour phase).
function syncMultiplayerOrbs(list) {
  const seen = new Set();
  for (const d of list) {
    seen.add(d.i);
    let o = remoteOrbs.get(d.i);
    if (!o) remoteOrbs.set(d.i, o = { px: d.x, py: d.y, pz: d.z });
    Object.assign(o, { px: o.x ?? d.x, py: o.y ?? d.y, pz: o.z ?? d.z, x: d.x, y: d.y, z: d.z, posY: d.y + 0.25, value: d.v, color: d.c, burning: !!d.b });
  }
  for (const id of [...remoteOrbs.keys()]) if (!seen.has(id)) remoteOrbs.delete(id);
  xpOrbs.orbs = [...remoteOrbs.values()];
}
// The breaker's own client plays the break effect as PlayerControllerMP.onPlayerDestroyBlock does (aux 2001); other players get it from the server (S28).
function multiplayerBreakFx(p, block = world.get(...p), meta = world.getMeta(...p)) {
  if (!block) return;
  const s = breakSound(block);
  sounds?.play(s.name, { volume: s.volume, pitch: s.pitch, position: { x: p[0] + 0.5, y: p[1] + 0.5, z: p[2] + 0.5 } });
  scene.particles.destroyBlock(world, ...p, block, meta);
}
function collectMultiplayerStack(stack) {
  if (!stack || survival.creative) return;
  const pickedId = pickedAchievement(stack.id);
  if (pickedId) achievements.trigger(pickedId);
  if (!stack.invAdded) survival.inventory.add(copyStack(stack)); // b61: a Survival server adds it itself and sends the slots (`slot`)
  sounds.play("random.pop", { volume: 0.2, pitch: ((Math.random() - Math.random()) * 0.7 + 1) * 2 });
  renderHotbar();
}
function applyMultiplayerTick(message) {
  if (!multiplayer?.ready || !active?.remote) return;
  if (redstoneRuntime?.redstone) redstoneRuntime.redstone.lit = new Set(message.redstone?.lit ?? []);
  s27Blocks.newTick();
  applyMultiplayerCells(message.changes);
  remotePistons?.tick(message.changes); // b66 mppistons: TileEntityPiston.updateEntity of the client's moving blocks
  if (message.blockActions) applyBlockActions(message.blockActions, survival); // S24 chest lids of every viewer
  if (message.contFurnaceLit || Object.keys(mpFurnaces).length) mpFurnaces = litFurnaceData(message.contFurnaceLit); // b60: lit furnaces (block 62 and its light)
  if (message.tiles?.length) applyTiles(message.tiles, { world, signs, skulls: SKULLS, beacons, spawners, chests: survival.chests, enders: survival.enderTiles, commandBlocks: redstoneRuntime?.commandBlocks /* b80 mpcmd80 */ }); // the S33/S35 descriptions that follow a chunk resend
  const self = message.players.find(p => p.id === multiplayer.id);
  if (self) {
    const ownSeat = remoteVehicles?.seatOf(self.riding); // b85 boatseat85: seated on his own client boat copy: the copy carries him (main tick), not the server's row
    if (!ownSeat) {
      previous.copy(position); position.set(self.x, self.y, self.z);
      velocity.set(position.x - previous.x, position.y - previous.y, position.z - previous.z);
      { const s12 = ownVelocity(self); if (s12) velocity.set(s12.x, s12.y, s12.z); } // b77 mpvelocity77: S12 to the player himself (server-velocity.js)
    }
    remoteVehicles?.noteRiders(message.players.filter(p => p.id !== multiplayer.id && typeof p.riding === 'string').map(p => p.riding)); // b85 boatseat85: another rider's S1B attach
    flying = self.flying; grounded = self.grounded;
    motion.prevYSize = motion.ySize; motion.ySize = self.ySize ?? 0;
    motion.sneaking = self.sneak;
    motion.sprinting = self.sprinting;
    walkFrozen = self.sneak && self.grounded;
    $("#movement-label").textContent = flying ? 'FLYING' : 'WALKING';
    mpRiding = self.riding || false; // b61: seated in a vehicle the server carries
    playerBody.tick({ position, previous, yaw, pitch, swinging: self.swing > 0, riding: !!mpRiding, motion: { x: velocity.x, y: velocity.y, z: velocity.z, onGround: grounded, frozen: walkFrozen } /* b70 cape */ });
    if (playerRenderer) { remotePlayers?.applySkin(playerRenderer, self.skin); remotePlayers?.applyCape(playerRenderer, self.cape); } // seen in F5; b71 mpcapes: the local account's cape on the local body
    if (playerRenderer) playerRenderer.name = self.name; // b70: deadmau5 ears
  }
  survival.time = message.time; weather.restore(message.weather); scene.setTime(message.time);
  for (const t of message.taken ?? []) { // S0D collect item: the item flies to the collector
    const mobWho = t.mob != null ? remoteMobs?.copies.get(t.mob)?.mob ?? t.at : null; // b80 mpcmd80: a mob collector is followed live (blb reads its position each frame); `at` when the copy is gone
    const e = remoteItems.get(t.i), who = mobWho ?? t.at ?? (t.by === multiplayer.id ? position : message.players.find(q => q.id === t.by && !q.far) /* b73 streamfix73: far rows are list entries only */) /* b79 mplanes79: `at` is a mob collector's place */;
    if (e && who) scene.drops.pickup(e, who, mobWho ? MOB_PICKUP_LIFT : PLAYER_PICKUP_LIFT); // b80 mpcmd80: posY + yOffs(-0.5): a mob's posY is its feet
    if (e && t.partial) takenDrops.add(t.i); // b61: the remainder of a partly taken stack vanishes on every client, as natively
  }
  if (message.itrack || itrackClient.size) { itrackClient.tick(message.itrack, world, position); Object.assign(message, itrackClient.lists()); } // b72 mpcadence72: item / orb packets, client physics between them
  if (message.xp || remoteOrbs.size) syncMultiplayerOrbs(message.xp ?? []);
  if (message.items || remoteItems.size) syncMultiplayerItems(message.items ?? []);
  chestRenderer.sync(world, survival.chests, undefined, survival.enderTiles);
  mpPlayerRows = message.players;
  remotePlayers?.sync(message.players, multiplayer.id);
}
// S36 open sign editor: the tile is the one the S33 description made (editable here, as the native client sets it); closing the editor sends C12.
function openMultiplayerSign({ x, y, z }) {
  if (!multiplayer?.ready || !active?.remote || !isSign(world.get(x, y, z)) || screen !== 'playing') return;
  const tile = signs.tile(x, y, z) ?? signs.create(x, y, z);
  tile.editable = true; screen = 'inventory'; mining = null; mineHeld = false;
  const client = multiplayer;
  openSignEditor(signEditHost(gui, { close: resume, markUnsaved: () => {} }), signs, tile, world, text => { tile.editable = false; client.updateSign(x, y, z, text); });
}
// S2D open window (ContainerBeacon): the tile entity data comes from the server; the payment slot and the picks are sent as they change.
function openMultiplayerBeacon({ x, y, z, levels, primary, secondary, payment }) {
  if (!multiplayer?.ready || !active?.remote || world.get(x, y, z) !== BEACON || screen !== 'playing') return;
  const tile = beacons.ensure(x, y, z);
  Object.assign(tile, { levels: Number.isInteger(levels) ? levels : -1, primary: primary | 0, secondary: secondary | 0, payment: payment ? { id: payment.id, count: 1, damage: payment.damage | 0 } : null });
  useBeacon(`${x},${y},${z}`);
  containerView.remote = { client: multiplayer, x, y, z, sent: payment?.id ?? null };
}
// S2D open window for a chest, furnace, dispenser, hopper, brewing stand or ender chest: the singleplayer container predicts the clicks (C0E), the
// server answers with S30 / S2F / S32 / S31 (client-containers.js). Closing sends C0D through containerView.remote; the server throws the held stack.
let mpWindow = null;
// b60 (client-containers.js buildStation): what the enchanting table and the anvil read from the game.
const mpStation = { experienceLevel: () => experience.level, itemName: native => { const stack = nativeStackToLive(native); return stack ? stackName(stack, ITEMS) : ''; },
  nameField: name => { const field = $('#anvil-name'); if (field) field.value = anvilName(name); } };
function onMultiplayerWindow(m) {
  const client = multiplayer;
  if (!client?.ready || !active?.remote) return;
  if (m.type === 'openWindow') {
    if (screen !== 'playing') { client.closeWindow(); return; }
    const built = buildWindow(m, { survival, world, station: mpStation, crafted: (stack, n) => statsLive.crafted(stack, n), mobs: remoteMobs });
    if (!built) { client.closeWindow(); return; }
    openContainer(built.container, built.kind, built.key);
    containerView.remote = { client, window: true };
    wireClicks(built.container, client, m.windowId);
    wireStation(built.container, client, m.windowId, built.kind); // C11 / MC|ItemName
    if (built.kind === 'anvil') { const field = $('#anvil-name'); field.oninput = () => { field.value = anvilName(field.value); built.container.setName(field.value); refreshContainer(); }; }
    mpWindow = { ...built, windowId: m.windowId, survival, client };
    client.windowInventory(m.windowId, inventoryWire(survival.inventory));
    return;
  }
  if (!mpWindow || m.windowId !== mpWindow.windowId) return;
  if (m.type === 'windowClose') { if (containerView?.container === mpWindow.container) { containerView.remote = null; resume(); } mpWindow = null; return; } // S2E
  if (containerView?.container === mpWindow.container) { applyWindow(m, mpWindow); refreshContainer(); }
}
// b60 window 0 (client-inventory.js): S2F / S30 / S32 for the inventory screen and armour; `invBroke` is the breaker's own renderBrokenItemStack (sound, 5 crumbs).
function onMultiplayerInventory(m) {
  if (m.type === 'invBroke') {
    if (!Number.isInteger(m.item)) return;
    statsLive.broken(m.item);
    sounds.play("random.break", { volume: 0.8, pitch: breakSoundPitch(weather.random) });
    itemCrumbs(scene.fx, 5, "iconcrack_" + m.item, playerEye(), playerRandom);
    return;
  }
  const r = applyInv(m, { inventory: survival.inventory, container: containerView?.remote?.inv ? containerView.container : null, client: multiplayer, mpInv });
  if (r.hotbar) renderHotbar();
  if (r.container && containerView?.remote?.inv) refreshContainer();
}
const MP_SOUNDS = new Set(['tile.piston.out', 'tile.piston.in', 'random.eat', 'random.drink', 'random.burp', 'random.pop', 'random.orb', 'random.break', 'game.player.hurt', 'game.player.die', 'fire.ignite', 'random.successful_hit', 'random.fizz']); // b75: the server's bucket fizz and lava-water fizz; b73: successful_hit is the S2B reason 6 ding to an arrow's player shooter; b61: fire.ignite: flint and steel is the server's; another player's hurt / death sound (S29)
async function joinMultiplayer(settings) {
  if (multiplayer) throw new Error('A connection is already open.');
  const client = new DedicatedClient({
    onTick: applyMultiplayerTick, onMobs: packets => remoteMobs?.apply(packets), onVehicles: m => remoteVehicles?.apply(m), onDisp: message => (message.type === 'fishHooks' || message.type === 'fishFx' ? remoteFishing : remoteDispense)?.apply(message), onBlocks: message => applyMultiplayerCells(message.changes),
    onCollect: message => collectMultiplayerStack(message.stack),
    onSlot: message => { applySlots(survival.inventory, message, mpInv); if (eating && slotReplacesUse(message, survival.inventory.current)) eating = null; /* b65 mpuse2: S2F replaces the held stack object, which ends the item use */ renderHotbar(); }, // S2F set slot
    onAux: message => { for (const e of message.events ?? []) if (recordAux(e, mpRecord)) { /* b66 mpbooks: S28 1005 */ } else if (e.id === 2001 && Number.isInteger(e.data)) multiplayerBreakFx([e.x, e.y, e.z], e.data & 4095, e.data >> 12); else if ((e.id === 1020 || e.id === 1021) && [e.x, e.y, e.z].every(Number.isFinite)) sounds.play(e.id === 1020 ? 'random.anvil_break' : 'random.anvil_use', { volume: 1, pitch: Math.random() * 0.1 + 0.9, position: { x: e.x + .5, y: e.y + .5, z: e.z + .5 } }); else dispenserAux(e, { play: (name, x, y, z, volume, pitch) => sounds.play(name, { position: { x, y, z }, volume, pitch }), smoke: (...a) => scene.fx.spawn('smoke', ...a), listener: () => ({ x: position.x, y: position.y + PHYSICS.eye, z: position.z }), sparkle: (x, y, z) => boneMealSparkles(scene.fx, world.get(x, y, z), x, y, z, sparkleHeight(world, x, y, z), itemRand) }); }, // b66 sparkle: bone meal 2005; b63 listener: the wither spawn 1013; 2001 break; 1020 / 1021 anvil sounds; 1000-1002 and 2000 dispenser effects (b60)
    onCrack: message => { for (const c of message.cracks ?? []) scene.effects.mobCrack(c.id, [c.x, c.y, c.z], c.stage); }, // S25 from other players' digs, one overlay per breaker
    onSound: message => { for (const s of message.sounds ?? []) if ((MP_SOUNDS.has(s.name) || isMobSound(s.name) || isBlockSound(s.name)) && [s.x, s.y, s.z, s.volume, s.pitch].every(Number.isFinite)) sounds.play(s.name, { position: { x: s.x, y: s.y, z: s.z }, volume: s.volume, pitch: s.pitch }); }, // S29 from other players' eating
    onSignEditor: openMultiplayerSign, onBeaconWindow: openMultiplayerBeacon, onWindow: onMultiplayerWindow, onInv: onMultiplayerInventory,
    onScoreboard: message => applyScoreboardMessage(mpBoard, message), // b64 mpscoreboard: S3B / S3C / S3D / S3E
    onStats: message => { applyStatsMessage(stats, message); const w = statsWaiter; statsWaiter = null; w?.(); }, // b63 mpstats: S37 fills the Statistics screen
    onChat: (message) => printChat(chatDisplay(message)), // S02PacketChat: the component JSON the server sent, else the legacy line
    onPlayerOp: applyServerPlayerOp,
    onDismount: message => applyDismount(message, { setLook: (y, p) => { yaw = y; pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, p)); }, position, previous, velocity, motion, setRiding: on => { mpRiding = on; } }), // b99 horse99: S08 / S1B / S08
    onDimRespawn: message => multiplayerDimension(client, settings, message), // b61 mpnether: S07 Respawn, the server moved this player to another dimension
    onHealthFx: applyHealthFx,
    onHealth: message => { const r = applyHealthMessage(survival, message); if (r.hotbar) renderHotbar(); renderVitals(); if (r.died && screen !== 'dead') die(); }, // S06: the server's health, food and saturation; health 0 opens the death screen
    onClose: reason => { if (multiplayer === client) { leaveToTitle(false); gui.show(disconnectedScreen({ headingKey: disconnectHeading(true), message: reason, back: showMultiplayer })); } }, // b68 mpping: GuiDisconnected (disconnect.lost)
  });
  client.onUseDone = () => { eating = finishPredictedUse(eating, { foodEffects: eatEffects, sound: (name, options) => sounds.play(name, options) }); }; // b65 lead: S19 status 9, EntityPlayer.handleHealthUpdate(9) -> onItemUseFinish: updateItemUse(16), then clearItemInUse (the stack itself comes in the S2F that follows)
  client.onChunks = m => { if (multiplayer?.ready && active?.remote) applyChunkMessage(m, { world, scene, blockCount: BLOCKS.length, entities: cols => { remoteMobs?.dropColumns(cols); remoteVehicles?.dropColumns(cols); remotePlayers?.dropColumns(cols); /* b73 streamfix73 */ } /* b72 mpstream72 */, tiles: list => applyTiles(list, { world, signs, skulls: SKULLS, beacons, spawners, chests: survival.chests, enders: survival.enderTiles, commandBlocks: redstoneRuntime?.commandBlocks /* b80 mpcmd80 */ }), dropTiles: cols => dropTilesIn(cols, { signs, skulls: SKULLS, beacons, spawners, chests: survival.chests, enders: survival.enderTiles, pistons: remotePistons }) /* b73 streamfix73: Chunk.onChunkUnload drops the tile entities */ }); }; // b71 mpchunks: S26 bulk columns and S21 unloads
  connectMaps(); client.onMaps = m => applyMapMessage(m); // b69 mpmaps: S34 map updates fill the page's map store (multiplayer/client-maps.js)
  client.onMusic = e => noteEvent(e, { sound: (name, x, y, z, volume, pitch) => sounds.play(name, { volume, pitch, position: { x, y, z } }), particle: (...a) => scene.fx.spawn(...a) }); // b66 mpbooks: S24 note block
  client.onAbilities = a => { setAbilitySpeeds(abilitySpeedsOf(a)); setAbilityFlags(a); if (a.respawn) respawnGameType(survival.mode); /* b105 abilities105: S07 follows the S39 */ flying = flyingFromS39(a); }; /* b106 abilities106: S07's new player is not flying */ /* b101 abilities101: handlePlayerAbilities copies the flags verbatim */ // b100 abilities100: S39 on a respawn (code-read only)
  client.onDragonCredits = () => multiplayerCredits(client); // b64 mpdragon: S2B game state 4 (the End poem), then C16 respawn
  client.onBolt = message => remoteLightning?.apply(message); // b66 mplightning: the server's lightning bolt
  client.onTabReply = options => chatUi.tabReply(options); // b69 mptabcomplete: S3A
  client.onSleep = mpSleepMessage; // b66 mpsleep: S0A / S0B / bed messages
  if (bedSleep.sleeping || bedSleep.timer) { bedSleep.reset(); hideBedScreen(); }
  multiplayer = client; mpBoard.reset(); // b64 mpscoreboard: a fresh replica for this server
  try {
    const welcome = await client.connect({ url: settings.url, session: settings.session });
    localStorage.setItem('mc-web-server', JSON.stringify({ name: settings.api.account?.name ?? '' }));
    const snapshot = welcome.world, prepared = restoreReplica(snapshot);
    const self = snapshot.players.find(p => p.id === client.id);
    streamStorage?.dispose(); streamStorage = null;
    const record = { id: 'remote-' + client.id, remote: true, name: 'ledoge0 — Multiplayer', seed: snapshot.seed,
      biome: snapshot.biome, generationVersion: snapshot.generationVersion, mode: clientModeOf(snapshot, welcome.self), ...abilityRecordFields(welcome.abilities, clientModeOf(snapshot, welcome.self)), difficulty: 0, /* b100 abilities100: own game mode and S39 speeds */
      position: { ...self, yaw: welcome.self.yaw, pitch: welcome.self.pitch }, player: { ...welcome.self.player, time: snapshot.time }, experience: welcome.self.experience,
      entities: [], weather: snapshot.weather, allowCommands: false, edits: [], worldSpawn: snapshot.worldSpawn /* b68: the server's /setworldspawn (S05) */, ...(snapshot.hardcore ? { hardcore: true } : {}) /* b77: join hardcore flag: death screen, hearts */ };
    gui.show(downloadTerrainScreen()); await nextPaint();
    await launch(record, prepared, { slice: true });
    if (multiplayer !== client || client.socket.readyState !== WebSocket.OPEN) throw new Error('Disconnected while loading terrain.');
    remoteVehicles = new RemoteVehicles(world); remoteVehicles.fx = { spawn: (...a) => scene.fx?.spawn(...a) }; /* b84 mpboat84 */ remoteVehicles.cleared = (x, y, z, block) => scene.updateBlocks([[x, y, z, block, 0]]); /* b85 boatseat85 */ remoteVehicles.aux = (id, x, y, z, data) => multiplayerBreakFx([x, y, z], data & 4095, data >> 12); /* b86 seat86: the own boat's lily pad 2001 */ remoteVehicles.renderers = { minecart: new MinecartRenderer(scene.scene, scene, remoteVehicles.carts), boat: new BoatRenderer(scene.scene, scene, remoteVehicles.boats), hanging: new HangingRenderer(scene.scene, scene) }; // b61
    remoteMobs = new RemoteMobs(world, { sound: (name, x, y, z, volume, pitch) => sounds?.play(name, { position: { x, y, z }, volume, pitch }), particle: (name, x, y, z, vx, vy, vz) => scene.fx.spawn(name, x, y, z, vx, vy, vz), blockParticle: (id, meta, x, y, z, vx, vy, vz) => scene.particles.spawn("blockcrack", id, meta, x, y, z, vx, vy, vz, [position.x, position.y + PHYSICS.eye, position.z]) /* b67: a golem copy's walking dust */ }); // b60: status sounds, death poof, hearts
    remoteDispense = makeRemoteDispense(); // b61: what the server's dispensers fired
    remoteFishing = new RemoteFishing({ particle: (...a) => scene.fx.spawn(...a) }); // b64 mpstats2
    client.onCritFx73 = m => applyCritFx(m, scene.fx, { mob: id => { const c = remoteMobs?.copies.get(id); return c ? remoteMobs.factory.fxTarget(c.mob) : null; }, player: id => remotePlayers?.entries.get(id)?.state ?? null }); /* b74 mpcombat74: Crit2FX follows the live entity */ // b73 particles73: S0B crit animations
    remotePistons = new ClientPistons({ scene }); client.onPiston = m => remotePistons?.apply(m); // b66 mppistons
    remoteLightning = new RemoteLightning(() => weather, e => sounds.play(e.sound, { volume: e.volume, pitch: e.pitch, position: { x: e.x, y: e.y, z: e.z } })); // b66 mplightning
    remotePlayers = new RemotePlayers(scene, { skinUrl: hash => settings.api.skinUrl(hash), capeUrl: hash => settings.api.capeUrl(hash), board: mpBoard /* b64 mpscoreboard */, seatOf: key => mountSeat(key, { vehicles: remoteVehicles, mobs: remoteMobs }) /* b77 mpvelocity77 */, mountYawOf: (key, t) => mountBodyYaw(key, remoteMobs, t) /* b78 */ });
    applyTiles(snapshot.contTiles ?? [], { world, signs, skulls: SKULLS, beacons, spawners, chests: survival.chests, enders: survival.enderTiles, commandBlocks: redstoneRuntime?.commandBlocks /* b80 mpcmd80 */ }); // b60: chests drawn closed before any block action
    client.start(); client.clientSettings(options); // b72 mpsettings: C15 (all fields, incl. showCape) at join
    itrackClient.clear(); /* b72 mpcadence72 */ syncMultiplayerItems(snapshot.items ?? []);
    sendMultiplayerInput();
    printChat(snapshot.gameMode === 'survival' ? 'Shared Survival world on ledoge0. World border: 128 × 128. Nether portals lead to the Nether; an eye-filled end portal leads to the End (no dragon yet).' : 'Shared Creative world on ledoge0. World border: 128 × 128. Nether portals lead to the Nether; an eye-filled end portal leads to the End (no dragon yet).');
  } catch (error) {
    client.close(); if (multiplayer === client) leaveMultiplayer();
    if (active?.remote) leaveToTitle(false);
    throw error;
  }
}
// b64 mpdragon: the exit portal of the End. GuiWinGame shows the poem and credits, then the client asks to respawn (C16), which the server answers with the Overworld trip.
async function multiplayerCredits(client) {
  if (multiplayer !== client || screen === 'credits') return;
  screen = 'credits'; keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  await showEndCredits();
  if (screen === 'credits') screen = 'playing';
  if (multiplayer === client) client.respawn();
}
// b61 mpnether: S07 Respawn on the dedicated server. The server's `dimRespawn` carries the new world (Overworld or Nether columns) and this player's state;
// the world is swapped as a portal trip does it (openWorld: the terrain screen, then launch). Messages that arrive meanwhile wait in the client's queue
// (client.js apply) until client.start().
async function multiplayerDimension(client, settings, m) {
  if (multiplayer !== client || openingWorld) return;
  openingWorld = true;
  const tripFrom = screen;
  try {
    sounds?.stopStreams(); // Minecraft.loadWorld: the music and records stop between dimensions
    const snapshot = m.world, prepared = restoreReplica(snapshot);
    const self = snapshot.players.find(p => p.id === client.id) ?? m.self.position;
    screen = 'home'; tripLoading = true; keys.clear(); $('#hud').classList.add('hidden');
    gui.show(downloadTerrainScreen()); await nextPaint();
    const record = { id: 'remote-' + client.id, remote: true, name: active?.name ?? 'ledoge0 — Multiplayer', seed: snapshot.seed,
      biome: snapshot.biome, generationVersion: snapshot.generationVersion, mode: clientModeOf(snapshot, m.self), ...abilityRecordFields(m.abilities, clientModeOf(snapshot, m.self), true), difficulty: 0, /* b100 abilities100 */
      position: { ...self, yaw: m.self.yaw, pitch: m.self.pitch }, player: { ...m.self.player, time: snapshot.time }, experience: m.self.experience,
      entities: [], weather: snapshot.weather, allowCommands: false, edits: [], worldSpawn: snapshot.worldSpawn /* b68: the server's /setworldspawn (S05) */, ...(snapshot.hardcore ? { hardcore: true } : {}) /* b77: join hardcore flag: death screen, hearts */ };
    await launch(record, prepared, { slice: true });
    if (multiplayer !== client || client.socket.readyState !== WebSocket.OPEN) throw new Error('Disconnected while loading terrain.');
    remoteItems.clear(); requestedPickups.clear(); takenDrops.clear(); remoteOrbs.clear(); xpOrbs.orbs = []; aimedRemoteMob = null; mpWindow = null;
    remoteVehicles?.clear(); remoteVehicles = new RemoteVehicles(world); remoteVehicles.fx = { spawn: (...a) => scene.fx?.spawn(...a) }; /* b84 mpboat84 */ remoteVehicles.cleared = (x, y, z, block) => scene.updateBlocks([[x, y, z, block, 0]]); /* b85 boatseat85 */ remoteVehicles.aux = (id, x, y, z, data) => multiplayerBreakFx([x, y, z], data & 4095, data >> 12); /* b86 seat86: the own boat's lily pad 2001 */ remoteVehicles.renderers = { minecart: new MinecartRenderer(scene.scene, scene, remoteVehicles.carts), boat: new BoatRenderer(scene.scene, scene, remoteVehicles.boats), hanging: new HangingRenderer(scene.scene, scene) }; aimedRemoteVeh = null; mpRiding = false; remoteDispense = makeRemoteDispense(); // b61 lead: the new dimension's vehicles and dispensed entities (the trip dismounts)
    remoteMobs = new RemoteMobs(world, { sound: (name, x, y, z, volume, pitch) => sounds?.play(name, { position: { x, y, z }, volume, pitch }), particle: (name, x, y, z, vx, vy, vz) => scene.fx.spawn(name, x, y, z, vx, vy, vz), blockParticle: (id, meta, x, y, z, vx, vy, vz) => scene.particles.spawn("blockcrack", id, meta, x, y, z, vx, vy, vz, [position.x, position.y + PHYSICS.eye, position.z]) /* b67: a golem copy's walking dust */ });
    remotePlayers?.clear(); remotePlayers = new RemotePlayers(scene, { skinUrl: hash => settings.api.skinUrl(hash), capeUrl: hash => settings.api.capeUrl(hash), board: mpBoard /* b64 mpscoreboard */, seatOf: key => mountSeat(key, { vehicles: remoteVehicles, mobs: remoteMobs }) /* b77 mpvelocity77 */, mountYawOf: (key, t) => mountBodyYaw(key, remoteMobs, t) /* b78 */ });
    applyTiles(snapshot.contTiles ?? [], { world, signs, skulls: SKULLS, beacons, spawners, chests: survival.chests, enders: survival.enderTiles, commandBlocks: redstoneRuntime?.commandBlocks /* b80 mpcmd80 */ });
    client.start(); client.clientSettings(options); // b72 mpsettings: C15 (all fields, incl. showCape) at join
    itrackClient.clear(); /* b72 mpcadence72 */ syncMultiplayerItems(snapshot.items ?? []);
    sendMultiplayerInput();
  } catch (error) {
    client.close(); if (multiplayer === client) leaveMultiplayer();
    screen = tripFrom; leaveToTitle(false); gui.show(disconnectedScreen({ headingKey: disconnectHeading(client.id !== undefined), message: String(error?.message ?? error), back: showMultiplayer })); // b68 mpping: connect.failed before the welcome, else disconnect.lost
  } finally { openingWorld = false; tripLoading = false; }
}
// The 1.7.10 menu screens (menus.js) drawn over the game in #gui.
const menuContext = {
  get options() { return options; },
  bindings: binds,
  get worlds() { return worlds; },
  worldsError: () => worldsError, // GuiSelectWorld -> GuiErrorScreen "Unable to load worlds"
  get achievements() { return achievements; },
  get stats() { return stats; },
  icon: (id, damage) => icon(id, damage),
  splashes: "",
  saveOptions,
  exportOptionsTxt,
  importOptionsTxt,
  soundLevel: (k) => soundLevel(options.soundLevels, k),
  makeRecord,
  launch: openWorld,
  multiplayer: showMultiplayer,
  isRemote: () => !!multiplayer,
  requestStats: (done) => { if (!multiplayer?.requestStats) return false; statsWaiter = done; multiplayer.requestStats(); return true; }, // b63 mpstats
  canSingleplayer: () => worldWriterAvailable,
  exportWorld: chooseExport,
  importWorld: () => $("#file-input").click(),
  importFolder: chooseSaveFolder,
  activeWorld: () => active,
  deleteWorld,
  renameWorld,
  makeEndless,
  resume,
  goHome,
  toggleFullscreen,
  chooseCape: () => chooseCapeFile(spCapeStore), clearCape: () => spCapeStore.clear(), hasCape: () => !!spCapeStore.get(), // b72 spcapes: offline cape
  chooseSkin: () => chooseSkinFile(spSkinStore), clearSkin: () => spSkinStore.clear(), hasSkin: () => !!spSkinStore.get(), // b73 skins73: offline skin
  // GuiOptions "Super Secret Settings...": EntityRenderer.activateNextShader plus a random animals/blocks/mobs/players/weather sound.
  superSecret: () => {
    scene?.post.activateNextShader();
    const event = randomSuperSecretEvent(sounds?.manifest?.events ?? {});
    if (event) sounds.play(event, SUPER_SECRET_SOUND);
  },
  inGame: () => screen !== "home",
  notice: toast,
  lanOpen: () => lan.public || !!multiplayer,
  copyText: (text) => { try { navigator.clipboard?.writeText(text); } catch {} },
  // GuiShareToLan "Start LAN World": displayGuiScreen(null), shareToLAN, then commands.publish.started (or failed) in chat.
  shareToLan: (mode, cheats) => {
    resume();
    const port = lan.share(mode, cheats);
    printChat(port != null ? tr("commands.publish.started", port) : tr("commands.publish.failed"));
    printChat("§7" + LAN_NOTICE);
  },
  // Minecraft.displayGuiScreen(null): back to the game, or the title screen without a world.
  closeScreen: () => (screen === "home" ? gui.show(menus.mainMenu()) : resume()),
};
const gui = new Gui($("#gui"), {
  scale: () => guiScale(innerWidth, innerHeight, Number(options.guiScale) || 0),
  // GuiButton.func_146113_a: gui.button.press at volume 0.25, pitch 1.
  sound: () => sounds?.play("gui.button.press", { volume: 0.25, pitch: 1 }),
  notice: toast,
  inGame: () => screen !== "home",
  // Minecraft.refreshResources, in place: the page and the running world stay (resource-refresh.js).
  reloadResources: () => refreshResources(),
});
const menus = createMenus(gui, menuContext);
// Selected resource packs (resource-packs.js): their lang entries replace the menu strings; textures and sounds are served by the worker.
initResourcePacks(options, LANG).then(async () => {
  // Languages (lang.js): the installed manifest, the saved language, Force Unicode Font, then glyph_sizes.bin and ascii.png widths.
  setFontAnaglyph(options.anaglyph); // FontRenderer's constructor reads GameSettings.anaglyph once: the § colour table is fixed for the session
  await loadLanguageManifest();
  setForceUnicodeFont(options.forceUnicodeFont);
  await selectLanguage(options.language || "en_US");
  await loadFontResources();
  gui.screen && gui.build();
});
onFontChange(() => gui.screen && gui.build());
// In-place refresh (resource-refresh.js): the textures of three.js and the CSS sprites reload by themselves; these re-read the rest.
onResourcesRefreshed(async () => { await initResourcePacks(options, LANG); await selectLanguage(options.language || "en_US"); await loadFontResources(); gui.screen && gui.build(); });
onResourcesRefreshed(() => scene?.textures.reload());
onResourcesRefreshed(() => scene?.reloadStrips());
onResourcesRefreshed((gen) => scene?.clouds?.reload(gen)); // clouds.png grid (an Image outside the TextureLoader registry)
onResourcesRefreshed(() => sounds?.refreshPacks?.());
addEventListener("resize", () => gui.build());

// `columns`: the active streamed world's edited column records (world-storage.js).
async function persist(columns = []) {
  if (!worldWriterAvailable || worldsError) return false; // an unread shelf is never overwritten with the empty list
  try {
    await writeWorldShelf(worlds, localStorage, storageKey, columns);
    return true;
  } catch {
    if (!exiting) toast("Device storage is unavailable or full. Export your world to keep a copy.");
    return false;
  }
}
function makeRecord(p) {
  return {
    id: crypto.randomUUID(),
    name: p.name.slice(0, 40),
    // The save folder GuiCreateWorld derived from the name (menu-screens.js folderName).
    ...(typeof p.folder === "string" && p.folder ? { folder: p.folder.slice(0, 80) } : {}),
    seed: String(p.seed).slice(0, 80),
    biome: p.biome || "meadow",
    mode: p.mode === "survival" ? "survival" : "creative",
    // WorldInfo.hardcore (GuiCreateWorld's Hardcore mode: Survival, locked on Hard, one life; hardcore.js).
    ...(p.hardcore === true ? { hardcore: true } : {}),
    // WorldInfo.allowCommands (GuiCreateWorld "Allow Cheats"). Records saved before 0.42.0 have no flag and read as
    // WorldInfo(NBTTagCompound) does: cheats on for a creative world, off for survival (commands.js cheatsAllowed).
    ...(typeof p.allowCommands === "boolean" ? { allowCommands: p.allowCommands } : {}),
    // Version 11 adds full Java population; 14 (finite) and 15 (streamed) add villages, strongholds and
    // temples; 16 (streamed) uses the native mutated-biome class rule in the biome layers; 18 (streamed) adds the native world spawn walk; 20 (streamed, new worlds) adds the population's neighbour callbacks (java-world.js). Finite worlds stay on 14,
    // the earlier biome rule. Saves retain their existing generator.
    // Default, Large Biomes and Amplified worlds are streamed (endless) with the matching WorldType generator.
    generationVersion: p.biome === "javaStreamed" ? (p.mapFeatures === false ? 21 : 20) : isJavaLandscape(p.biome) ? 14 : 8,
    ...(p.biome === "javaStreamed" ? { worldType: streamedWorldType(p.worldType) } : {}),
    // Superflat: the FlatGeneratorInfo string (WorldInfo.generatorOptions), normalised as ass.toString writes it.
    ...(p.biome === "javaStreamed" && p.worldType === "flat" ? { generatorOptions: normalizeFlatOptions(p.generatorOptions) } : {}),
    // GuiCreateWorld "Bonus Chest": WorldInfo.isBonusChestEnabled; the chest is placed once (bonusChestPlaced).
    ...(p.bonusChest === true ? { bonusChest: true } : {}),
    // GuiCreateWorld "Generate Structures" off: WorldInfo.isMapFeaturesEnabled false (generation 21: population without structure generators).
    ...(p.biome === "javaStreamed" && p.mapFeatures === false ? { mapFeatures: false } : {}),
    edits: [],
    updated: Date.now(),
    version: 1,
  };
}
function toast(message) {
  // Bitmap glyph path (bitmap-text.js) at the GUI scale instead of the page face; the message is plain text.
  const el = $("#toast");
  el.className = "mc-text";
  el.style.setProperty("--u", `${guiScale(innerWidth, innerHeight, Number(options.guiScale) || 0)}px`);
  el.innerHTML = bitmapHtml(String(message), 0xffffff);
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $("#toast").classList.remove("show"), 4000);
}
// Block.SoundType through block-sounds.js: RenderGlobal.playAuxSFX 2001 for a break, ItemBlock.onItemUse for a placement
// (ItemDoor, ItemBed, ItemSign, ItemRedstone and ItemSeeds place silently), both at the cell's centre.
function sound(place, block = target ? world.get(...target.block) : 3, at) { // b76: `at` is also the broken cell for a bucket that replaces a plant
  if (place && (placesSilently(block) || mutePlaceSound)) return; // mutePlaceSound: the client half already played this placement's sound (b55 instantbreak)
  const s = place ? placeSound(block) : breakSound(block), cell = place ? at ?? target?.adjacent ?? target?.block : at ?? target?.block; // b75: `at` is the placed cell (a replaced snow layer or tall grass is the clicked cell)
  sounds?.play(s.name, { volume: s.volume, pitch: s.pitch, position: cell && { x: cell[0] + 0.5, y: cell[1] + 0.5, z: cell[2] + 0.5 } });
}
const compassIcon = () => `<span class="vanilla-item-icon creative-strip" style="--strip:url('${COMPASS_STRIP}');--frames:var(--compass-frames,${COMPASS_FRAMES})" aria-hidden="true"></span>`;
function icon(id, damage = 0, stack) {
  const item = ITEMS[id];
  if (!id || !item) return '<span class="empty-hand">·</span>';
  // ItemPotion layers: potion_overlay tinted by the liquid colour under the untinted bottle (splash bottle for splash values).
  if (id === 385) return `<span class="vanilla-item-icon tinted-item" style="--tint:#${(damageColor(damage | 0) & 0xffffff).toString(16).padStart(6, "0")};--base:url('/media/1.7.10/items/potion_overlay.png')" aria-hidden="true"><i></i><img src="/media/1.7.10/items/${(damage | 0) & 16384 ? "potion_bottle_splash" : "potion_bottle_drinkable"}.png" alt=""></span>`;
  if (id === ITEM_SPAWN_EGG) return spawnEggIconHtml(damage); // spawn-eggs.js: primary and secondary colour layers
  if (id === ITEM_FIREWORK_STAR) { const p = itemPasses(id, damage | 0, itemPassColor(stack ?? { id })); return `<span class="vanilla-item-icon tinted-item" aria-hidden="true"><i style="--tint:#ffffff;--base:url('${p.base}')"></i><i style="--tint:#${p.color.toString(16).padStart(6, "0")};--base:url('${p.overlay}')"></i></span>`; } // b82: ItemFireworkCharge's two passes
  if (id === ITEM_COMPASS) return compassIcon();
  // Tinted flat block items (grass, fern, vine, lily pad, double plants): the grey blocks-sheet icon times getRenderColor, as RenderItem draws it (item-passes.js), not a baked image.
  const flatTint = itemPasses(id, damage | 0);
  if (flatTint && !flatTint.overlay && flatTint.base.startsWith("/media/1.7.10/blocks/"))
    return `<span class="vanilla-item-icon tinted-item" style="--tint:#${flatTint.color.toString(16).padStart(6, "0")};--base:url('${flatTint.base}')" aria-hidden="true"><i></i></span>`;
  if(item.block)return `<img class="vanilla-item-icon vanilla-block-icon" src="${scene.textures.icon(id, damage)}" alt="" aria-hidden="true">`;
  // Leather armor multiplies its base layer by display.color; the overlay stays untinted.
  if (item.tint)
    return `<span class="vanilla-item-icon tinted-item" style="--tint:${itemTint(item,stack)};--base:url('/media/1.7.10/items/${item.texture}.png')" aria-hidden="true"><i></i><img src="/media/1.7.10/items/${item.overlay}.png" alt=""></span>`;
  if (!item.block && itemTexture(id, damage))
    return `<img class="vanilla-item-icon" src="${itemTexture(id, damage)}" alt="" aria-hidden="true">`;
  if (!item.block)
    return `<span class="item-icon ${item.kind ? "tool-icon" : ""}" style="--item:${item.color}" aria-hidden="true">${item.glyph}</span>`;
  return `<span class="block-icon b${id}" style="--block:${item.color};--top:${item.top || item.color}"><i></i></span>`;
}
const heldId = () => survival.held?.id || 0;
const recordHud = createRecordHud(document.body);
// b66 mpbooks: S28 1005 (RenderGlobal.playRecord) and S24 on a note block over a connection (multiplayer/client-music.js)
// RenderGlobal.playRecord (bma.a, bytecode-read + executed: spexec78-reference.json): the HUD lookup ItemRecord.getRecord("records.<name>") finds nothing (the map is keyed by the bare name), so no "Now playing" line.
const mpRecord = { play: (item, x, y, z) => { sounds.playRecord(item ? recordSound(discName(item), x, y, z) : null, x, y, z); } };
// Item, stack count and durability overlays, as RenderItem draws them.
function stackHtml(s, count = s?.count) {
  if (!s) return "";
  return withGlint(icon(s.id, rawIconDamage(s) ?? s.damage, s), s, ITEMS[s.id]) + (count === 0 ? zeroCountHtml() : countHtml(count)) + durabilityBar(s.damage, ITEMS[s.id]?.durability);
}
function stackLabel(s) {
  if (!s) return "Empty";
  const item = ITEMS[s.id];
  return (stackName(s, ITEMS) || "Item") + (s.count > 1 ? " ×" + s.count : "") + (item?.durability && s.damage ? `, durability ${item.durability - s.damage} of ${item.durability}` : "");
}
function renderHotbar() {
  const inv = survival.inventory;
  $("#hotbar").innerHTML = inv.main.slice(0, 9).map((s, i) =>
    `<button class="slot ${i === inv.current ? "selected" : ""}" data-slot="${i}" aria-label="Select ${s ? esc(stackLabel(s)) : "empty hand"}" aria-pressed="${i === inv.current}">${s ? stackHtml(s) : ""}<small>${i + 1}</small></button>`,
  ).join("");
  document
    .querySelectorAll("#hotbar [data-slot]")
    .forEach((b) => (b.onclick = () => selectSlot(+b.dataset.slot)));
}
function selectSlot(i) {
  survival.inventory.current = (i + 9) % 9;
  eating = null;
  mining = null;
  renderHotbar();
  showHeldName();
}
function showHeldName() {
  const held = survival.held;
  clearTimeout(showHeldName.timer);
  // GuiIngame draws the highlighted item name only for a held stack: an empty hand (air) shows nothing.
  if (!held?.id || held.count <= 0) { $("#block-label").classList.remove("visible"); return; }
  $("#block-label").innerHTML = bitmapHtml(stackName(held, ITEMS) || ITEMS[held.id]?.name || "");
  $("#block-label").classList.add("visible");
  showHeldName.timer = setTimeout(
    () => $("#block-label").classList.remove("visible"),
    1300,
  );
}
let shellDispose = null;
function closeModal() {
  closeContainer();
  shellDispose?.(); shellDispose = null;
  $("#modal").classList.remove("gui-shell");
  $("#modal").classList.add("hidden");
  $("#modal").innerHTML = "";
}
// A GuiContainer host (the former page dialog, without its title bar and close button) (container-screens.js places the panel).
function containerShell(kind, body, extra, opts, mode = kind) {
  eating = null;
  keys.clear();
  if (screen === "playing") screen = "paused";
  if (document.pointerLockElement) document.exitPointerLock();
  shellDispose?.();
  $("#modal").innerHTML = shellHtml(extra, (opts.noLabels ? "" : labelsHtml(kind, opts)) + body);
  $("#modal").classList.remove("hidden");
  shellDispose = placeShell($("#modal"), mode, opts);
  $("#modal").querySelector("button,input")?.focus();
}
// Port-only build notes (no 1.7.10 screen, no trigger element in index.html today): glyph text on a Gui screen.
function notes() {
  if (document.pointerLockElement) document.exitPointerLock();
  if (screen === "playing") screen = "paused";
  gui.show(notesScreen({ notes: NOTES, openLink: (url) => window.open(url, "_blank", "noopener"), back: () => (screen === "home" ? gui.show(menus.mainMenu()) : pause()) }));
}
// GameSettings.setOptionValue / setOptionFloatValue: apply a change from the menu screens and
// save the device preferences (options.txt).
function saveOptions() {
  if (multiplayer?.ready) multiplayer.clientSettings(options); // b72 mpsettings: C15 on change (showCape sets the hide-cape flag)
  options.particles = particleSetting(options.particles);
  options.difficulty = difficultySetting(options.difficulty);
  options.guiScale = (Number(options.guiScale) || 0) & 3;
  scene.camera.fov = options.fov;
  scene.camera.updateProjectionMatrix();
  scene.setDistance(renderDistanceBlocks(options.distance));
  scene.setGamma(Number(options.gamma) || 0);
  scene.setRenderSettings(options);
  chat.applySettings(options);
  sounds.updateVolumes();
  updateParticleOptions();
  updateDifficulty();
  updateGuiScale();
  options.keyBindings = binds.saved();
  try {
    localStorage.setItem("blockworld.settings", JSON.stringify(options));
    localStorage.setItem("blockworld.options.txt", writeOptionsTxt(options));
  } catch {}
}
// Controls screen "Export"/"Import": a browser-only helper (not part of 1.7.10, whose options.txt lives in the game folder). Export
// downloads the native-format file the mirror already holds; import runs GameSettings.loadOptions over the current settings
// (options-txt.js). The resource pack selection is kept as it is: changing it would need a pack refresh.
function exportOptionsTxt() {
  options.keyBindings = binds.saved();
  downloadBlob(new Blob([writeOptionsTxt(options)], { type: "text/plain" }), "options.txt");
  toast("options.txt exported (browser-only helper).");
}
function importOptionsTxt() {
  const input = document.createElement("input");
  input.type = "file"; input.accept = ".txt,text/plain";
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const { options: next, skipped } = applyOptionsTxt(options, await file.text());
      next.resourcePacks = options.resourcePacks;
      const keys = new KeyBindings(next.keyBindings);
      Object.assign(options, next);
      binds.codes = keys.codes; binds.resetHash(); binds.releaseAll();
      saveOptions();
      gui.screen && gui.build();
      toast(`options.txt imported (browser-only helper)${skipped.length ? `, ${skipped.length} line(s) skipped` : ""}.`);
    } catch (err) { toast("options.txt import failed: " + (err.message ?? err)); }
  };
  input.click();
}
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("Fullscreen is unavailable in this browser.");
  }
}
// GuiYesNo from GuiSelectWorld: remove the world from the shelf and its streamed chunks.
async function deleteWorld(record) {
  const before = worlds;
  worlds = worlds.filter((w) => w.id !== record.id);
  if (!await persist()) { worlds = before; return; }
  // Every storage id the world occupies: its own columns/runtime/containers and the `${id}~-1` / `${id}~1` dimension views.
  const failed = await deleteWorldStorage(record, deleteStoredWorld);
  if (failed.length) toast('World removed from the shelf; its stored data could not be cleared.');
}
// Browser addition (endless-world.js): a streamed copy of a finite Java world, listed beside the original.
async function makeEndless(record) {
  if (!canGoEndless(record)) return;
  const name = `${record.name || "World"} (Endless)`.slice(0, 40), before = worlds;
  const copy = endlessCopy(record, { id: crypto.randomUUID(), name, folder: folderName(name, (s) => worlds.some((w) => w.folder === s)) });
  worlds = [copy, ...worlds];
  if (!await persist()) { worlds = before; return; }
  toast("Endless copy created.");
}
// GuiRenameWorld: the display name changes; the save folder keeps its name.
async function renameWorld(record, name) {
  record.folder ??= folderName(record.name || "World");
  record.name = name.slice(0, 40);
  if (active?.id === record.id) $("#world-label").textContent = record.name;
  await persist();
}

let pendingSave = null, saveFailed = false, exiting = false;
function save() {
  if (active?.remote) return;
  if (!active || !world || screen === "home") return;
  if (!world.streaming) active.edits = [...world.edits];
  if (world.streaming) active.editSequence = world.nextEditOrder;
  if (world.population) active.populatedColumns = world.saveClaimedColumns();
  active.position = { x: position.x, y: position.y, z: position.z, yaw, pitch };
  active.portalState = dims.state.save();
  active.player = survival.serialize();
  active.playerState = { onGround: grounded === true, fallDistance, hurtTime: survival.hurtTime, deathTime: screen === "dead" ? Math.min(deathTime, 20) : 0, sprinting: !!motion.sprinting, motion: mobs?.ai?.player ? [mobs.ai.player.motion.x, mobs.ai.player.motion.y, mobs.ai.player.motion.z] : undefined }; // level.dat Player: OnGround, FallDistance, HurtTime, DeathTime and the sprint modifier (region-export.js levelNbt)
  active.achievements = achievements.save();
  active.stats = stats.save();
  active.scoreboard = scoreboardToJSON(scoreboard);
  active.drops = items.serialize();
  active.projectiles = projectiles.serialize();
  active.eyes = eyes.serialize();
  active.maps = maps.serialize();
  active.rockets = rockets.serialize();
  active.fishing = fishing.serialize();
  active.thrownPotions = mobs?.potions?.serialize() ?? [];
  active.fireballs = [...(mobs?._fireballs?.serialize(world.dimension ?? 0) ?? []), ...(mobs?._skulls?.serialize(world.dimension ?? 0) ?? [])]; // fireballs.js; tagged with the dimension they fly in
  active.arrows = arrows.serialize();
  // EntityTNTPrimed.writeEntityToNBT keeps only the fuse (plus Entity's position and motion).
  active.tnt = primed.map((e) => ({ x: e.x, y: e.y, z: e.z, vx: e.vx, vy: e.vy, vz: e.vz, fuse: e.fuse, fire: e.fire | 0, ...entityBaseSave(e), ...saveTntPlacer(e) })); // b82 fireext82: Entity's Fire (moveEntity's counter); b87 summon87: Entity.writeToNBT's other keys (entity-base-nbt.js)
  active.weather = weather.saveWeather(); // while in the Nether/End: the Overworld's timers, which keep running (weather.js awayOverworld)
  active.bed = bedSleep.save();
  active.flying = flying && survival.creative ? true : undefined;
  active[simulationKey(world.dimension)] = weather.saveSimulation();
  if (weather.overworld) active.worldRandom = weather.saveOverworldSimulation(); // the Overworld's World.rand/updateLCG stay in worldRandom; each other dimension keeps its own (dimension state `simulation`)
  active.fluidTicks = fluids.save();
  active.fireTicks = fire.save();
  if (redstoneRuntime) { active.redstone = redstoneRuntime.save(); active.pistons = redstoneRuntime.pistons.save(); active.commandBlocks = redstoneRuntime.commandBlocks.save(); active.musicTiles = redstoneRuntime.music.save(); }
  // Chunk.InhabitedTime (one value stands for every chunk; see difficulty.js).
  active.inhabited = inhabited.save(survival.time);
  // Items on the cursor or in a crafting grid return to the saved inventory, as closing the screen would.
  const pending = pendingContainerStacks(containerView);
  if (pending.length) {
    const copy = new Survival(active.player, survival.mode),
      left = pending.filter((s) => (copy.inventory.add(s), s.count > 0));
    active.player = copy.serialize();
    if (left.length) active.drops.push(...left.map((stack) => ({ stack, x: position.x, y: position.y, z: position.z, age: 0, delay: 0 })));
  }
  active.mode = survival.mode;
  delete active.hotbar;
  delete active.selected;
  active.entities = mobs?.serialize() || [];
  if (mobs?.saveTotalTime() !== undefined) active.totalTime = mobs.saveTotalTime();
  active.villages = mobs?.villages.toJSON();
  active.farms=farming?.serialize()||[];
  active.pots=serializePots(world);
  active.experience=experience.serialize();active.xpOrbs=xpOrbs.serialize();
  active.falling=falling?.serialize()||[];
  active.fallingTicks = falling?.save();
  // Live spawner and minecart state; regeneration never refills them (structure-simulation.js).
  if (spawners || minecarts) Object.assign(active, saveStructureEntities({ spawners, minecarts }));
  // Boats and the mounted state: only written when a boat exists, so older saves stay byte-identical.
  if (boats?.carts.length) active.boats = boats.toJSON(); else delete active.boats;
  active.hanging = hanging.toJSON();
  if (mobs) stampSavedOrder(mobs, orderGroups({ mobs, items, xpOrbs, primed, arrows, projectiles, falling, minecarts, boats, hanging, rockets }, active), 0, { spawn: world.dimension ? null : active.worldSpawn, player: position, view: mobs.viewChunks }); // b52so: each record's place in the native save walk (sections of each chunk)
  if (signs.tiles.size) active.signs = signs.toJSON(); else delete active.signs;
  if (SKULLS.tiles.size) active.skulls = SKULLS.toJSON(); else delete active.skulls;
  if (beacons.tiles.size) active.beacons = beacons.toJSON(); else delete active.beacons;
  active.updated = Date.now();
  const savingContainers=containerResidency, containerSave=savingContainers?.beginSave(active.player);
  if(containerSave)active.containerScope=savingContainers.scope(containerSave);
  // In the Nether/End `active` is a view record; the shelf keeps the root with `dimensions[d]` (dimension-live.js).
  const shelved = active.rootId ? storedRecord(active, worlds.find((w) => w.id === active.rootId) ?? active) : active;
  const i = worlds.findIndex((w) => w.id === shelved.id);
  if (i < 0) worlds.unshift(shelved);
  else worlds[i] = shelved;
  // Only remove dirty marks after the synchronous snapshot has succeeded.
  const columns = world.streaming ? world.takeDirtyColumns().map((c) => ({ world: active.id, ...c })) : [];
  world.beginColumnSave(columns);
  const savingId = active.id, savingWorld = world, savingStorage = streamStorage;
  $("#save-label").textContent = "Saving…";
  const completion = persist(columns).then(ok => {
    savingWorld.finishColumnSave(columns, ok);
    savingStorage?.trim();
    if(containerSave) {
      savingContainers.finishSave(containerSave,ok);
      if(containerResidency===savingContainers&&active?.id===savingId)savingContainers.pruneRecord(active);
    }
    if (active?.id !== savingId) return false;
    saveFailed = !ok;
    saved = ok;
    $("#save-label").textContent = ok ? "Saved on this device" : "Export to save your changes";
    return ok;
  });
  pendingSave = completion;
  lastSave = elapsed;
  return completion;
}
async function exportSnapshot(record) {
  const id = rootIdOf(record), running = rootIdOf(active) === id;
  if (running) await save();
  const root = worlds.find(w => w.id === id) ?? record;
  const snapshot = structuredClone(await readRuntimeState(root));
  const allEdits = async (id) => {
    const durable = await readChunkEdits(id);
    return running && active.id === id ? [...new Map([...durable, ...world.edits])] : durable;
  };
  if (snapshot.chunked) snapshot.edits = await allEdits(id);
  for (const d of [-1, 1]) {
    const blob = snapshot.dimensions?.[d];
    if (blob) blob.edits = await allEdits(viewId(id, d));
  }
  return snapshot;
}

async function exportWorld(record = active) {
  try { record = await exportSnapshot(record); }
  catch (e) { toast('Could not read this world: ' + e.message); return; }
  const { chunked, runtimeChunked, editSequence, ...rest } = record;
  // A whole-save world's stored full columns ride along (whole-save-json.js); too many for one file are reported, not dropped silently.
  const stored = record.wholeSave ? await collectBases({ list: listBaseColumns, read: readBaseColumns, key: (d) => (d ? viewId(rootIdOf(record), d) : rootIdOf(record)) }) : null;
  if (stored) { rest.bases = stored.bases; if (stored.omitted) rest.wholeSave = { ...rest.wholeSave, basesOmitted: stored.omitted }; }
  const url = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          { ...rest, format: "blockworld", version: 1 },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download =
    record.name.replace(/[^a-z0-9]/gi, "-").toLowerCase() + ".blockworld.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("Your world is ready to take with you.");
}
let openingWorld=false, exportBusy=false;
function chooseExport(record=active) {
  if(exportBusy)return;
  // Port-only dialog (no 1.7.10 screen): modal-dialogs.js exportScreen, drawn with the FontRenderer glyphs.
  const back=()=>{if(screen==='home')gui.show(menus.selectWorld());else pause();};
  gui.show(exportScreen({
    back, busy: (on) => { exportBusy = on; }, notice: toast,
    browser: () => { back(); exportWorld(record); },
    java: async (progress) => {
      const snapshot = await exportSnapshot(record);
      const {exportJavaSave}=await import('./region-export.js');
      const result=await exportJavaSave(snapshot,{readBases:readBaseColumns,maxChunks:snapshot.wholeSave?16384:4096,onProgress:progress});
      const url=URL.createObjectURL(new Blob([result.zip],{type:'application/zip'})),a=document.createElement('a');a.href=url;a.download=record.name.replace(/[^a-z0-9]/gi,'-').toLowerCase()+'.java-1.7.10.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      return `Java save exported (${result.report.columns} columns). Unzip it into the Java saves folder; conversion notes are included.`;
    },
  }));
}
function requestLock() {
  if (screen !== "playing") return;
  try {
    const canvas = scene.renderer.domElement;
    if (!canvas.requestPointerLock) {
      lockFallback = true;
      return;
    }
    const result = canvas.requestPointerLock();
    result?.catch(() => {
      lockFallback = true;
    });
  } catch {
    lockFallback = true;
  }
}
// Records before 0.7 kept the hotbar and selection beside an aggregate inventory.
function legacyPlayer(record) {
  const player = record.player && typeof record.player === "object" ? record.player : {};
  return Array.isArray(player.slots) ? player : { ...player, hotbar: record.hotbar, current: record.selected };
}
// BlockBush.onNeighborBlockChange: flowers and crops drop when their support is lost.
// Fluids owns world.onChange, so this wraps it.
const FLOWERS = { yellow: YELLOW_FLOWER, red: RED_FLOWER }, boneRandom = new JRandom(Date.now());
// Item.itemRand, the static Random of every Item.
const itemRand = new JavaRandom(Math.floor(Math.random() * 2 ** 48));
// EntityLivingBase.deathTime of the client player, counted on the death screen.
let deathTime = 0;
function watchFlowers() {
  installSkullBreak(world, () => SKULLS, (stacks, x, y, z) => items.dropBlock(stacks.map((d) => makeStack(d.id, d.count, d.damage || 0, undefined, d.tags)), x, y, z)); // b84 drops84: BlockSkull.breakBlock on any setBlock (explosions, /setblock, the dragon); items.dropBlock honours doTileDrops
  { const w = world; installTileSwaps(w, { get signs() { return signs; }, containers: { swapChest: (x, y, z) => swapChestRecord(w, survival.chests, x, y, z, (stacks) => items.spill(stacks.map(copyStack), x, y, z)) }, own: () => !active?.remote }); } // b89 tiles89: World.setBlock's breakBlock for a meta-only sign rewrite and a chest <-> trapped chest swap on any edit, as the server (container-tiles.js swapTiles); a multiplayer replica takes the server's tiles
  const next = world.onChange;
  world.onChange = (x, y, z, old, now) => {
    next?.(x, y, z, old, now);
    // TileEntitySign goes with its block; BlockSign.onNeighborBlockChange drops a sign whose support is gone.
    if (isSign(old) && old !== now) signs.remove(x, y, z); // b87 tiles87: a standing <-> wall swap too (Chunk.func_150807_a runs breakBlock on any id change; the next edit makes a fresh tile)
    if (old === SKULL && now !== SKULL) SKULLS.remove(x, y, z); // TileEntitySkull goes with its block
    if (old === BEACON || now === BEACON) beacons.sync(x, y, z, now); // TileEntityBeacon goes with its block
    if (old === ENCHANTING_TABLE && now !== ENCHANTING_TABLE && survival.tableNames) delete survival.tableNames[`${x},${y},${z}`]; // b75: its CustomName goes with the block
    if (old === ENCHANTING_TABLE || now === ENCHANTING_TABLE) enchantBooks.changed(x, y, z, now); // TileEntityEnchantmentTable goes with its block
    for (const [dx, dy, dz] of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
      const fx = x + dx, fy = y + dy, fz = z + dz, b = world.get(fx, fy, fz);
      if (isSign(b) && signShouldPop(world, fx, fy, fz)) {
        world.set(fx, fy, fz, 0);
        items.dropBlock(signDrops().map((d) => makeStack(d.id, d.count)), fx, fy, fz);
        scene.updateBlock(fx, fz, fy);
        continue;
      }
      if (isStemCake(b)) { const pop = popDrops(world, fx, fy, fz); if (pop) { world.set(fx, fy, fz, 0); items.dropBlock(pop.map((d) => makeStack(d.id, d.count)), fx, fy, fz); scene.updateBlock(fx, fz, fy); } continue; }
      if (!isFlower(b) || flowerCanStay(world, FLOWERS, fx, fy, fz)) continue;
      const meta = world.getMeta(fx, fy, fz);
      world.set(fx, fy, fz, 0);
      { const pd = plantDropDamage(b, meta); items.dropBlock([makeStack(b, 1, pd?.damage ?? 0, undefined, pd?.tags)], fx, fy, fz); } // b82 pots82: plant-damage.js
      scene.updateBlock(fx, fz, fy);
    }
    // BlockCrops.canBlockStay / BlockFarmland.onNeighborBlockChange on every neighbour update (farming.js farmNeighbourChange).
    for(const c of farmNeighbourChange(world,x,y,z)){
      if(c.drops.length)items.dropBlock(c.drops.map(d=>makeStack(d.id,d.count)),c.x,c.y,c.z);
      farming?.observe(c.x,c.y,c.z);
      scene.updateBlock(c.x,c.z,c.y);
    }
    // BlockLadder.onNeighborBlockChange: a ladder whose wall is no longer a normal cube drops itself.
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const lx = x + dx, lz = z + dz;
      if (world.get(lx, y, lz) !== LADDER || ladderSupported(world, lx, y, lz)) continue;
      world.set(lx, y, lz, 0);
      items.dropBlock([makeStack(LADDER, 1)], lx, y, lz);
      scene.updateBlock(lx, lz, y);
    }
    // BlockSnow.onNeighborBlockChange: a layer that can no longer stand vanishes without a drop.
    for (const [dx, dy, dz] of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
      const fx = x + dx, fy = y + dy, fz = z + dz;
      if (world.get(fx, fy, fz) !== SNOW_LAYER || !snowFalls(world, fx, fy, fz)) continue;
      world.set(fx, fy, fz, 0);
      scene.updateBlock(fx, fz, fy);
    }
  };
}
// WorldServer's weather edits (freezing, snowfall, melting) go through the same tracked set and relight path as the player's.
function applyWeatherEdit(w, x, y, z, block, meta) {
  const old = w.get(x, y, z);
  w.set(x, y, z, block, true, meta);
  scene.updateBlocks([[x, y, z, old, block]]);
  saved = false;
}
// Hydrate only the resident window before constructing block runtimes and lighting.
let tripLoading = false; // a portal trip is between worlds: screen is "home" for the loop but the music stays the game's
let tripArrival = null; // b89 spcopy89: the portal trip's transit for launch (dimension-live.js arrive deletes record.transit before launch reads the record)
let pendingBonusDrops = []; // b75: torch items of a bonus chest whose torch cannot stay (WorldGeneratorBonusChest -> BlockTorch.dropTorchIfCantStay)
let pendingBonusChests = null; // chest tiles of a bonus chest placed during creation, consumed by launch
async function openWorld(record) {
  if (!worldWriterAvailable) { toast('Another tab owns local saves. Close it and reload to play Singleplayer.'); return; }
  leaveMultiplayer();
  if(openingWorld)return;
  openingWorld=true; performance.mark?.('trip:open');
  if (!record.transit) dims.endAway(); // away-world.js: a trip's pending Overworld run does not outlive the session it belongs to
  sounds?.stopStreams(); // Minecraft.loadWorld: SoundHandler.stopSounds (music and records), also between dimensions
  lan.close();
  // From the title screen: LoadingScreenRenderer's "Loading world" screen (loading-screen.js); portal trips keep the game on screen.
  // A portal trip (record.transit): Minecraft.loadWorld(world, "") draws a blank loading frame, then handleRespawn shows GuiDownloadTerrain (travel-loading.js).
  const trip = screen !== "home" && !!record.transit, tripFrom = screen, loading = screen === "home" ? startLoading() : trip ? blankLoading() : null, spawnLog = new SpawnAreaLog(64, trip ? () => {} : undefined);
  let warmer = null;
  const yieldTask = taskPause();
  if (trip) { screen = "home"; tripLoading = true; keys.clear(); $("#hud").classList.add("hidden"); } // the title-start path: no ticking, no scene drawing, until launch
  if (loading) { gui.show(loadingScreen(loading)); await nextPaint(); }
  if (trip) { gui.show(downloadTerrainScreen()); await nextPaint(); } // handleRespawn: GuiDownloadTerrain follows the blank frame for the whole transfer
  try {
    if (record.dimension && !record.rootId) record = dims.openRecord(record, await readRuntimeState(record)); // saved in the Nether/End: open that dimension
    const presolved = loading ? presolveWorld(record) : null; // the native spawn walk, then the resident window's cell, in a worker so this screen stays live (spawn-presolve.js)
    if (presolved) await presolved.spawn;
    // WorldServer.initialize runs createSpawnPosition under "Loading world"; the chunk load that follows is "Building terrain" (the World constructor populates the resident window).
    if (loading && !trip) { setStage(loading, STAGES.terrain); spawnLog.report(0, performance.now()); await nextPaint(); await presolved.terrain; }
    else if (trip) await presolved.terrain; // the Overworld's resident cell from the worker; the Nether/End have none
    performance.mark?.('trip:terrain');
    const prepared=dims.createWorld(record);
    if (loading) warmer = arrivalWarmer(prepared, { pause: yieldTask });
    if (!record.chunked) prepared.restore(record.edits??[]);
    if (!prepared.dimension && !record.worldSpawn) {
      if (prepared.nativeSpawn) record.worldSpawn = [prepared.nativeSpawn[0] - prepared.originX, prepared.nativeSpawn[1], prepared.nativeSpawn[2] - prepared.originZ]; // WorldInfo spawn (world-spawn.js)
      else { const { x, y, z } = prepared.spawn(); record.worldSpawn = [Math.floor(x), Math.floor(y), Math.floor(z)]; }
    }
    prepared.restoreClaimedColumns(record.populatedColumns);
    const transit = record.transit;
    await dims.arrive(prepared, record, loading ? { pause: yieldTask, warm: warmer } : {}); // portal travel: the Teleporter's arrival position
    const p=record.position; performance.mark?.('trip:arrived');
    if(prepared.streaming&&p&&[p.x,p.z].every(Number.isFinite)){ if (warmer) await warmer.window(p.x,p.z); prepared.streamAround(p.x,p.z); }
    performance.mark?.('trip:windowed');
    record=await readRuntimeState(record,prepared.streaming?{containerColumns:[...prepared.chunks.values()].map(c=>[c.x,c.z])}:{});
    const storage=prepared.streaming?new StreamStorage(prepared,record.id,{onError:e=>{pause();toast('Could not load saved columns. Reopen the world to retry: '+e.message);}}):null;
    prepared.nextEditOrder=Math.max(prepared.nextEditOrder,record.editSequence??(record.chunked?2000000:0));
    if(storage)await storage.ensure([...prepared.chunks.values()].map(c=>[c.x,c.z]));
    // WorldServer.initialize: the bonus chest belongs to world creation, after the spawn and before any runtime exists (bonus-world.js).
    if (bonusChestDue(record, prepared)) { const bonus = placeBonusChest(prepared, record); pendingBonusChests = bonus.chests; pendingBonusDrops = bonus.drops; }
    dims.applyWrites(prepared, record, { verifyBed: (w, s) => { const cell = verifyRespawn(w, s, false); return cell ? bedRespawnPosition(cell) : null; } }); // portal frame / End platform
    streamStorage?.dispose();streamStorage=storage;
    if (loading) spawnLog.report(prepared.chunks?.size ?? 0, performance.now(), true);
    // NetHandlerPlayClient.handleJoinGame shows GuiDownloadTerrain until the first position packet: here, while the columns are meshed and the player is placed.
    warmer?.dispose(); warmer = null;
    if (loading && !trip) { gui.show(downloadTerrainScreen()); await nextPaint(); }
    performance.mark?.('trip:launch');
    tripArrival = trip ? transit : null; // b89 spcopy89
    await launch(record,prepared,{slice:!!loading});
    performance.mark?.('trip:done');
    // PlayerList.transferPlayerToDimension: leaving the End, Overworld -> End, or any other portal trip (not a respawn).
    if (transit && !transit.death) achievements.trigger(transit.exit ? "theEnd2" : transit.from === 0 && prepared.dimension === 1 ? "theEnd" : "portal");
  } catch(e) {
    if (pendingBonusChests) { pendingBonusChests = null; pendingBonusDrops = []; record.bonusChestPlaced = false; } // placed on a world that never launched: owed again
    // GuiErrorScreen replaces the toast when the load started from the title screen.
    if (trip) { screen = tripFrom; $("#hud").classList.remove("hidden"); gui.hide(); toast('Could not open this world: '+e.message); } // the old world is still the active one
    else if (loading) gui.show(errorScreen({ title: "Could not open this world", message: String(e?.message ?? e), cancel: () => gui.show(menus.mainMenu()) }));
    else toast('Could not open this world: '+e.message);
  }
  finally{openingWorld=false;tripLoading=false;warmer?.dispose();}
}
let awayIdle = null; // b60 lead: module scope, as tickSurvival reads it (set in launch, used once by the first tick's catch-up)
async function launch(record, prepared, { slice = false } = {}) {
  try {
    active = record;
    spGateConfig.enabled = !active?.remote; // b95 spcopy95: before this world's first tracker is made (idleTrack at launch, or the first tick's update), not at the first movement tick
    world = prepared;
    portalTimer.reset();
    dims.restorePlayer(record);
    if (record.wholeSave) dims.warmStored({ id: rootIdOf(record), wholeSave: record.wholeSave }, dimensionOf(record)); // stored-column index for /spreadplayers and portal peeks (background)
    startPrefetch();
    if (world.dimension && (navigator.hardwareConcurrency ?? 4) >= 4) { const root = worlds.find((w) => w.id === rootIdOf(record)); if (root) presolveWorld({ ...root, dimension: 0 }); } // the Overworld's spawn walk and resident cell are built while this dimension is played, so a return does not wait for them (spawn-presolve.js parks them)
    // Restore World.rand before constructing the block runtimes that share it.
    weather = new Weather().restore(record.weather).restoreSimulation(record[simulationKey(world.dimension)]);
    if (world.dimension) weather.awayOverworld(record); // the Overworld keeps its weather timers running while the player is in the Nether/End
    // The cave mood sound (cave-ambience.js) on this world's World.rand and updateLCG.
    weather.mood = new MoodSound(weather);
    weather.mood.player = () => ({ x: position.x, y: position.y, z: position.z }); // EntityPlayerMP sets yOffset 0 (bytecode-read), so the server player's posY is the feet; getClosestPlayer uses Entity.getDistanceSq(posX, posY, posZ)
    hideBedScreen();
    bedSleep.restore(record.bed); // the spawn point; a saved sleeping state is resumed after the player is placed
    scene.setWorld(world, { defer: slice }); // from the title screen the column meshes are built in frame-sized slices below, behind the loading screen
    performance.mark?.('trip:setworld');
    const yieldTask = taskPause(); // macrotask pauses between slices (steps.js), not a frame each
    if (slice) while (scene.buildLight(12)) await yieldTask();
    performance.mark?.('trip:lit');
    // Block light for canBlockFreeze/canSnowAt/melting is the scene's light volume.
    world.blockLight = (x, y, z) => scene.light.blockAt(x, y, z);
    world.fullLight = (x, y, z) => scene.light.level(x, y, z, 0); // World.getFullBlockLightValue (plant-light.js: mushrooms)
    // ItemBucket in the Nether: water makes fizz and 8 smoke puffs instead of a block.
    world.evaporated = (x, y, z) => { sounds.play('random.fizz', { volume: 0.5, pitch: 2.6 + (Math.random() - Math.random()) * 0.8, position: { x: x + 0.5, y: y + 0.5, z: z + 0.5 } }); if (!muteFizzSmoke) for (let i = 0; i < 8; i++) scene.fx.spawn('largesmoke', x + Math.random(), y + Math.random(), z + Math.random(), 0, 0, 0); };
    // Water washes away torches, wheat and tall grass (Block.dropBlockAsItem).
    fluids = new Fluids(world, { nether: !!world.isHell, skyless: !!world.dimension, random: weather.random, fizz: (x, y, z, pitch) => sounds.play("random.fizz", { volume: 0.5, pitch, position: { x, y, z } }), wash: (x, y, z, b) => { const d = washStacks(world, x, y, z, b); if (d.length) items.dropBlock(d, x, y, z); }, burn: (x, y, z, b) => { const d = burnStacks(world, x, y, z, b); if (d.length) items.dropBlock(d, x, y, z); } }); // b82 pots82: burn; b75: fluid-wash.js (shared with the server)
    fluids.load(record.fluidTicks);
    watchFlowers();
    // BlockFire and the static-lava ignition roll: scheduled and random ticks (fire.js). Fire reaches the
    // weather through a closure that follows the active world's runtime.
    // BlockTNT.func_150114_a for TNT that burns away (BlockFire.tryCatchFire, metadata 1, no placer).
    fire = new Fire(world, { weather: () => weather, stillLava: (x, y, z) => !fluids.pending.has(fluids.key(x, y, z, LAVA)), primeTnt: (x, y, z) => lightTnt(x, y, z, null) });
    fire.watch();
    // Saplings, tree growth and leaf decay (trees.js); it wraps world.onChange after the flowers do.
    trees = new Trees(world, {
      random: weather.random,
      light: (x, y, z) => (scene.light ? scene.light.level(x, y, z, entitySubtracted()) : 15), // b92 tiles92: the random tick pass reads this tick's skylightSubtracted
      apply: (changes) => { scene.updateBlocks(changes); saved = false; },
      drop: (stacks, x, y, z) => items.dropBlock(stacks.map((d) => makeStack(d.id, d.count, d.damage || 0)), x, y, z),
    }).watch();
    // Sugar cane and cactus support, growth and breaking (plants.js), then falling sand and gravel
    // (falling.js); both wrap world.onChange after the trees.
    plants = new Plants(world, {
      drop: (stacks, x, y, z) => items.dropBlock(stacks.map((d) => makeStack(d.id, d.count, d.damage || 0)), x, y, z),
      broken: (x, y, z, b, meta = 0) => { sound(false, b); scene.particles.destroyBlock(world, x, y, z, b, meta); },
      apply: (changes) => { scene.updateBlocks(changes); saved = false; },
    }).watch();
    // Entity.entityDropItem(stack, 0): EntityItem at the falling block's position, pickup delay 10.
    falling = new FallingBlocks(world, {
      drop: (stack, x, posY, z) => items.spawn(makeStack(stack.id, stack.count, stack.damage || 0), x, posY, z, { delay: 10 }),
      apply: (changes) => { scene.updateBlocks(changes); saved = false; },
      sound:(event,{x,y,z,volume,pitch})=>sounds.play(event,{volume,pitch,position:{x,y,z}}),
      rain:(x,y,z)=>rainAt(x,y,z),fizz:(name,x,y,z,volume,pitch)=>sounds.play(name,{volume,pitch,position:{x,y,z}}), // b84 rain84: a burning falling block in the rain (falling.js)
      tile:(x,y,z,block,data,dataByte)=>{applyFallingTileData({block,x,y,z,data,dataByte,host:{survival,signs,spawners,skulls:SKULLS,beacons,world,commandBlocks:redstoneRuntime?.commandBlocks,music:redstoneRuntime?.music,comparators:redstoneRuntime?.redstone?.tiles}});}, // b77 fallingblock77: EntityFallingBlock.TileEntityData -> the landed block's tile; b78 falling78: every tile kind
      hurt:(box,amount,kind='anvil')=>{
        const intersects=b=>box[3]>b[0]&&box[0]<b[3]&&box[4]>b[1]&&box[1]<b[4]&&box[5]>b[2]&&box[2]<b[5];
        if(intersects(pushBox(position,PHYSICS.width,PHYSICS.height)))survival.anvilDamage(amount,kind);
        for(const e of mobs.entities){const size=ENTITY_TYPES[e.type];if(intersects(e.type==="ender_crystal"?crystalBox(e.x,e.y,e.z):pushBox(e,size.width,size.height)))mobs.attackEntityFrom(e,amount,{name:kind});}
        hurtNonLiving(box,amount,kind,{items,xpOrbs,minecarts,boats,hanging},d=>{if(d.stack)items.spawn(copyStack(d.stack),d.x,d.posY,d.z,{delay:d.delay,motion:d.motion});});spawnHangingDrops(); // b74: items, orbs, carts, boats, frames and paintings in the box too (falling-hurt.js)
        saved=false;
      },
    }, record.falling).watch();
    falling.joined = (e) => mobs?.joined(e, "falling");
    falling.load(record.fallingTicks);
    // Saved ticks the lists above cannot hold (tile-ticks.js): taken at their due time, run only if the cell still holds a block the port ticks.
    foreignTicks = new ForeignTicks(record.foreignTicks, (x, y, z) => (world.inside(x, y, z) ? world.get(x, y, z) : -1), {
      fluid: (x, y, z, e) => fluids.schedule(x, y, z, 0, e.p | 0), fire: (x, y, z, e) => fire.schedule(x, y, z, 0, e.p | 0), falling: (x, y, z) => falling.schedule(x, y, z),
      redstone: (x, y, z, e) => redstoneRuntime?.redstone?.scheduleBlockUpdate(x, y, z, e.i, 0, e.p | 0),
    });
    farming=new Farming(world,record.farms);
    farming.lightLevel=(x,y,z)=>scene.light?scene.light.level(x,y,z,entitySubtracted()):15; /* b92 tiles92: entitySubtracted */ // World.getBlockLightValue for crop and stem growth
    restorePots(world,record.pots);
    // Rain moistens farmland (BlockFarmland.updateTick: canLightningStrikeAt(x, y + 1, z)).
    farming.rained = (x, y, z) => canLightningStrikeAt(weather, world, x, y + 1, z);
    weather.apply = applyWeatherEdit;
    weather.drop = (w, x, y, z, stacks) => items.dropBlock(stacks.map((d) => makeStack(d.id, d.count)), x, y, z); // BlockSnowBlock.updateTick: 4 snowballs
    fire.sharedRandomTicks = true;
    // b69 spfarming: farmland, crops, stems and cocoa take the same shared random ticks (weather.blockTick below), over the integrated server's active chunk set: radius = the render distance option (sp-active-chunks.js).
    farming.sharedRandomTicks = true; farming.random = farming.stemRandom = weather.random;
    farming.drop = (x, y, z, stacks) => items.dropBlock(stacks.map((d) => makeStack(d.id, d.count, d.damage || 0)), x, y, z);
    weather.activeChunkSource = spActiveChunkSource(() => position, () => options.distance);
    // One WorldServer random-tick stream: fire and still lava (fire.js), saplings and leaves (trees.js),
    // sugar cane and cactus (plants.js), then snow and ice melting in Weather.tickChunk itself.
    populationBlocks=new PopulationBlocks(world,{random:weather.random,drop:(stacks,x,y,z)=>items.dropBlock(stacks.map(d=>makeStack(d.id,d.count,d.damage||0,undefined,d.tags)),x,y,z),apply:changes=>{scene.updateBlocks(changes);saved=false;}}).watch();
    world.populationBlocks=populationBlocks;
    weather.blockTick = (x, y, z, b) => populationBlocks.randomTick(x,y,z,b) || fire.randomTick(x, y, z, b) || trees.randomTick(x, y, z, b) || plants.randomTick(x, y, z, b) || farming.randomTick(x, y, z, b) || netherLive.randomTick(x, y, z, b) || redstoneRuntime?.randomTick(x, y, z, b);
    scene.weather = weather;
    // EntityLightningBolt's fire, and the ticks of the fires saved with the world.
    weather.fire = fire.strikes;
    fire.load(record.fireTicks);
    experience=new Experience(record.experience);entityIds.reserveRecord(record);xpOrbs=new ExperienceOrbs(record.xpOrbs,undefined,entityIds);xpOrbs.joined=(e)=>mobs?.joined(e,"orb");playerTicks=0;
    // Entity.isWet for orbs: rain only (EntityXPOrb.handleWaterMovement never sets inWater).
    xpOrbs.wet = (o) => isWet(weather, world, { x: o.x, y: o.posY, z: o.z, inWater: false }, 0.5);
    // BlockRailBase and BlockTorch.onNeighborBlockChange: unsupported rails and torches drop.
    const dropBlock = (stacks, x, y, z) => items.dropBlock(stacks.map((d) => makeStack(d.id, d.count, d.damage || 0)), x, y, z);
    new Rails(world, { drop: dropBlock, apply: (changes) => { scene.updateBlocks(changes); saved = false; } }).watch();
    new Torches(world, { drop: dropBlock, apply: (changes) => { scene.updateBlocks(changes); saved = false; } }).watch();
    // BlockDoor.onNeighborBlockChange: a door without its other half or a solid top below pops off as one item.
    // BlockCarpet.onNeighborBlockChange: a carpet whose support below is gone drops itself.
    { const next = world.onChange; world.onChange = (x, y, z, old, now) => { next?.(x, y, z, old, now); for (const dy of [1, 0]) { const d = carpetNeighbourChange(world, x, y + dy, z); if (d) { dropBlock([d], x, y + dy, z); scene.updateBlocks([[x, y + dy, z, CARPET, 0]]); saved = false; } } }; }
    new Doors(world, { drop: dropBlock, apply: (changes) => { scene.updateBlocks(changes); saved = false; } }).watch();
    new Beds(world, { drop: dropBlock, apply: (changes) => { scene.updateBlocks(changes); saved = false; } }).watch();
    netherLive = new NetherLive(world, { random: weather.random, drop: dropBlock, apply: (changes) => { scene.updateBlocks(changes); saved = false; },
      // BlockPortal.updateTick's pig zombie (Overworld portals, doMobSpawning, nextInt(2000) < difficulty id).
      pigman: (at) => { mobs?.spawnPortalPigman(at, weather.random); saved = false; }, difficulty: () => mobs?.difficulty ?? 0, mobSpawning: () => gameRule("doMobSpawning"),
      solidTop: (x, y, z) => solidTopSurface(world, x, y, z), normalCube: isNormalCube }).watch();
    // Redstone components (inert, no power): unsupported ones drop; a pressed stone button releases 20 ticks later.
    world.redstoneBlocks = new RedstoneBlocks(world, { drop: dropBlock, apply: (changes) => { scene.updateBlocks(changes); saved = false; }, sound: (name, volume, pitch, x, y, z) => sounds.play(name, { volume, pitch, position: { x: x + 0.5, y: y + 0.5, z: z + 0.5 } }) }).watch();
    // Live redstone power and pistons (redstone-runtime.js). The inert RedstoneBlocks above keep only the tripwire
    // support rule; every block the engine ported (torches, plates, buttons, dust...) drops through its own behaviour.
    redstoneRuntime?.dispose();
    redstoneRuntime = createRedstoneRuntime({ world, scene, game: {
      commandHost: () => commandHost,
      music: {
        particle: (name, x, y, z, vx, vy, vz) => scene.fx.spawn(name, x, y, z, vx, vy, vz),
        // RenderGlobal.playRecord: stop the record at the jukebox; a disc plays "records.<name>" there (no HUD line: the lookup misses, spexec78)
        // (music.js recordSound; silent unless npm run music:fetch installed the streams, public/research/music.md).
        play: (item, x, y, z) => {
          sounds.playRecord(item ? recordSound(discName(item), x, y, z) : null, x, y, z);
        },
        spawn: (stack, x, y, z) => items.spawn(makeStack(stack.id, stack.count, stack.damage || 0, stack.stored, stack), x, y, z, { delay: 10 }), // b96 tiles96: the tag and rawDamage ride along
      },
      sound: (name, x, y, z, volume, pitch) => sounds.play(name, { volume, pitch, position: { x, y, z } }),
      drop: (x, y, z, d) => spawnRedstoneDrop(items, x, y, z, d), // b83 mppiston83: at the engine's dropBlockAsItem_do position (no second dropBlock spread); keeps rawDamage and SkullOwner
      primeTnt: (x, y, z) => lightTnt(x, y, z, null),
      markUnsaved: () => { saved = false; },
      // Pistons push the player through its own moveEntity state (piston-push.js pushPlayer).
      player: () => ({ position, velocity, motion, width: PHYSICS.width, height: PHYSICS.height, alive: survival.health > 0, listed: !!mobs?.ai?.player?.inWorld, flying, inWater: wasInWater, vehicle: rider.vehicle ?? null, rider,
        get onGround() { return grounded; }, set onGround(v) { grounded = v; }, get collidedH() { return collidedH; }, set collidedH(v) { collidedH = v; },
        get fallDistance() { return fallDistance; }, set fallDistance(v) { fallDistance = v; },
        // The push's moveEntity tail (cactus, fire, webs) and its landing (fall damage), as in the player's own move.
        tail: (body) => playerMoveTail({ world, weather, survival, flying, inWater: wasInWater }, body, { fizz: playerFizz }),
        land: (d) => { if (!survival.serverPlayer?.fallOwner) addFallStat(stats, d, survival.creative); landPlayer({ world, position, survival, inWater: wasInWater }, d, playerLanding()); } }),
      mobs: () => mobs,
      items: () => items.items, itemSystem: () => items, // the systems: pistons push items and orbs through their own move (piston-push.js)
      arrows: () => arrows.list,
      thrown: () => [...projectiles.balls, ...(mobs.potions?.projectiles?.balls ?? [])], // string sensing: witch and dispensed potions fly in mobs.potions
      boats: () => boats.carts, boatSystem: () => boats, falling: () => falling.entities,
      orbs: () => xpOrbs.orbs, orbSystem: () => xpOrbs,
      primed: () => primed,
      minecarts: () => minecarts, hanging: () => hanging, // b69 mpfixes69: EntityHanging.moveEntity breaks paintings and frames (the frame loop drains the drops)
      chests: () => survival.chests,
      furnaces: () => survival.furnaces,
      dispensers: () => (survival.dispensers ??= {}),
      hoppers: () => survival.hoppers ?? {},
      brewing: () => survival.brewing ?? {},
      transfer: () => hopperTiles.host,
      // b76 spdispense76: World.playAuxSFX of a dispense (1000-1002 sounds, 1009 fire charge, 2000 smoke, 2005 bone meal sparkles), drawn like the multiplayer client does (dispenserAux)
      auxEffect: (e) => dispenserAux(e, { play: (name, x, y, z, volume, pitch) => sounds.play(name, { position: { x, y, z }, volume, pitch }), smoke: (...a) => scene.fx.spawn('smoke', ...a), sparkle: (x, y, z) => boneMealSparkles(scene.fx, world.get(x, y, z), x, y, z, sparkleHeight(world, x, y, z), itemRand) }),
      // Dispenser / dropper effects (dispense.js host): entities and blocks the engine cannot create itself.
      dispense: {
        rng: () => arrows.rng(),
        spawnItem: (stack, x, y, z, mx, my, mz) => { items.spawn(stack, x, y, z, { motion: [mx, my, mz] }); },
        arrow: (e) => { const a = arrows.make(e, e.rand, { shooter: null, pickup: 1 }); arrows.list.push(a); arrows.joined(a); },
        thrown: (kind, e) => {
          const ball = { x: e.x, y: e.y, z: e.z, mx: e.mx, my: e.my, mz: e.mz, yaw: e.yaw, pitch: e.pitch, kind, px: e.x, py: e.y, pz: e.z, prevYaw: e.yaw, prevPitch: e.pitch, ticks: 0, rand: e.rand, random: e.rand, dead: false };
          ball.dispensed = true; // b89 credit89: no thrower, so its hit is causeThrownDamage(ball, null) (projectiles.js thrownHit)
          if (kind === "potion" || kind === "expBottle") { const b = { ...ball, damage: e.damage ?? 0, ...(Array.isArray(e.custom) ? { custom: e.custom.map((x) => ({ ...x })) } : {}), owner: null }; (mobs.potions?.projectiles ?? projectiles).balls.push(b); mobs.joined?.(b, "potion"); } // potions and bottles walk as "potion"
          else { projectiles.balls.push(ball); projectiles.joined?.(ball); }
        },
        spawnEgg: (stack, at, roll) => { if (spawnEggMob({ mobs }, stack.damage, at, stack.displayName, roll)) saved = false; }, // BehaviorDispenseSpawnEgg
        fireball: ({ x, y, z, ax, ay, az }) => { mobs.fireballs.launch({ large: false, owner: null, x, y, z, exact: [ax, ay, az] }); }, // dispense.js FIRE_CHARGE
        cart: (type, x, y, z) => { if (type === 0) minecarts.spawnEmpty({ x, y, z }); else minecarts.spawnCart(type, { x, y, z, items: [] }); },
        firework: (stack, x, y, z, fx, fz) => { dispenseFirework(rockets, x, y, z, fx, fz, stack); saved = false; },
        boat: (x, y, z) => { boats.spawnBoat({ x, y, z }, { born: true }); saved = false; }, // BehaviorDispenseBoat (b61): onto water in front
        spawnTnt: (x, y, z) => { primed.push(primeTnt(x + 0.5, y + 0.5, z + 0.5, { placer: null })); saved = false; },
        setLiquid: (x, y, z, id) => { const old = world.get(x, y, z); world.set(x, y, z, id === 10 ? LAVA : WATER, true, 0); redstoneRuntime.fluidChanges([[x, y, z, old, world.get(x, y, z)]]); },
        setAir: (x, y, z) => { const old = world.get(x, y, z); world.set(x, y, z, 0, true, 0); redstoneRuntime.fluidChanges([[x, y, z, old, 0]]); },
        // b76 spdispense76 (sp-dispense76.js): the replaceable-block rule and the Nether's fizz of ItemBucket.tryPlaceContainedLiquid, and armour worn by the player or a loot-picking mob in front
        isReplaceable: (id, w, x, y, z) => replaceableCell(world, x, y, z), nether: () => !!world.isHell, fizz: (x, y, z) => netherFizz((name, px, py, pz, volume, pitch) => sounds.play(name, { volume, pitch, position: { x: px, y: py, z: pz } }), x, y, z),
        armorType: (stack) => ITEMS[stack.id]?.armor, equip: (cell, stack, slot) => { const ok = equipArmor({ player: { position, width: PHYSICS.width, height: PHYSICS.height, sleeping: bedSleep.sleeping }, survival, mobs, size: (m) => mobs.size(m) }, cell, stack, slot); if (ok) saved = false; return ok; },
        setFire: (x, y, z) => { fire.ignite(x, y, z); },
        breakBlock: (x, y, z) => { const b = world.get(x, y, z); if (b) fluids.wash(x, y, z, b); },
        boneMeal: (x, y, z, original, rand) => { const g = useBoneMeal({ world, trees, farming, flowers: FLOWERS, grassRandom: boneRandom, items, rand }, x, y, z); for (const q of g.changed) scene.updateBlock(q[0], q[2], q[1]); if (g.farm) applyFarmUpdates(farming.drain()); return g.used; }, // b67 bonemeal3: ItemDye.func_150919_a, world Random from the dispenser
      },
      maxStack: (st) => survival.inventory.maxStack(st),
      subtracted: () => sensorSky(survival.time, !survival.timeFrozen, weather.rainStrength(1), weather.weightedThunder(1)).subtracted, // b88 tiles88: WorldServer.tick's skylightSubtracted (before the clock moved; daylight-sensor-time.js)
      angle: () => sensorSky(survival.time).angle, // b88 tiles88: getCelestialAngle(1.0F) at this tick's world time (it read the scene's, a tick old at partial 0)
      totalTime: () => (mobs ? (mobs.worldTicks ?? -1) + 2 : undefined), // b88 tiles88: getTotalWorldTime in the tile entity pass, as the beacons' clock (tickBeacons below)
      skyLight: (x, y, z) => (scene.light ? scene.light.skyAt(x, y, z) : 15),
    } });
    {
      const rb = world.redstoneBlocks, supported = rb.neighbourChanged.bind(rb), live = redstoneRuntime.redstone;
      rb.neighbourChanged = (x, y, z) => { if (!live.behaviours[live.getBlock(x, y, z)]) supported(x, y, z); };
    }
    world.redstoneApply = redstoneRuntime.applyEdit;
    redstoneRuntime.restore(record);
    tickTree = attachTickTree({ fluids, fire, falling, redstone: redstoneRuntime, foreign: foreignTicks, now: () => mobs?.saveTotalTime() ?? 0 }); // one WorldServer tick tree over the lists
    fluids.writers.push((x, y, z) => populationBlocks?.neighbours(x, y, z)); // b107 support107: water entering a double plant's lower half pops the upper one (fluid writes skip world.onChange)
    fluids.writers.push((x, y, z, old, now) => redstoneRuntime?.fluidChanges([[x, y, z, old, now]], true)); // World.setBlock notifies neighbours at once: redstone hears each write of a fluid run in order (batch 35)
    scene.repeaterLit = (x, y, z) => redstoneRuntime?.redstone?.lit?.has(`${x},${y},${z}`) === true;
    for (const k of redstoneRuntime.redstone.lit) { const [x, y, z] = k.split(",").map(Number); scene.updateBlock(x, z, y); } // restored powered repeaters emit light 9
    // Mineshaft spawners and chest minecarts: generation records on a world's first launch, the
    // saved live state afterwards. A broken spawner block removes its tile entity.
    ({ spawners, minecarts } = (() => {
      const restored = restoreStructureEntities(record, world, { minecartOptions: { ids: entityIds } });
      for (const t of restored.pendingTicks) fluids.schedule(t.x, t.y, t.z, t.delay);
      return restored;
    })());
    watchSpawnerBlocks(world, spawners);
    boats = Boats.fromJSON(record.boats, { ids: entityIds });
    boats.joined = joinedAs("boat"); // batch 48: a boat or cart the player places joins World.loadedEntityList at its spawn, not at the end of the walk (entity-simulation.js entityWalkers)
    if (minecarts) minecarts.joined = joinedAs("cart");
    if (boatRenderer) { boatRenderer.clear(); boatRenderer.boats = boats; }
    aimedCart = null;
    hanging = Hanging.fromJSON(record.hanging, { ids: entityIds }); hanging.joined = joinedAs("hanging"); aimedHanging = null; hangingRenderer?.clear();
    signs = Signs.fromJSON(record.signs); signRenderer?.clear();
    SKULLS.tiles = Skulls.fromJSON(record.skulls).tiles; skullRenderer?.clear();
    beacons = new Beacons().fromJSON(record.beacons); beaconRenderer?.clear();
    for (const [k, v] of world.edits) if ((v & 255) === BEACON) beacons.ensure(...k.split(",").map(Number));
    if (minecartRenderer) { minecartRenderer.clear(); minecartRenderer.minecarts = minecarts; }
    const realLoad = !tripArrival; // b95 portals95: a world open from the title screen (no portal trip): the load native chunks go through, so port-only transients and the item pickup delay start over
    const leftCopy = mobs?.ai?.player; // b88 spcopy88: the copy that walked into the portal (transferPlayerToDimension keeps the EntityPlayerMP)
    mobs?.leaveWorld?.([objectTracker]); // the old world's tracker lets the player go: its copies are gone with the client world (b55dt)
    mobs = new EntityWorld(world, !world.dimension && world.generationVersion >= 11 && !hasSavedPopulation(record) ? [] : record.entities, undefined, entityIds, { reload: realLoad });
    mobs.thrownDiamond = (name) => { if (name === PLAYER_NAME) achievements.trigger("diamondsToYou"); }; // b79 spswing79: sw.e picks a thrown diamond up -> the thrower's achievement
    mobs.itemPickedUp = (e, item) => scene.drops.pickup(item, e, MOB_PICKUP_LIFT); // b80 mpcmd80: the integrated server's S0D for a mob collector: EntityPickupFX to the mob's feet - 0.5 (silent: RenderGlobal.playSound is empty)
    mobs.fx = scene.fx;
    awayIdle = !world.dimension && tripArrival ? dims.takeIdle() : null; // b89 lead: record.transit is deleted by arrive before launch (as spcopy89 found for arriveFrom), so the catch-up never ran in the game; tripArrival is the same transit. b59/b60: the Overworld's spawn-area entities kept their tracker phase while the player was in the Nether/End (caught up below, once the object lists are loaded)
    for (const q of pendingEdits) q.predicted?.undoHeld?.(); // a queued click's held-stack change goes with it
    pendingEdits = []; prediction?.clearAll(); prediction = null; scene.predicted = null; crystalFireLayer.forget();
    mobs.crystalFire = (copy) => crystalFireLayer.tick(copy); // batch 57: the End crystal copy's fire on the client block layer (crystal-fire-layer.js)
    mobs.afterEntities = () => redstoneRuntime?.tickTiles(); // World.updateEntities: the tile entities (moving piston blocks) update after every entity (b49po)
    { const tiles = mobs.afterEntities; mobs.afterEntities = () => { tiles(); tickServerDig(); runPendingEdits(); }; } // the network tick follows: the queued C02 / C08 / C07 actions (b50 meleeorder)
    mobs.serverCopyMoved = (p, e) => { if (!p.riding && !p.sleeping) chargeServerCopy(mobs.world, p, e, { stats, survival, sprinting: !!motion.sprinting }); }; // b82 mpplace82: the copy's own addMovementStat (server-copy-stat.js)
    mobs.serverSeat = () => { const v = rider.vehicle, sys = v && vehicleSystem(vehicleState()); if (!sys) return null; const was = { x: rider.x, y: rider.y, z: rider.z }; sys.updateRiderPosition(v); const seat = { x: rider.x, y: rider.y, z: rider.z }; Object.assign(rider, was); return seat; }; // b87 spcopy87: the riding branch's mw.m.ac() on the live mount
    const arrival = tripArrival; tripArrival = null; // b89 spcopy89: record.transit is gone by now (arrive deleted it), so b88's test never passed in the game
    if (tripLoading && arrival && !arrival.exit && !arrival.death) mobs.ai.player.arriveFrom(leftCopy, arrival.arrivalMotion); // b88 spcopy88: its fallDistance, and setPlayerLocation at the arrival (an End exit or a death is respawnPlayer: a new one); b89 spcopy89: its motion, as the Teleporter left it
    if (!arrival && restoredMotion(record.playerState?.motion)) [mobs.ai.player.motion.x, mobs.ai.player.motion.y, mobs.ai.player.motion.z] = restoredMotion(record.playerState.motion); // b96 entnbt96: the server copy's saved Motion (level.dat Player.Motion)
    mobs.serverMount = () => rider.vehicle ?? null; // b88 spcopy88: the copy's ridingEntity, so a dead or removed mount lets it go at its seat (entities.js serverPlayerUpdate)
    mobs.serverFallStat = (p, d) => addFallStat(stats, d, false); // b88 spcopy88: the copy's EntityPlayer.fall (yz.b(F)) adds the distance-fallen stat (handleFalling tests allowFlying)
    mobs.serverCorrect = (at) => { position.set(at.x, at.y, at.z); previous.copy(position); velocity.set(0, 0, 0); }; // b85 spcopy85: processPlayer's setPlayerLocation (S08) for the integrated server's copy: bjb.a(fu) puts the client at the position and zeroes its motion (bytecode-read)
    mobs.blockParticle = (id, meta, x, y, z, vx, vy, vz) => scene.particles.spawn("blockcrack", id, meta, x, y, z, vx, vy, vz, [position.x, position.y + PHYSICS.eye, position.z]); // EntityIronGolem's walking dust
    linkVehicleRiders(mobs.entities, boats.carts, minecarts?.carts, (m) => mobs.size(m)[1]); // mobs saved riding a boat or cart
    if (pendingDragon) {
      pendingDragon = false;
      if (world.dimension === 1) {
        // ChunkProviderEnd.populate: the spikes' crystals (dimension-world.js endCrystals), then the dragon at chunk (0, 0).
        for (const c of slice && world.endCrystalSteps ? await runSteps(world.endCrystalSteps(), nextFrame) : world.endCrystals?.() ?? []) { const e = mobs.create("ender_crystal", c.x, c.y, c.z); e.yaw = (-c.yaw * Math.PI) / 180; mobs.entities.push(e); }
        spawnDragonIfAbsent(world, mobs);
      }
    }
    mobs.onLand = (entity, distance) => {
      trampleFarmland(entity, distance);
      if (entity.type === "pig" && pigFall(distance, rider.vehicle?.entity === entity)) achievements.trigger("flyPig");
    };
    mobs.landingDust = (entity, x, y, z, data) => scene.particles.landingDust(world, x, y, z, data, [position.x, position.y + PHYSICS.eye, position.z]); // playAuxSFX(2006) of any mob's landing
    watchMobs(mobs, { achievements, player: () => position });
    watchMobStats(mobs, { live: statsLive });
    mobs.onEntityWalking = (x, y, z) => touchRedstoneOre(x, y, z); // Entity.moveEntity's step tail: Block.onEntityWalking
    // World.getLightBrightness for EntityAI.getBlockPathWeight: daylight-reduced sky or block light.
    mobs.lightAt = (x, y, z) => (scene.light ? scene.light.level(x, y, z, entitySubtracted()) : 15); // b91 tiles91: the darkness of this tick's entity pass (entitySubtracted)
    mobs.dimensionBlockLight = (x, y, z) => scene.light?.blockAt(x, y, z) ?? 0;
    // Ocelot hooks (ocelot-ai.js, chest.js): the player's look for Tempt, chest and furnace state for OcelotSit, sitting cats on chests.
    mobs.playerLook = () => { const e = playerEye(); return { yaw: e.yaw, pitch: e.pitch }; };
    mobs.ocelotBlocks = { chestUsers: (x, y, z) => survival.chests[`${x},${y},${z}`]?.users ?? 0, contFurnaceLit: (x, y, z) => (survival.furnaces[`${x},${y},${z}`]?.burn ?? 0) > 0 };
    world.ocelotOnChest = (x, y, z) => mobs.ocelotSitsOn(x, y, z);
    // Entity.isWet: rain puts out burning mobs and stops zombies burning in the sun.
    mobs.wet = (e, height) => isWet(weather, world, e, height);
    mobs.clientRained = (x, y, z) => !world.dimension && canLightningStrikeAt(weather, world, x, y, z); // b64: Entity.isWet of a mob copy in the rain (copy-teleport.js copyRainWet); no weather below the Nether/End ceiling
    mobs.clientBoatBoxes = () => objectTracker.vehicleTargets().filter((t) => t.kind === "boat").map((t) => t.box); // b63: the boat copies' boxes for an enderman copy's teleport destination (copy-teleport.js)
    // World.isDaytime (skylightSubtracted < 4) and Chunk.canBlockSeeTheSky for the skeleton's
    // sunburn and its sun tasks; EntitySkeleton's arrows come from bow.js.
    mobs.isDaytime = () => !world.dimension && entitySubtracted() < 4; // b91 tiles91: World.isDaytime reads the skylightSubtracted this tick's WorldServer.tick computed before the clock step
    mobs.canSeeSky = (x, y, z) => canSeeSky(world, x, y, z);
    mobs.isRaining = () => weather.isRaining();
    mobs.shoot = (e, target, scale) => arrows.skeletonShoot(e, target, scale, mobs.difficulty);
    // EntityWitch splash potions (witch-potions.js); EntityWorld.tick advances them.
    mobs.potions = new WitchPotions(mobs);
    mobs.riderLook = () => ({ yaw: Math.fround(180 - (yaw * 180) / Math.PI), pitch: Math.fround((-pitch * 180) / Math.PI) }); // the local player's look, which the ridden horse's client copy turns to (horse-copy.js)
    mobs.explodeInline = (ev) => explodeEvent(ev, explodeAt); // a creeper explodes inside its own update (entities.js)
    mobs.walks = birthWalks(entityWalkers(() => entityTick ?? { state: { items, arrows, projectiles, primed, xpOrbs, falling, world, position }, hooks: {} }), () => objectTracker); // b87 sptrack87: + each object's state before its first update (the S0E of its spawn); arrows, thrown entities, items, orbs, TNT and falling blocks tick in the one list walk
    mobs.spawnLoot = (events) => spawnLoot({ xpOrbs, items }, events); // a death's drops and orbs join the list in the dying entity's own turn (entities.js flushLoot)
    mobs.ignite = (x, y, z) => fire.ignite(x, y, z); // fireballs.js: a small fireball lights the cell beside the block it hit
    mobs.potions.load(record.thrownPotions);
    if (Array.isArray(record.fireballs) && record.fireballs.length) { mobs.fireballs.load(record.fireballs, world.dimension ?? 0); mobs.skulls.load(record.fireballs, world.dimension ?? 0); } // blaze/ghast fireballs and wither skulls in flight
    // World.rand for EntityLiving.onSpawnWithEgg, and World.func_147462_b at a block.
    mobs.worldRandom = weather.random;
    mobs.localDifficulty = (x, y, z) => localDifficulty(mobs.difficulty, survival.time, inhabited.value, (world.isLoaded(x,z) || !!mobs.ring?.holds(x,z)) && y >= 0 && y < world.height);
    // SpawnerAnimals (natural-spawning.md): the saved sky light, World.getBlockLightValue with skylightSubtracted 10 while
    // thundering and 0 (getFullBlockLightValue, animals), the weather and WorldInfo's spawn point (overworld only here).
    mobs.skyLightAt = (x, y, z) => (scene.light ? scene.light.skyAt(x, y, z) : 15);
    mobs.thunderLightAt = (x, y, z) => (scene.light ? scene.light.level(x, y, z, 10) : 15);
    mobs.fullLightAt = (x, y, z) => (scene.light ? scene.light.level(x, y, z, 0) : 15);
    mobs.isThundering = () => weather.isThundering();
    mobs.spawnPoint = () => spawnPointOf(active);
    mobs.loadTotalTime(record.totalTime ?? record.player?.time); // WorldInfo.getWorldTotalTime drives the 400-tick animal cadence
    mobs.naturalSpawning = true;
    // Headless terrain columns for the spawner's chunks beyond the resident window (headless-columns.js, natural-spawning.md).
    mobs.ring = createRing(world, { worker: !!streamPrefetch && !streamPrefetch.failed });
    if (streamPrefetch) streamPrefetch.ring = mobs.ring;
    entitySub = null;
    mobs.lightSubtracted = () => entitySubtracted();
    mobs.spawnSubtracted = () => spawnSubtracted; // b90 tiles90
    mobs.spawnLightAt = (x, y, z) => (scene.light ? scene.light.level(x, y, z, spawnSubtracted) : 15);
    if (mobs.ring) { // ring mobs tick and ring columns take edits (natural-spawning.md "Round 5")
      attachRing(world, mobs.ring);
      mobs.ring.isHydrated = (cx, cz) => !streamStorage || streamStorage.loaded.has(`${cx},${cz}`);
      if (streamStorage) streamStorage.margin = 7; // hydrate the stored edits of every ring column too
      wrapMobHooks(mobs, mobs.ring, () => entitySubtracted());
      wrapRandomTickLight(world, mobs.ring, () => entitySubtracted(), trees, farming); // random ticks in ring chunks read RingLight (natural-spawning.md "Round 8")
    }
    arrows.wet = (a) => isWet(weather, world, { x: a.x, y: a.y, z: a.z, inWater: a.water }, 0.5);
    mobRenderer.clear();
    animation.reset();
    eating = null;
    stepDistance = 0;
    wasInWater = false;
    survival = new Survival(legacyPlayer(record), record.mode || "creative");
    statsLive.bind(survival);
    // Achievements belong to the world (a portal trip keeps them in memory); the hint waits for "Taking Inventory".
    if (achievementsFor !== (record.rootId ?? record.id)) { achievements.load(record.achievements); stats.load(record.stats); scoreboardFromJSON(scoreboard, record.scoreboard); scoreboardLive.respawn(); statsLive.attacker = null; achievementsFor = record.rootId ?? record.id; }
    achievementToast.clear();
    if (!achievements.has("openInventory")) achievementToast.hint(BY_ACHIEVEMENT.openInventory);
    containerResidency?.dispose();
    containerResidency=world.streaming&&!world.isDimension?new ContainerResidency(world,record.id,survival,{scope:record.containerScope,onError:e=>{pause();toast('Could not load saved containers. Reopen the world to retry: '+e.message);}}):null;
    survival.furnaceActive = key => !world.streaming || world.isTicking(...[key.split(",")[0],key.split(",")[2]].map(Number));
    survival.furnaceChanged = key => redstoneRuntime?.containerClosed([key]);
    genPrimed = []; // generated primed TNT handed over before the saved `primed` list is read below
    restorePopulation(record,world,survival,mobs);
    if (record.villages) mobs.villages.loadJSON(record.villages);
    materializeFresh();
    if (pendingBonusChests) { Object.assign(survival.chests, pendingBonusChests); pendingBonusChests = null; saved = false; } // placed at creation (openWorld), tile data handed over here
    // A new EntityPlayerMP is spawn-protected for 60 ticks (damage is refused, Creative or not).
    survival.protection = 60;
    inhabited = new InhabitedTime(record.inhabited, survival.time);
    updateDifficulty();
    for (const key of Object.keys(survival.chests)) migrateChestFacing(world, survival.chests, ...key.split(",").map(Number)); // b93 tiles93: an old save's record facing moves into the cell once, here (the renderer repeats it for chunks that load later)
    // Chest blocks saved without tile data get the facing onBlockAdded gives them.
    for (const [key, b] of world.edits) {
      if (isChestBlock(b) && !survival.chests[key]) adoptChest(world, survival.chests, ...key.split(",").map(Number)); // b91 tiles91: the cell metadata is the facing
      if (b === ENDER_CHEST) survival.enderTiles[key] ??= newEnderTile(); // lid state for the renderer (not saved)
    }
    chestRenderer.sync(world, survival.chests, undefined, survival.enderTiles);
    const p = record.position,
      valid =
        p &&
        [p.x, p.y, p.z].every(Number.isFinite) &&
        p.x > world.minX + 1 &&
        p.x < world.maxX - 1 &&
        p.z > world.minZ + 1 &&
        p.z < world.maxZ - 1 &&
        p.y >= 0 &&
        p.y < world.height;
    position.copy(
      valid
        ? new THREE.Vector3(p.x, p.y, p.z)
        : new THREE.Vector3(...Object.values(await spawnPosition())),
    );
    if (collides(world, ...position.toArray()))
      position.copy(new THREE.Vector3(...Object.values(await spawnPosition())));
    previous.copy(position);
    yaw = valid && Number.isFinite(p.yaw) ? p.yaw : 0;
    pitch =
      valid && Number.isFinite(p.pitch)
        ? Math.max(-Math.PI / 2, Math.min(Math.PI / 2, p.pitch))
        : 0;
    playerBody.reset(position, yaw, pitch);
    // Saved item entities; piles from before 0.10 (and pre-0.7 death piles
    // that stored a whole inventory) become one entity per stack.
    items.load(
      (Array.isArray(record.drops) ? record.drops : []).map((d) =>
        d && !d.stack && !Array.isArray(d.stacks) && d.inventory
          ? { ...d, death: true, stacks: new Survival({ inventory: d.inventory, durability: d.durability }).inventory.main.filter(Boolean) }
          : d,
      ),
      (st) => survival.inventory.read(st, true), // a Count 0 drop is kept (EntityItem.readEntityFromNBT)
      survival.time,
      { reload: realLoad },
    );
    for (const d of pendingBonusDrops.splice(0)) items.dropBlock([makeStack(d.id, 1, 0)], d.x, d.y, d.z); // b75: the torch that could not stay (after items.load, which replaces the list)
    projectiles.load(record.projectiles);
    eyes.load(record.eyes);
    if (!mapStore.remote) maps.load(record.maps); // b69 mpmaps: a dimension trip on a server keeps the maps the server sent
    rockets.load(record.rockets);
    fishing.load(record.fishing);
    objectTracker = new ObjectTracker(10, Math.random, entityIds); // a fresh client world: nothing is tracked yet
    bindObjectTracker();
    primed = watchJoin((Array.isArray(record.tnt) ? record.tnt : []).filter((t) => t && [t.x, t.y, t.z, t.vx, t.vy, t.vz, t.fuse].every(Number.isFinite)).map((t) => Object.assign(primeTnt(t.x, t.y + TNT_Y_OFFSET, t.z, { fuse: t.fuse }), loadTntPlacer(t, !realLoad), { vx: t.vx, vy: t.vy, vz: t.vz, fire: Number.isInteger(t.fire) ? t.fire : 0 }, entityBaseRestore(t))), joinedAs("tnt")); // b105 spcopy105: a stash keeps the placer, a real load drops it (EntityTNTPrimed saves only Fuse)
    if (genPrimed) { primed.push(...genPrimed); genPrimed = null; }
    tntRenderer?.clear();
    arrows.load(record.arrows);
    if (realLoad) forgetOwnerBodies(projectiles, mobs.potions, arrows); // b97 credit97: zk saves only ownerName (looked up live), zc no owner: a real reload drops the stashed dead body
    restoreSavedOrder(mobs, orderGroups({ mobs, items, xpOrbs, primed, arrows, projectiles, falling, minecarts, boats, hanging, rockets }, record)); // b52so: the saved list order
    scene.setArrows(objectViews(objectTracker, arrows.list, "arrow"));
    velocity.set(0, 0, 0);
    flying = record.flying === true && survival.creative; // level.dat abilities.flying (import)
    setAbilitySpeeds(record.abilitySpeeds); // b98 entnbt98: abilities.walkSpeed / flySpeed drive the movement speed (code-read only)
    grounded = false;
    motion.reset();
    collidedH = false;
    mining = null;
    mineHeld = false;
    mineCooldown = 0;
    if (import.meta.env.DEV) editActionLog.length = 0;
    fallDistance = 0;
    rider = createPlayerRider();
    const vehicle = vehicleState();
    restorePlayerVehicle(vehicle);
    applyVehicleState(vehicle);
    previous.copy(position);
    playerBody.reset(position, yaw, pitch);
    keys.clear();
    accumulator = 0;
    performance.mark?.('trip:runtimes');
    const warmed = slice ? scene.warmShaders() : null; // the End's sky and portal programs link here, behind the loading screen, while the workers mesh
    if (slice) await scene.buildPendingAsync(yieldTask); // column meshes in the worker pool (the page thread when there is none)
    await warmed;
    if (slice) { // the random-tick refcounts of the resident columns (WorldChunk.sectionTickCount, built on first use) are counted here, in slices, instead of in the first tick
      const cols = [...world.chunks.values()];
      for (let i = 0; i < cols.length;) { const end = performance.now() + 8; while (i < cols.length && performance.now() < end) cols[i++].sectionTickCount?.(0); await yieldTask(); }
    }
    performance.mark?.('trip:built');
    screen = "playing";
    saveFailed = false;
    gui.hide();
    $("#hud").classList.remove("hidden");
    $("#vignette").classList.add("in-game");
    $("#world-label").textContent = record.name;
    $("#save-label").textContent = record.remote ? 'Connected to ledoge0' : 'Saved on this device';
    $("#mode-label").textContent = survival.mode.toUpperCase();
    $("#hud").classList.toggle("survival", !survival.creative);
    closeModal();
    renderHotbar();
    renderVitals();
    save();
    scene.setTime(survival.time);
    scene.camera.position.copy(position);scene.camera.position.y+=PHYSICS.eye;scene.camera.rotation.set(pitch,yaw,0,"YXZ");
    restoreSleep(record.bed);
    if (record.wakeFromBed) { // imported level.dat player saved Sleeping: woken at once, standing beside the bed (bed.js)
      const feet = wakeSavedSleeper(world, record.wakeFromBed);
      if (feet) { position.set(feet.x, feet.y, feet.z); previous.copy(position); playerBody.reset(position, yaw, pitch); }
      delete record.wakeFromBed;
    }
    if (survival.health <= 0) die();
    else {
      requestLock();
    }
  } catch (e) {
    console.error(e);
    toast("Could not open this world: " + e.message);
  }
}
// ---- Chat and commands (chat-ui.js GuiChat/GuiNewChat, commands.js ServerCommandManager, command-host.js game state) ----
let chatOpen = false;
// /debug's Profiler (profiler.js) over the tick loop below, and the tick counter (MinecraftServer.getTickCounter) it reports.
const profiler = new Profiler();
// F3 debug screen (debug-overlay.js): the Shift+F3 pie reads a second Profiler over the frame; the tick phases feed both.
const clientProfiler = new Profiler(), debugOverlay = new DebugOverlay($("#debug"));
const tickProf = { start: (n) => { profiler.start(n); clientProfiler.start(n === "root" ? "tick" : n); }, endStart: (n) => { profiler.endStart(n); clientProfiler.endStart(n); }, end: () => { profiler.end(); clientProfiler.end(); } };
let debugChart = false, debugSection = "root", debugSecond = { at: 0, updates: 0, shown: 0 }, debugCache = { at: 0 };
let tickCounter = 0;
// The tooltip of a show_item hover: JsonToNBT, ItemStack.loadItemStackFromNBT, then the inventory tooltip's lines and colours.
const TIP_CODES = { aqua: "b", blue: "9", gray: "7", pink: "d", purple: "5", red: "c", yellow: "e", white: "f", bold: "l", italic: "o" };
const itemHoverLines = (snbt) => {
  let stack = null;
  try { const tag = parseJsonNbt(snbt); stack = tag?.type === NBT.COMPOUND ? itemStackFromNbt(tag.value) : null; } catch { stack = null; }
  if (!stack || !ITEMS[stack.id]) return null;
  return tooltipLines(ITEMS[stack.id], stack, options.advancedTooltips).map((l, i) => (l.color ?? (i ? "gray" : "white")).split(" ").map((c) => (TIP_CODES[c] ? "§" + TIP_CODES[c] : "")).join("") + (l.italic ? "§o" : "") + l.text);
};
const commandHost = createCommandHost({
  active: () => active, world: () => world, weather: () => weather, mobs: () => mobs, minecarts: () => minecarts, spawners: () => spawners, rockets: () => rockets, entityHosts: () => ({ items, xpOrbs, primed, falling, boats, projectiles, arrows, eyes, mobs, hanging, dimension: world.dimension ?? 0 }), survival: () => survival, experience: () => experience,
  position: () => ({ x: position.x, y: position.y, z: position.z }),
  storedTop: (x, z) => dims.storedTop({ id: rootIdOf(active) }, dimensionOf(active), x, z),
  seed: () => active.seed,
  scoreboard: () => scoreboard,
  beaconTile: (x, y, z) => beacons.ensure(x, y, z),
  commandTile: (x, y, z) => redstoneRuntime?.commandBlocks.tile(x, y, z),
  signs: () => signs, music: () => redstoneRuntime?.music ?? null, comparators: () => redstoneRuntime?.redstone?.tiles ?? null, // b83 plants83: /setblock data tags (setblock-tags.js)
  stackName: (s) => stackName(s, ITEMS) || ITEMS[s.id]?.name || "",
  giveDrop: (s, owner) => { const e = items.dropPlayer(s, position, yaw, pitch); if (e) { e.delay = 0; e.owner = owner; } },
  refreshInventory: () => { renderHotbar(); renderVitals(); saved = false; },
  changed: () => { saved = false; },
  setTime: (t) => scene.setTime(t),
  setLook: (y, p) => { yaw = y; pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, p)); }, // b84 cmdfix84
  teleport: (x, y, z, look) => { if (look && Number.isFinite(look.yaw) && Number.isFinite(look.pitch)) { yaw = look.yaw; pitch = look.pitch; } if (rider.vehicle) { const v = vehicleState(); detachPlayerVehicle(v); applyVehicleState(v); } position.set(x, y, z); previous.copy(position); velocity.set(0, 0, 0); fallDistance = 0; saved = false; mobs?.ai?.player?.setLocation?.(position); /* b86 spcopy86: CommandTeleport (bv.b) -> setPlayerLocation: the copy is moved by the server and waits for the C06 */ }, // b83 cmdexec83: CommandTeleport dismounts a riding player first; the mount stays (executed)
  setDifficulty: (d) => { options.difficulty = difficultySetting(d); updateDifficulty(); try { localStorage.setItem("blockworld.settings", JSON.stringify(options)); } catch {} },
  lan: () => lan.open,
  shareToLan: (mode, cheats) => lan.share(mode, cheats),
  setMode: (mode) => {
    survival.mode = mode;
    survival.inventory.creative = survival.creative;
    if (!survival.creative) flying = false;
    active.mode = mode;
    $("#mode-label").textContent = mode.toUpperCase();
    $("#hud").classList.toggle("survival", !survival.creative);
    renderHotbar(); renderVitals(); saved = false;
  },
  updateBlock: (x, y, z) => scene.updateBlock(x, z, y),
  destroyBlock: (x, y, z) => breakBlock([x, y, z], false),
  dropStacks: (stacks, x, y, z) => items.dropBlock(stacks, x, y, z), // b82 pots82: a /setblock-replaced pot's plant (command-host.js)
  spillTile: (stacks, x, y, z) => items.spill(stacks.map(copyStack), x, y, z), // b87 tiles87: a /setblock-replaced container's slots (BlockContainer breakBlock spill)
  achievements: () => achievements,
  stats: () => stats,
  profiler,
  tickCounter: () => tickCounter,
  // CommandDebug writes debug/profile-results-*.txt; the browser offers the file as a download.
  saveFile: (name, text) => downloadBlob(new Blob([text], { type: "text/plain" }), name),
});
const commands = createCommandRunner(commandHost);
// NetHandlerPlayServer chat: single player is not exempt from the spam kick unless the owner may use commands (oi.g).
const chatSpam = new SpamCounter();
function chatSpamGate(text, deliver) {
  if (multiplayer) return deliver(text);
  const r = chatPacket(chatSpam, tickCounter, text, commandHost.cheats);
  if (r.deliver !== null) deliver(r.deliver);
  if (r.kick) { leaveToTitle(true); toast(r.kick); }
}
const chatUi = new ChatUi(document, {
  // ServerConfigurationManager prints "<Player> message"; a leading "/" runs the command.
  submit: (text) => chatSpamGate(text, (text) => { if (multiplayer) multiplayer.send({ type: 'chat', text }); // the server runs "/" lines (permission text for non-operators)
    else if (text.startsWith("/")) commands.run(text); else printChat(chatTextComponent(scoreboard.formatName(PLAYER_NAME), text, PLAYER_NAME), 0, false); }),
  // GuiChat.func_146407_a: with chatLinksPrompt a GuiConfirmOpenLink asks first; Yes opens a new tab, and every choice returns to the chat.
  confirmLink: (url) => {
    const typed = chatUi.input.value;
    gui.show(menus.confirmOpenLink(url, (yes) => {
      if (yes) window.open(url, "_blank", "noopener");
      gui.hide();
      chatUi.input.value = typed;
      chatUi.input.focus();
    }));
  },
  openLink: (url) => window.open(url, "_blank", "noopener"),
  complete: (before) => commands.complete(before),
  remote: () => true, request: (text) => { if (multiplayer) multiplayer.send({ type: 'tabReq', text }); else chatUi.tabReply(spTabComplete(text, { name: PLAYER_NAME, cheats: commandHost.cheats, complete: (t) => commands.complete(t, true) })); }, // b69 mptabcomplete: C14 while connected, the reply (S3A) goes to chatUi.tabReply; b70 sptab70: single player answers at once like the integrated server
  // GuiScreen.func_146283_a: show_achievement and show_item hovers.
  hoverInfo: { stat: (id) => statHover(id, { itemName: (n) => commandHost.statItemName(n) }), item: itemHoverLines },
  close: () => closeChat(),
  stay: () => bedSleep.sleeping,
  visible: () => !!active && screen !== "home",
});
// GuiChat: no pause, but the pointer is released and the movement keys stop (the same state the sleep screen uses).
function openChat(prefill = "") {
  if (chatOpen || screen !== "playing" || gui.open || survival.health <= 0 || !chatCanOpen(options.chatVisibility)) return;
  chatOpen = true;
  screen = "inventory";
  mining = null; mineHeld = false; eating = null;
  keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  chatUi.open(prefill);
}
function closeChat() {
  if (!chatOpen) return;
  chatOpen = false;
  chatUi.close();
  if (screen === "inventory" && !containerView) resume();
}
function resume() {
  chatOpen = false;
  chatUi.close();
  // GuiSleepMP sends C0B action 3. NetHandlerPlayServer (nh.a(jj)) keeps
  // the wake fade and sets the bed spawn even on a voluntary exit.
  if (bedSleep.sleeping) { bedWake(false, true); return; }
  if (survival.health <= 0) {
    screen = "playing";
    die();
    return;
  }
  closeModal();
  gui.hide();
  screen = "playing";
  keys.clear();
  requestLock();
}
// ---- Beds (bed.js): BlockBed.onBlockActivated, the sleeping pose, the sleep fade and waking up ----
let bedFade = null, bedButton = null, lastHealth = 0;
function showBedScreen() {
  if (!bedFade) {
    bedFade = document.createElement("div");
    bedFade.style.cssText = "position:fixed;inset:0;z-index:30;pointer-events:none;background:#101020;opacity:0;display:none";
    bedButton = document.createElement("button");
    bedButton.type = "button";
    // A GuiButton like the menus' (menu-screens.css .mc-button), labelled multiplayer.stopSleeping.
    bedButton.className = "mc-button";
    bedButton.setAttribute("aria-label", BED_TEXT.leave);
    bedButton.innerHTML = `<span class="mc-text mc-label" style="left:0;width:100%;text-align:center;top:calc(6*var(--u))">${textHtml(BED_TEXT.leave, null)}</span>`;
    // GuiSleepMP.initGui: a 200x20 button at (width / 2 - 100, height - 40), in GUI pixels. Centred with `left`, since
    // .mc-button (like the old .button) forces transform:none.
    bedButton.style.cssText = "position:fixed;box-sizing:border-box;left:calc(50% - 100*var(--u));bottom:calc(20*var(--u));width:calc(200*var(--u));height:calc(20*var(--u));--hw:100;z-index:31;display:none";
    bedButton.addEventListener("mousedown", (e) => e.preventDefault());
    bedButton.onclick = () => bedWake(false, true);
    document.body.append(bedFade, bedButton);
  }
  bedFade.style.display = "block";
  bedButton.style.display = "block";
  // GuiSleepMP extends GuiChat: the input field and the chat history are open above the Leave Bed button.
  chatOpen = true;
  chatUi.open();
}
function hideBedScreen() {
  if (bedButton) bedButton.style.display = "none";
  chatOpen = false;
  chatUi.close();
}
// GuiIngame.renderSleepFade: the 0x101020 wash follows sleepTimer and fades over the ten ticks after waking.
function updateBedFade() {
  if (!bedFade) return;
  const a = bedSleep.overlay;
  bedFade.style.opacity = String(a);
  if (a === 0 && !bedSleep.sleeping) bedFade.style.display = "none";
}
const SLEEP_EYE_RISE = 0.42 - 0.3; // orientCamera's sleeping offsets above posY
// Not native: 1.7.10 cuts straight to the lying view. Clicking a bed glides the camera there over BED_EASE_MS instead.
const BED_EASE_MS = 450;
let bedEase = null;
function enterSleep(ease = false) {
  bedEase = ease ? { position: scene.camera.position.clone(), quaternion: scene.camera.quaternion.clone(), start: performance.now() } : null;
  screen = "inventory";
  mining = null; mineHeld = false; eating = null;
  keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  // The 0.2-high lying box sits at posY - yOffset = y + 0.7375 (bed.js boxY); the camera override in the frame loop supplies the lying view.
  position.set(bedSleep.pos.x, bedSleep.boxY, bedSleep.pos.z);
  previous.copy(position);
  velocity.set(0, 0, 0);
  showBedScreen();
}
// BlockBed.onBlockActivated for a click on either half; the server-side checks are in bed.js.
function useBed(x, y, z) {
  if (survival.health <= 0 || bedSleep.sleeping) return;
  const boom = bedExplosion(world, x, y, z); // Nether/End: the bed explodes (dimension-live.js)
  if (boom) { for (const [bx, by, bz] of boom.cells) scene.updateBlock(bx, bz, by); if (boom.cells.length) explodeAt(boom.x, boom.y, boom.z, boom.size, { smoking: true, flaming: true }); return; }
  const ctx = {
    player: { x: position.x, y: position.y, z: position.z, alive: true },
    daytime: entitySubtracted() < 4, // b92 tiles92: a click is handled between ticks, so World.isDaytime reads what the last WorldServer.tick left
    // EntityMob within 8 x 5 x 8 of the head cell (strict box intersection).
    monsterNear: (b) => mobInBox(mobs?.entities, b, ENTITY_TYPES), // EntityMob only (bed.js ENTITY_MOB): slimes and ghasts do not block sleep
    otherSleeperAt: () => false,
  };
  const out = activateBed(world, x, y, z, bedSleep, ctx);
  if (out.message) showChatLine(document, out.message);
  if (bedSleep.sleeping) { enterSleep(thirdPersonView === 0); saved = false; lastHealth = survival.health; }
}
// EntityPlayer.wakeUpPlayer(resetTimer, update, setSpawn): stand beside the bed (or above its head), clear the occupied bit.
function bedWake(resetTimer, setSpawn, leaveScreen = true) {
  if (multiplayer) { multiplayer.send({ type: 'sleepLeave' }); return; } // b66 mpsleep: C0B action 3; the server's S0B wakes this player
  const head = bedSleep.bed, feet = bedSleep.wake(world, resetTimer, setSpawn);
  if (!feet) return;
  if (head) scene.updateBlock(head[0], head[2], head[1]);
  position.set(feet.x, feet.y, feet.z);
  previous.copy(position);
  velocity.set(0, 0, 0);
  mobs?.ai?.player?.setLocation?.(position); // b86 spcopy86: wakeUpPlayer (mw.a(ZZZ)) -> setPlayerLocation
  hideBedScreen();
  saved = false;
  if (leaveScreen && screen === "inventory" && !containerView) resume();
}
// WorldServer.tick (mt.b) checks the previous player tick's sleep timer
// after weather and before the ordinary clock increment. A frozen clock
// skips only the time change. Everyone still wakes and the weather clears.
function finishNight() {
  if (!bedSleep.fullyAsleep) return;
  if (!survival.timeFrozen) survival.time = nextMorning(survival.time);
  bedWake(false, true);
  weather.rainTime = 0; weather.thunderTime = 0; weather.raining = false; weather.thundering = false;
}
function tickBed() {
  if (!bedSleep.sleeping && bedSleep.timer === 0) { updateBedFade(); return; }
  if (bedSleep.sleeping && survival.health < lastHealth) { lastHealth = survival.health; bedWake(true, false); return; }
  lastHealth = survival.health;
  const call = bedSleep.tick(world, entitySubtracted() < 4);
  if (call) bedWake(call[0], call[2]);
  updateBedFade();
}
// b66 mpsleep (multiplayer): the server's S0A / S0B and bed messages (client-sleep.js).
function mpSleepMessage(m) {
  if (m.type === "sleepIn") {
    if (bedSleep.begin(world, m.x, m.y, m.z, { player: { x: m.x, y: m.y, z: m.z, alive: true }, daytime: false }) === "OK") { enterSleep(thirdPersonView === 0); saved = false; lastHealth = survival.health; }
  } else if (m.type === "sleepWake") {
    if (clientWake(bedSleep)) { hideBedScreen(); if (screen === "inventory" && !containerView) resume(); }
  } else { const text = sleepText(m.key); if (text) showChatLine(document, text); }
}
// A saved sleeping player lies down again when the bed is still there.
function restoreSleep(data) {
  if (!data?.sleeping || !Array.isArray(data.sleeping.bed) || world.get(...data.sleeping.bed) !== BED) return;
  const [x, y, z] = data.sleeping.bed;
  if (bedSleep.begin(world, x, y, z, { player: { x, y, z, alive: true }, daytime: false }) !== "OK") return;
  bedSleep.timer = Math.max(0, Math.min(100, data.sleeping.timer | 0));
  enterSleep();
}
function pause() {
  if (screen === "home" || screen === "dead") return;
  mining = null;
  mineHeld = false;
  eating = null;
  closeModal();
  screen = "paused";
  keys.clear();
  save();
  if (document.pointerLockElement) document.exitPointerLock();
  // GuiIngameMenu (menus.js).
  gui.show(menus.ingameMenu());
}
function goHome() { leaveToTitle(true); }
let leaveRecorded = false;
async function leaveToTitle(keep) {
  if (exiting) return;
  if (!leaveRecorded) {
    statsLive.leaveGame(); // Count the session once, even across retries.
    leaveRecorded = true;
  }
  if (keep && active && !active.remote) {
    exiting = true;
    const record = active;
    if (screen !== "dead") screen = "paused";
    keys.clear();
    if (document.pointerLockElement) document.exitPointerLock();
    gui.show(saveExitScreen({}));
    let committed = false;
    try {
      // A failed pause/autosave puts its dirty columns back. Wait for that
      // before capturing the final snapshot, even when Quit is clicked fast.
      await pendingSave;
      committed = await save();
    } catch (error) {
      console.error("Could not save world", error);
      pendingSave = null;
    } finally { exiting = false; }
    if (active !== record) return;
    if (!committed) {
      saveFailed = true;
      gui.show(saveExitScreen({
        failed: true, retry: goHome, backup: () => exportWorld(record),
        back: () => screen === "dead" ? showGameOver() : gui.show(menus.ingameMenu()),
      }));
      return;
    }
  }
  leaveRecorded = false;
  leaveMultiplayer();
  lan.close();
  sounds.stopStreams(); // Minecraft.loadWorld(null): SoundHandler.stopSounds
  hideBedScreen();
  screen = "home";
  closeModal();
  keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  $("#hud").classList.add("hidden");
  $("#vignette").classList.remove("in-game");
  gui.show(menus.mainMenu());
}
function openHorse(e) { openContainer(new HorseContainer(survival.inventory, mobs.horseGear(e), () => { saved = false; }, e.customName), "horse", String(e.id)); containerView.horseMob = e; }
function inventory(station = false) {
  // EntityClientPlayerMP.func_110322_i: the inventory key while riding a horse asks the server for the horse screen (C0B 7).
  if (!station && multiplayer?.ready && active?.remote && mountedHorse(remoteMobs, mpRiding)) { multiplayer.horseInventory(); return; } // b77: EntityPlayerSP.func_110322_i sends C0B 7; the server's S2D opens the window; b81: bje.j asks only for a horse (no saddle test)
  if (!station && ridingHorse(rider)) { const ridden = riddenHorse(rider); if (ridden) openHorse(ridden); return; } // b81: riding any horse sends C0B 7, never the player's own screen; wi.g opens a tame one's
  if (survival.creative && !station) {
    openCreative();
    return;
  }
  if (!station) { achievements.trigger("openInventory"); multiplayer?.openInventory?.(); }
  const container = station ? survival.openWorkbench() : survival.openInventory();
  container.onCraft = (stack, n) => { const id = craftedAchievement(stack?.id); if (id) achievements.trigger(id); statsLive.crafted(stack, n); };
  openContainer(container, station ? "workbench" : "inventory");
  if (!station && multiplayer?.ready && active?.remote && !survival.creative) { containerView.remote = { client: multiplayer, inv: true }; wireInvClicks(container, multiplayer); } // b60: the server runs window 0's clicks
}
// GuiContainerCreative: tabs, the scrolling 9 x 5 item grid, search and the survival inventory tab.
function openCreative() {
  const gui = new CreativeScreen(survival.inventory, {
    playerContainer: () => survival.openInventory(),
    tooltip: (s) => tooltipLines(ITEMS[s.id], s, options.advancedTooltips).map((l) => l.text),
    tick: () => tickCounter,
  });
  openContainer(gui.container, "creative", null, gui);
  if (multiplayer?.ready && active?.remote) wireCreative(gui, survival.inventory, multiplayer); // b61: C10 invCreative for each changed slot and thrown stack
}
function tabIcon(t) {
  const i = t.icon;
  if (i.id) return icon(i.id);
  if (i.potion) return `<span class="vanilla-item-icon tinted-item" style="--tint:#${i.potion.toString(16).padStart(6, "0")};--base:url('/media/1.7.10/items/potion_overlay.png')"><i></i><img src="/media/1.7.10/items/potion_bottle_drinkable.png" alt=""></span>`;
  if (i.frames) return compassIcon(); // the Search Items tab uses the same animated compass as the item
  return `<img class="vanilla-item-icon" src="/media/1.7.10/${i.texture}.png" alt="">`;
}
// drawGuiContainerBackgroundLayer: unselected tabs, the tab background, search
// field and scrollbar, then the selected tab on top.
function renderCreativeBody() {
  const view = containerView,
    { gui, container } = view,
    selected = gui.tab,
    tabHtml = (t) => {
      const a = tabArea(t, t === selected);
      return `<button class="creative-tab${t === selected ? " selected" : ""}" data-creative-tab="${t.index}" aria-label="${esc(t.name)}" aria-pressed="${t === selected}" style="left:calc(${a.x}*var(--u));top:calc(${a.y}*var(--u));background-position:calc(${-a.u}*var(--u)) calc(${-a.v}*var(--u))!important"><span style="left:calc(${a.iconX - a.x}*var(--u));top:calc(${a.iconY - a.y}*var(--u))">${tabIcon(t)}</span></button>`;
    };
  drawLabel($("#modal-title"), selected.name);
  $("#modal-title").hidden = !selected.title;
  $("#modal .creative-body").innerHTML =
    CREATIVE_TABS.filter((t) => t !== selected).map(tabHtml).join("") +
    `<i class="creative-background" style="background-image:url('/media/1.7.10/gui/container/creative_inventory/tab_${selected.background}')"></i>` +
    (selected === SEARCH ? '<span class="creative-search" id="creative-search" role="textbox" aria-label="Search items"></span>' : "") +
    (selected.scrollbar ? '<i class="creative-scroll" id="creative-scroll"></i>' : "") +
    tabHtml(selected) +
    "" +
    slotsHtml(container);
  view.shown = [];
  attachPaperdoll(selected === SURVIVAL_TAB ? "creative" : null);
}
const CONTAINER_TITLES = { inventory: "Inventory", workbench: "Crafting", furnace: "Furnace", creative: "", anvil: "Repair & Name", enchanting: "Enchant", merchant: "Villager", beacon: "Beacon" },
  CONTAINER_CLASSES = { furnace: "furnace-modal", chest: "chest-modal", dispenser: "dispenser-modal", horse: "horse-modal", brewing: "brewing-modal", hopper: "hopper-modal", creative: "creative-modal", anvil: "anvil-modal", enchanting: "enchanting-modal", merchant: "merchant-modal", beacon: "beacon-modal" };
// Slots are addressed by list index: wrapped creative slots all keep slotNumber 0.
// GuiContainer.drawScreen: .container-draw holds one .gui-slot per Slot (items, counts, quads from container-widgets.js slotDrawOps); the
// <button>s over it are transparent hit / focus targets that keep the aria-labels (the pointer hit test is GuiContainer.func_146981_a).
const slotsHtml = (container) => {
  const hide = (slot) => (slot.x < -1000 || slot.enabled === false ? " hidden" : ""), at = (slot) => `left:calc(${slot.x}*var(--u));top:calc(${slot.y}*var(--u))`;
  return `<div class="container-slots"><div class="container-draw" aria-hidden="true">${container.slots.map((slot, i) => `<div class="gui-slot" data-draw-slot="${i}"${hide(slot)} style="${at(slot)}"></div>`).join("")}</div>${container.slots.map((slot, i) => `<button class="container-slot" data-container-slot="${i}"${hide(slot)} style="${at(slot)}"></button>`).join("")}</div>`;
};
// GuiCommandBlock: Creative + command permission required; text and tracking changes are applied on Done only.
function openCommandBlock(x, y, z, cartTile = null, atClick = false) {
  // The client opens GuiCommandBlock from its own tile whoever clicks (probe 'commandblock-tile', a Survival player); the server's MC|AdvCdm refuses a non-creative or non-op sender, so only `done` is gated.
  if (!atClick && (!survival.creative || !commandHost.cheats)) return;
  const tile = cartTile ?? redstoneRuntime.commandBlocks.tile(x, y, z);
  screen = "inventory"; mining = null; mineHeld = false;
  document.exitPointerLock?.();
  gui.show(commandBlockScreen({
    command: tile.command, lastOutput: tile.lastOutput, // bfh shows func_145749_h whatever TrackOutput says
    done: (command) => { if (!cartTile && multiplayer && active?.remote) { multiplayer.blockCommand(x, y, z, command); resume(); return; } /* b80 mpcmd80: bfh Done sends MC|AdvCdm type 0 and sets nothing locally; the server's S35 brings the command */ if (!survival.creative || !commandHost.cheats) { resume(); return; } tile.command = command; if ("watch24" in tile) tile.watch24 = tile.lastOutput ?? "null"; /* MC|AdvCdm: setCommand then func_145756_e (nh, bytecode-read) */ saved = false; resume(); },
    cancel: resume,
  }));
}
// b63: a command block minecart on the dedicated server. The copy carries the command (watcher 23); Done sends MC|AdvCdm (vehCmd), the server accepts only a Creative operator.
function openMpCommandCart(aim) {
  const tile = aim.vehicle?.command;
  if (!tile || !multiplayer) return;
  screen = "inventory"; mining = null; mineHeld = false;
  document.exitPointerLock?.();
  gui.show(commandBlockScreen({ command: tile.command, lastOutput: tile.lastOutput, done: (command) => { multiplayer?.vehCommand(aim.key, command); resume(); }, cancel: resume }));
}
function openContainer(container, kind, key = null, gui = new ContainerScreen(container)) {
  screen = "inventory";
  mining = null;
  mineHeld = false;
  const decorations =
    kind === "enchanting"
      ? enchantDecorationsHtml()
      : kind === "beacon"
      ? beaconDecorationsHtml()
      : kind === "merchant"
      ? merchantDecorationsHtml()
      : kind === "anvil"
      ? anvilDecorationsHtml()
      : kind === "brewing"
      ? '<i class="brewing-bubbles" id="brewing-bubbles"></i><i class="brewing-arrow" id="brewing-arrow"></i>'
      : kind === "furnace"
      ? '<i class="furnace-flame" id="furnace-flame"></i><i class="furnace-arrow" id="furnace-arrow"></i>'
      : kind === "horse"
      ? `${container.horse.chested ? '<i class="horse-chest-bg"></i>' : ""}${horseWearsArmor(container.horse.rawType ?? container.horse.type) ? '<i class="horse-armor-bg"></i>' : ""}`
      : kind === "chest" || kind === "dispenser" || kind === "hopper"
        ? '<i class="chest-bottom" aria-hidden="true"></i>'
        : "";
  // GuiContainer shell (container-screens.js): drawDefaultBackground gradient, panel at guiLeft / guiTop, glyph labels, no title bar or close button.
  const shellTitle = kind === "inventory" || kind === "workbench" ? containerTitle("Crafting") : kind === "creative" ? "" : container.titleLocalized ? container.title : containerTitle(container.title ?? CONTAINER_TITLES[kind]); // titleLocalized: a CustomName shows unchanged (b74)
  containerShell(
    kind,
    kind === "creative" ? '<div class="creative-body"></div>' : slotsHtml(container) + decorations,
    CONTAINER_CLASSES[kind] ? `${CONTAINER_CLASSES[kind]} container-screen` : "inventory-modal native-inventory container-screen" + (kind === "workbench" ? " native-workbench" : ""),
    { title: shellTitle, inventory: containerTitle("Inventory"), rows: container.rows },
  );
  if (kind === "inventory") $("#modal .container-screen")?.insertAdjacentHTML("beforeend", '<div class="effect-list" id="effect-list"></div>');
  attachPaperdoll(kind === "inventory" ? "inventory" : null);
  attachHorsePreview(kind === "horse" ? container.horse : null, () => windowHorseMob(containerView, remoteMobs)); // b79 live look
  if (kind === "chest") $("#modal .modal").style.setProperty("--rows", container.rows);
  $("#modal").insertAdjacentHTML("beforeend", '<div class="cursor-stack" id="cursor-stack" aria-hidden="true"></div><div class="slot-tooltip hidden" id="slot-tooltip" role="tooltip"></div>');
  drawLabels($("#modal")); // titles and the "Inventory" label in FontRenderer glyphs, 0x404040 without a shadow
  if (kind === "beacon") drawBeaconLabels($("#modal"));
  document.activeElement?.blur();
  containerView = { container, gui, kind, key, hovered: null, x: innerWidth / 2, y: innerHeight / 2, gx: -1, gy: -1, shown: [] };
  if (!(multiplayer?.ready && active?.remote)) containerView.tiles = heldTiles(survival, kind, key, container.keys); // b88 tiles88: the tile records isUseableByPlayer compares (container-tiles.js)
  enchantExtras?.dispose();
  enchantExtras = kind === "enchanting" ? new EnchantingScreenExtras(document.querySelector("#modal .enchanting-modal"), (canvas) => new EnchantingGuiBookView(canvas)) : null;
  const creative = kind === "creative",
    overlay = $("#modal"),
    javaButton = (b) => (b === 2 ? 1 : b === 1 ? 2 : b),
    // Pointer position in GUI pixels; creative tabs lie outside the 195 x 136 screen.
    at = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY),
        box = $("#modal .container-screen").getBoundingClientRect(),
        u = box.width / (creative ? GUI_WIDTH : kind === "beacon" ? 230 : 176),
        x = Math.floor((e.clientX - box.left) / u),
        y = Math.floor((e.clientY - box.top) / u);
      return { slot: slotAt(container.slots, x, y), outside: creative ? x < 0 || y < 0 || e.clientX >= box.right || e.clientY >= box.bottom : !el?.closest(".container-screen"), x, y };
    },
    // GuiContainerCreative.mouseMovedOrUp: releasing the left button over a tab selects it.
    switchTab = (t) => {
      const before = gui.tab;
      gui.setTab(t);
      if (gui.tab !== before) renderCreativeBody();
    };
  if (creative) renderCreativeBody();
  overlay.onpointerdown = (e) => {
    if (!containerView || e.target.closest(".close-button")) return;
    if (e.target.closest('#anvil-name')) return;
    const beaconButton = e.target.closest("[data-beacon]");
    if (beaconButton) { e.preventDefault(); beaconClick(beaconButton); return; }
    const stepper = e.target.closest("[data-merchant-step]");
    if (stepper) {
      // GuiMerchant.actionPerformed: the arrow buttons select the previous or next offer (MC|TrSel).
      e.preventDefault();
      if (!stepper.disabled && container.step(+stepper.dataset.merchantStep)) sounds?.play("gui.button.press", { volume: 0.25, pitch: 1 });
      return refreshContainer();
    }
    const option = e.target.closest("[data-enchant-option]");
    if (option) {
      // GuiEnchantment.mouseClicked: any button on an option sends enchantItem.
      e.preventDefault();
      if (container.enchant(+option.dataset.enchantOption)) saved = false;
      return refreshContainer();
    }
    e.preventDefault();
    const { slot, outside, x, y } = at(e), button = javaButton(e.button);
    if (creative && button === 0) {
      gui.press(x, y);
      if (gui.tabAt(x, y)) return refreshContainer();
    }
    gui.down(slot, button, { outside, shift: e.shiftKey, time: performance.now() });
    refreshContainer();
  };
  overlay.onpointermove = (e) => {
    if (!containerView) return;
    containerView.x = e.clientX;
    containerView.y = e.clientY;
    const { slot, x, y } = at(e);
    Object.assign(containerView, { hovered: slot, gx: x, gy: y });
    if (creative) {
      if (!(e.buttons & 1)) gui.release();
      gui.drag(y);
    }
    if (e.buttons) gui.move(slot);
    refreshContainer();
  };
  overlay.onpointerup = (e) => {
    if (!containerView) return;
    if (e.target.closest('#anvil-name') || e.target.closest("[data-enchant-option]") || e.target.closest("[data-merchant-step]") || e.target.closest("[data-beacon]")) return;
    const { slot, outside, x, y } = at(e), button = javaButton(e.button), t = creative && button === 0 ? gui.tabAt(x, y) : null;
    if (creative && button === 0) gui.release();
    if (t) switchTab(t);
    else gui.up(slot, button, { outside, shift: e.shiftKey });
    refreshContainer();
  };
  overlay.onwheel = (e) => {
    if (!creative || !containerView) return;
    e.preventDefault();
    gui.wheel(-e.deltaY);
    refreshContainer();
  };
  overlay.oncontextmenu = (e) => e.preventDefault();
  // Keyboard activation of a focused slot or tab acts as a left click.
  overlay.onclick = (e) => {
    if (!containerView || e.detail !== 0) return;
    const stepper = e.target.closest("[data-merchant-step]");
    if (stepper) {
      if (!stepper.disabled && container.step(+stepper.dataset.merchantStep)) sounds?.play("gui.button.press", { volume: 0.25, pitch: 1 });
      return refreshContainer();
    }
    const option = e.target.closest("[data-enchant-option]");
    if (option) {
      if (container.enchant(+option.dataset.enchantOption)) saved = false;
      return refreshContainer();
    }
    const tab = e.target.closest("[data-creative-tab]");
    if (creative && tab) return switchTab(CREATIVE_TABS[tab.dataset.creativeTab]), refreshContainer();
    const slot = container.slots[e.target.closest("[data-container-slot]")?.dataset.containerSlot];
    if (!slot) return;
    gui.down(slot, 0, { time: performance.now() });
    gui.up(slot, 0);
    refreshContainer();
  };
  refreshContainer();
}
// GuiInventory.func_147046_a: the live player in the survival inventory and the creative inventory tab (inventory-player.js).
let paperdoll = null;
function attachPaperdoll(mode) {
  const screenEl = $("#modal .container-screen"), slots = screenEl?.querySelector(".container-slots") ?? null;
  if (!mode || !slots || !scene) return paperdoll?.detach();
  paperdoll ??= new InventoryPlayerView(scene);
  paperdoll.attach(slots.parentNode, slots, mode);
}
function paperdollFrame() {
  const box = $("#modal .container-screen")?.getBoundingClientRect();
  if (!paperdoll?.mode || !box || !containerView) return;
  const unit = box.width / PAPERDOLL_LAYOUTS[paperdoll.mode].width;
  paperdoll.frame(
    Math.floor((containerView.x - box.left) / unit),
    Math.floor((containerView.y - box.top) / unit),
    unit,
    {
      swing: animate.pose ? (animate.pose.progress < 1 ? animate.pose.progress : 0) : 0,
      armor: survival?.inventory?.armor ?? [],
      held: heldId(),
      heldDamage: survival.held?.damage || 0,
      heldColor: itemPassColor(survival.held), // b82: a firework star's pass 1 colour too (item-passes.js)
      heldGlint: stackHasEffect(survival.held, ITEMS[survival.held?.id]),
      hurt: survival.hurtTime > 0,
      sneak: motion.sneaking,
      riding: !!rider.vehicle || !!mpRiding, mountYaw: localMountYaw({ vehicle: rider.vehicle, riding: mpRiding, mobs: remoteMobs }, 1), // b79 riderpose79
      arrowCount: survival.arrowCount,
      arrowEntityId: playerBody.entityId,
      burning: survival.fire > 0,
      fireViewYaw: 180,
      invisible: survival.effects.has(INVISIBILITY),
    },
    playerBody,
    position,
  );
}
// GuiScreenHorseInventory draws the horse through func_147046_a (horse-preview.js).
let horsePreview = null;
function attachHorsePreview(horse, source) {
  const slots = $("#modal .container-screen .container-slots");
  if (!horse || !slots || !scene) return horsePreview?.detach();
  horsePreview ??= new HorsePreviewView(scene);
  horsePreview.attach(slots.parentNode, slots, horse, source);
}
function horsePreviewFrame() {
  const box = $("#modal .container-screen")?.getBoundingClientRect();
  if (!horsePreview?.mounted || !box || !containerView) return;
  const unit = box.width / HORSE_PREVIEW_LAYOUT.width;
  horsePreview.frame(Math.floor((containerView.x - box.left) / unit), Math.floor((containerView.y - box.top) / unit), unit);
}
function closeContainer() {
  paperdoll?.detach();
  horsePreview?.detach();
  enchantExtras?.dispose();
  enchantExtras = null;
  if (!containerView) return;
  const { container, kind, key, remote } = containerView;
  containerView = null;
  if (remote?.inv) remote.client.invClose(); else remote?.client.closeWindow(); // C0D (b60: window 0 has its own message)
  if (kind === "chest") redstoneRuntime?.containerClosed(container.keys); else if (key) redstoneRuntime?.containerClosed([key]);
  const overlay = $("#modal");
  overlay.onpointerdown = overlay.onpointermove = overlay.onpointerup = overlay.onwheel = overlay.oncontextmenu = overlay.onclick = null;
  container.close();
  if (kind === "chest") redstoneRuntime?.chestViewersChanged(container.keys); // a trapped chest's power follows its viewers
  if (remote?.inv) container.drops.length = 0; // b60: the server throws the cursor and the grid
  if (remote?.window) { container.drops.length = 0; mpWindow = null; } // the server throws the held stack (S2E / C0D)
  throwStacks(container.drops.splice(0));
  renderHotbar();
  saved = false;
}
// Draws every slot, the held stack and drag previews; only changed slots are rebuilt.
function refreshContainer() {
  if (!containerView) return;
  const view = containerView,
    { container, gui } = view,
    preview = gui.preview();
  if (view.kind === "anvil") refreshAnvil($("#modal"), container, anvilCost(container)); // GuiRepair glyph field, cost line, cross
  if (view.kind === "beacon") refreshBeacon(view);
  if (view.kind === "merchant") renderMerchantView(view);
  if (view.kind === "enchanting") {
    const levels = container.levels, shelves = `Bookshelves: ${container.bookshelves}`;
    refreshEnchantOptions($("#modal"), levels, { xpLevel: container.experienceLevel(), creative: container.creative(), mouseX: view.gx, mouseY: view.gy });
    if ($("#enchant-shelves").textContent !== shelves) $("#enchant-shelves").textContent = shelves;
    enchantExtras?.names(container);
  }
  let contentChanged = false;
  container.slots.forEach((slot, i) => {
    const b = document.querySelector(`[data-container-slot="${i}"]`), d = document.querySelector(`[data-draw-slot="${i}"]`);
    if (!b || !d) return;
    const ops = slotDrawOps(slot, { gui, preview, hovered: view.hovered }),
      part = (o) => o.kind === "stack" ? `s${o.stack.id},${o.stack.count},${o.stack.damage},${o.stack.color},${o.capped},${stackHasEffect(o.stack, ITEMS[o.stack.id])}` : o.kind === "icon" ? "i" + o.name : "r" + o.z,
      key = ops.map(part).join("|"), content = ops.filter((o) => o.kind === "stack").map(part).join("");
    const label = stackLabel(slot.stack);
    if (b.getAttribute("aria-label") !== label) b.setAttribute("aria-label", label);
    if (view.shown[i] === key) return;
    view.shown[i] = key;
    if ((view.contents ??= [])[i] !== content) { view.contents[i] = content; contentChanged = true; } // a quad alone is not a content change
    d.innerHTML = slotDrawHtml(ops, (stack, capped) => stackHtml(stack));
    for (const c of d.querySelectorAll(".item-count")) c.classList.toggle("full", ops.some((o) => o.kind === "stack" && o.capped));
  });
  // World.func_147453_f: an open chest, furnace, dispenser or hopper screen reports content changes to comparators live.
  if (contentChanged && redstoneRuntime) {
    if (view.kind === "chest" && container.keys) redstoneRuntime.containerClosed(container.keys);
    else if (view.key && ["furnace", "dispenser", "hopper", "brewing"].includes(view.kind)) redstoneRuntime.containerClosed([view.key]);
  }
  const bar = JSON.stringify(survival.inventory.main.slice(0, 9));
  if (view.hotbar !== bar) {
    view.hotbar = bar;
    renderHotbar();
  }
  const cursor = $("#cursor-stack"),
    held = preview.cursor;
  cursor.innerHTML = stackHtml(held);
  cursor.style.left = view.x + "px";
  cursor.style.top = view.y + "px";
  throwStacks(container.drops.splice(0));
  const tip = $("#slot-tooltip"),
    hovered = view.hovered?.stack;
  let lines = !container.inv.cursor && hovered ? tooltipLines(ITEMS[hovered.id], hovered, options.advancedTooltips) : [];
  if (view.kind === "merchant" && !container.inv.cursor && !hovered) {
    // GuiMerchant.drawScreen: the three offer items show their own tooltips.
    const offered = offerItemAt(container.view(), view.gx, view.gy)?.live;
    if (offered) lines = tooltipLines(ITEMS[offered.id], offered, options.advancedTooltips);
  }
  if (view.kind === "beacon" && !lines.length) { const text = beaconTooltip(view.gx, view.gy, { levels: container.tile.levels, primary: view.pick?.primary }); if (text) lines = [{ text }]; }
  if (view.kind === "creative") {
    // renderToolTip: the search tab names each item's own tab in bold blue.
    const own = hovered && gui.tab === SEARCH && itemTab(hovered.id);
    if (lines.length && own) lines.splice(1, 0, { text: own.name, color: "blue bold" });
    const label = gui.tabLabelAt(view.gx, view.gy);
    if (label) lines = [{ text: label.name }];
    else if (gui.overBin(view.gx, view.gy)) lines = [{ text: "Destroy Item" }];
    const scroll = $("#creative-scroll"), search = $("#creative-search");
    if (scroll) {
      scroll.style.top = `calc(${gui.scrollbarY()}*var(--u))`;
      scroll.classList.toggle("disabled", !gui.needsScroll());
    }
    const f = gui.field, typed = f.text + "\n" + f.cursor;
    if (search && search.dataset.typed !== typed) {
      const at = f.cursor === f.text.length;
      search.dataset.typed = typed;
      search.innerHTML = esc(f.text.slice(0, f.cursor)) + (at ? '<b class="caret end">_</b>' : '<b class="caret"></b>') + esc(f.text.slice(f.cursor));
      search.setAttribute("aria-label", "Search items: " + f.text);
    }
  }
  tip.classList.toggle("hidden", !lines.length);
  if (lines.length) {
    // The title keeps its rarity colour (an enchanted book's yellow name); later lines default to gray.
    const tipped = tooltipHtml(lines); // 1.7.10 FontRenderer glyphs (bitmap-text.js), box width = widest getStringWidth
    if (tip.dataset.html !== tipped.html) { tip.dataset.html = tipped.html; tip.innerHTML = tipped.html; }
    tip.style.setProperty("--tw", tipped.width);
    tip.style.left = view.x + "px";
    tip.style.top = view.y + "px";
  }
  if (view.kind === "inventory") {
    // GuiInventory.func_146102_a: the active potion effects, listed left of the screen (icon, name with level, remaining time).
    const list = $("#effect-list"), active = survival.effects.ordered(); // HashMap order, not id order (status-effects.js, b60)
    if (list) {
      const html = active.map((e) => {
        const t = POTION_TYPES[e.id], roman = ["", " II", " III", " IV", " V"][e.amplifier] ?? ` ${e.amplifier + 1}`;
        return `<div class="effect-row"><i class="effect-icon" style="--ix:${(t.icon % 8) * 18};--iy:${198 + Math.floor(t.icon / 8) * 18}"></i><span class="effect-name">${esc(t.name + roman)}</span><span class="effect-time">${durationString(e.duration)}</span></div>`;
      }).join("");
      if (view.effectHtml !== html) { view.effectHtml = html; list.innerHTML = html; list.style.setProperty("--rows", active.length); }
    }
  }
  if (view.kind === "brewing") {
    // GuiBrewingStand.drawGuiContainerBackgroundLayer: the arrow grows over the brew, the bubbles follow the 7-step table.
    const stand = view.container.stand;
    $("#brewing-arrow").style.setProperty("--arrow", stand.progress());
    $("#brewing-bubbles").style.setProperty("--bubble", bubbleHeight(stand.brewTime));
  }
  if (view.kind === "furnace") {
    const f = survival.furnace(view.key),
      flame = f.burn > 0 ? Math.floor((f.burn * 13) / (f.burnTotal || 200)) : -1;
    $("#furnace-flame").style.setProperty("--flame", flame);
    $("#furnace-flame").hidden = flame < 0;
    $("#furnace-arrow").style.setProperty("--arrow", Math.floor((f.cook * 24) / 200) + 1);
  }
}
function renderVitals() {
  const mpMount = multiplayer && mpRiding ? mountedHorse(remoteMobs, mpRiding) : null, jump = mpMount ? (mpHorse?.bar() ?? { visible: false, width: 0 }) : jumpBar(rider); // b77: a server horse's bar$('#jump-hud').classList.toggle('hidden',!jump.visible);$('#jump-fill').style.width=jump.width/182*100+'%';
  $('#experience-hud').classList.toggle('hidden',survival.creative||jump.visible);{const lv=$('#experience-level'),k=String(experience.level||'');if(lv.dataset.lv!==k+font.version){lv.dataset.lv=k+font.version;lv.innerHTML=xpLevelHtml(experience.level);}}$('#experience-hud .experience-track').style.visibility=xpBarCap(experience.level)>0?'':'hidden';$('#experience-fill').style.width=`calc(${xpBarFill(experience.progress,experience.level)}*var(--u))`;$('#experience-hud').setAttribute('aria-label',`Experience level ${experience.level}, ${experience.points} of ${xpBarCap(experience.level)} points`);
  $("#survival-hud").classList.toggle("hidden", survival.creative);
  if (survival.creative) return;
  // GuiIngame.renderPlayerStats (damage-hud.js): the hurt blink, low-health jiggle, regeneration wave, Absorption and hunger shake.
  const vitals = vitalsLayout({ health: survival.health, maxHealth: survival.maxHealth, absorption: survival.absorption || 0, hurtResistantTime: survival.clientResist, updateCounter: survival.ticks, poison: survival.effects.has(POISON), wither: survival.effects.has(WITHER_EFFECT), regeneration: survival.effects.has(REGENERATION), food: survival.food, saturation: survival.saturation, hunger: survival.effects.has(HUNGER), hardcore: active?.hardcore === true }),
    hearts = heartsHtml(vitals.hearts),
    food = foodHtml(vitals.food),
    // GuiIngame: armor points above the hearts; air bubbles above hunger, with one popping.
    armor = survival.armorValue,
    armorRow = armor > 0 ? `<div class="armor-row" style="--lift:${vitals.lift}" aria-label="Armor ${armor} of 20">${Array.from({ length: 10 }, (_, i) => `<span class="${i * 2 + 1 < armor ? "full" : i * 2 + 1 === armor ? "half" : "empty"}"></span>`).join("")}</div>` : "",
    bubbles = Math.max(0, Math.ceil(((survival.air - 2) * 10) / 300)),
    popping = Math.max(0, Math.ceil((survival.air * 10) / 300) - bubbles),
    air = survival.air < 300 ? `<div class="air" style="--lift:${vitals.lift}" aria-label="Air ${Math.max(0, survival.air)} of 300">${"<span></span>".repeat(bubbles)}${'<span class="pop"></span>'.repeat(popping)}</div>` : "";
  // GuiIngame: the food row is drawn only on foot; a living mount (pig, horse) shows its own hearts there, a cart or boat nothing.
  const mount = rider.vehicle ? rider.vehicle.entity ?? null : mpMount ?? undefined,
    mountMax = mount ? (ENTITY_TYPES[mount.type] ? maxHealthOf(mount, mount.horse?.maxHealth ?? ENTITY_TYPES[mount.type].health) : null) ?? 20 : 0,
    foodRow = mount === undefined
      ? `<div class="hunger${survival.effects.has(HUNGER) ? ' afflicted' : ''}" aria-label="Hunger ${survival.food} of 20${survival.effects.has(HUNGER) ? ', Hunger effect' : ''}">${food}</div>`
      : mount ? `<div class="mount-hearts" aria-label="Mount health ${Math.ceil(mount.health)} of ${mountMax}">${mountHeartsHtml(mountHeartLayout({ health: mount.health, maxHealth: mountMax }))}</div>` : '<div class="mount-hearts"></div>';
  $("#survival-hud").innerHTML =
    `<div class="vital-row"><div class="hearts${survival.effects.has(POISON) ? ' poisoned' : ''}" aria-label="Health ${Math.ceil(survival.health)} of 20${survival.effects.has(POISON) ? ', Poison' : ''}">${hearts}</div>${foodRow}</div>${armorRow}${air}`;
}
// EntityPlayer.dropOneItem / closing a screen with held items: thrown along
// the view with a 40-tick pickup delay.
function throwStacks(stacks, thrower) {
  if (!world) return;
  for (const s of stacks) if (s?.count) { const e = items.dropPlayer(copyStack(s), position, yaw, pitch); if (e && thrower) e.thrower = thrower; } // func_146097_a refuses only an exact size 0
  saved = false;
}
function useFurnace(key) {
  openContainer(survival.openFurnace(key, smelted), "furnace", key);
}
// EntityVillager.interact -> EntityPlayerMP.displayGUIMerchant: the villager takes the player as its customer
// and the offers are generated on first access. Closing the screen releases the customer (MerchantContainer.close).
function useMerchant(entity) {
  const holdingEgg = false; // spawn eggs are not usable on mobs in this build
  const brain = mobs?.ai?.brain(entity);
  if (!brain || !villagerInteract(brain, holdingEgg, "Player")) return false;
  const merchant = { offers: () => villagerOffers(brain), useRecipe: (r) => { villagerUseRecipe(brain, r); saved = false; handleEntityEvents(); }, hover: (has) => villagerHover(brain, has), close: () => villagerClearCustomer(entity) };
  const container = new MerchantContainer(survival.inventory, merchant);
  container.slots[2].onCraft = (stack, n) => statsLive.crafted(stack, n); // b66 mptrade: SlotMerchantResult.onCrafting adds the item's craft statistic
  openContainer(container, "merchant");
  villagerOffers(brain);
  refreshContainer();
  return true;
}
// GuiMerchant: the selected offer's three items, the spent-offer crosses and the two arrow buttons.
function renderMerchantView(view) {
  const info = view.container.view(), recipe = info.recipe;
  for (const key of ["buy", "buyB", "sell"]) {
    const el = document.querySelector(`[data-merchant-offer="${key}"]`), item = recipe?.[key];
    if (!el) continue;
    const shown = item ? (item.live ?? null) : null, html = item ? (shown ? stackHtml(shown, item.count) : '<span class="unknown-item" title="Not available in this build">?</span>') : "";
    if (el.dataset.shown !== html) { el.dataset.shown = html; el.innerHTML = html; }
  }
  for (const cross of document.querySelectorAll("[data-merchant-cross]")) cross.hidden = !recipe?.disabled;
  for (const step of document.querySelectorAll("[data-merchant-step]")) {
    // GuiMerchant.MerchantButton.drawButton: the sprite column follows enabled + the Gui hit test on the pointer (view.gx / gy), not :hover.
    const next = +step.dataset.merchantStep > 0, enabled = next ? info.next : info.previous, d = merchantArrowDraw(next ? "next" : "previous", { enabled, mouseX: view.gx, mouseY: view.gy });
    step.disabled = !enabled;
    step.dataset.hover = String(d.hover);
    step.style.setProperty("background-position", `calc(${-d.u}*var(--u)) calc(${-d.v}*var(--u))`, "important");
  }
  handleEntityEvents();
}
function useAnvil(key){
  const [x,y,z]=key.split(',').map(Number);
  const itemName=native=>{const stack=nativeStackToLive(native);return stack?stackName(stack,ITEMS):'';};
  let container;
  container=new AnvilContainer({inventory:survival.inventory,creative:capabilityCreative(()=>survival.creative),
    experienceLevel:()=>experience.level,
    payExperienceLevels:cost=>{experience.addLevels(-cost);renderVitals();saved=false;},
    itemName,
    onInputChanged:({current,currentNative})=>{
      const name=current?anvilName(current.displayName??itemName(currentNative)):'';
      const field=$('#anvil-name');if(field)field.value=name;
      container.setName(current&&typeof current.displayName==='string'?name:'');
    },
    onUse:({creative})=>{
      let broken=false;
      if(!creative&&world.get(x,y,z)===ANVIL&&survival.inventory.random.nextFloat()<ANVIL_DAMAGE_CHANCE){
        const meta=damagedAnvilMetadata(world.getMeta(x,y,z));broken=meta<0;
        world.set(x,y,z,broken?0:ANVIL,true,broken?0:meta);scene.updateBlock(x,z,y);
      }
      sounds.play(broken?'random.anvil_break':'random.anvil_use',{volume:1,pitch:1,position:{x:x+.5,y:y+.5,z:z+.5}});
      saved=false;
    },
  });
  openContainer(container,'anvil',key);
  const field=$('#anvil-name');
  field.oninput=()=>{field.value=anvilName(field.value);container.setName(field.value);refreshContainer();};
}
// BlockBeacon.onBlockActivated: ContainerBeacon over the tile; picks are local until Confirm (MC|Beacon, pyramid-gui.js).
function useBeacon(key) {
  const [x, y, z] = key.split(",").map(Number), tile = beacons.ensure(x, y, z);
  openContainer(new BeaconContainer({ inventory: survival.inventory, tile, onConfirm: () => { saved = false; } }), "beacon", key);
  containerView.pick = { primary: tile.primary, secondary: tile.secondary };
  refreshBeacon(containerView);
}
function refreshBeacon(view) {
  const tile = view.container.tile, pick = view.pick ??= { primary: tile.primary, secondary: tile.secondary }, payment = !!view.container.payment;
  const remote = view.remote, pay = view.container.payment?.id ?? null;
  if (remote && remote.sent !== pay) { remote.sent = pay; remote.client.setBeaconPayment(view.container.payment); } // a click on the window's slot 0
  const html = beaconUiHtml({ levels: tile.levels, ...pick, payment, icon: (id) => stackHtml({ id, count: 1, damage: 0 }), mouseX: view.gx, mouseY: view.gy }) /* renderItemAndEffectIntoGUI only: no count */, ui = $("#beacon-ui");
  if (ui && ui.dataset.shown !== html) { ui.dataset.shown = html; ui.innerHTML = html; }
}
function beaconClick(button) {
  const view = containerView, tile = view.container.tile, pick = view.pick, kind = button.dataset.beacon;
  if (kind === "cancel") return resume();
  if (button.getAttribute("aria-disabled") === "true") return;
  if (kind === "confirm") {
    if (view.remote && view.container.payment && pick.primary > 0) { view.remote.client.chooseBeacon(view.remote.x, view.remote.y, view.remote.z, pick.primary, pick.secondary); view.container.pay.stacks[0] = null; tile.payment = null; view.remote.sent = null; sounds?.play("gui.button.press", { volume: 0.25, pitch: 1 }); resume(); return; } // MC|Beacon: the server validates and applies; its S35 follows
    if (view.remote) return;
    if (view.container.payment && pick.primary > 0 && view.container.confirm(pick.primary, pick.secondary)) { sounds?.play("gui.button.press", { volume: 0.25, pitch: 1 }); resume(); } return; }
  const id = +button.dataset.id;
  if (+button.dataset.tier < 3) pick.primary = validPrimary(tile.levels, id) || pick.primary; else pick.secondary = validSecondary(tile.levels, id) || pick.secondary;
  refreshBeacon(view);
}
// BlockEnchantmentTable.onBlockActivated: ContainerEnchantment with the saved player Random as its rand.
function useEnchantingTable(key) {
  const [x, y, z] = key.split(",").map(Number);
  openContainer(
    Object.assign(new EnchantingContainer({
      inventory: survival.inventory, world, x, y, z, creative: capabilityCreative(() => survival.creative),
      experienceLevel: () => experience.level,
      payExperienceLevels: (cost) => { experience.addLevels(-cost); renderVitals(); saved = false; },
      onUse: () => { saved = false; },
    }), namedTitle(survival.tableNames?.[key])),
    "enchanting",
    key,
  );
}
// SlotFurnace.onCrafting: fractional experience rounds up by chance.
function smelted(stack, amount) {
  const smeltedId = smeltedAchievement(stack?.id);
  if (smeltedId) achievements.trigger(smeltedId);
  statsLive.crafted(stack, amount); // SlotFurnace.onCrafting
  if (survival.creative) return;
  const f = smeltExperience(stack);
  let n = amount;
  if (f === 0) n = 0;
  else if (f < 1) {
    const raw = Math.fround(amount * f);
    n = Math.floor(raw);
    if (n < Math.ceil(raw) && Math.random() < raw - n) n++;
  }
  // SlotFurnace.onCrafting: at (posX, posY + 0.5, posZ + 0.5) of the player.
  xpOrbs.spawn(n, { x: position.x, y: position.y + 0.5, z: position.z + 0.5 });
}
// TileEntityChest.updateEntity for every chest with a moving or open lid.
function tickChests() {
  for (const [key, chest] of Object.entries(survival.chests)) {
    const [x, y, z] = key.split(",").map(Number);
    if (world.streaming && !world.isLoaded(x,z)) continue;
    if (!isChestBlock(world.get(x, y, z))) {
      delete survival.chests[key];
      continue;
    }
    if (!chest.users && !chest.lid && !chest.prevLid) continue;
    const pair = chestPair(world, x, y, z),
      sound = tickLid(chest, pair.primary);
    if (sound) sounds.play(sound, { volume: 0.5, pitch: Math.random() * 0.1 + 0.9, position: { x: x + (pair.east ? 1 : 0.5), y: y + 0.5, z: z + (pair.south ? 1 : 0.5) } });
  }
  // TileEntityEnderChest.updateEntity: the same lid step, the sound at the block centre.
  for (const [key, tile] of Object.entries(survival.enderTiles)) {
    const [x, y, z] = key.split(",").map(Number);
    if (world.streaming && !world.isLoaded(x, z)) continue;
    if (world.get(x, y, z) !== ENDER_CHEST) { delete survival.enderTiles[key]; continue; }
    if (!tile.users && !tile.lid && !tile.prevLid) continue;
    const sound = tickLid(tile, true);
    if (sound) sounds.play(sound, { volume: 0.5, pitch: Math.random() * 0.1 + 0.9, position: { x: x + 0.5, y: y + 0.5, z: z + 0.5 } });
  }
  pruneTableNames(survival, (x, y, z) => (world.streaming && !world.isLoaded(x, z) ? null : world.get(x, y, z))); // b75: a table's CustomName goes with the block on any removal path (/setblock, fill, ...)
  chestRenderer.sync(world, survival.chests, undefined, survival.enderTiles);
  // Container.canInteractWith: the screen closes once its chest is gone.
  if (containerView?.kind === "hopper" && containerView.key && world.get(...containerView.key.split(",").map(Number)) !== HOPPER) resume();
  if (containerView?.kind === "brewing" && world.get(...containerView.key.split(",").map(Number)) !== BREWING_STAND) resume();
  if (containerView?.kind === "horse") { const m = containerView.horseMob; if (!m && containerView.remote?.window) { /* b76 mphorse76: the server window checks its own reach */ } else if (!m || !horseReach(m.health > 0 && mobs.entities.includes(m), Math.hypot(m.x - position.x, m.y - position.y, m.z - position.z))) resume(); }
  if (containerView?.kind === "dispenser" && ![DISPENSER, DROPPER].includes(world.get(...containerView.key.split(",").map(Number)))) resume();
  if (containerView?.kind === "chest" && containerView.container.keys?.some((k) => { const b = world.get(...k.split(",").map(Number)); return !isChestBlock(b) && b !== ENDER_CHEST; })) resume();
  if (containerView?.tiles && tilesReplaced(survival, containerView.tiles)) resume(); // b88 tiles88: getTileEntity != this (a /setblock over the chest, furnace, dispenser, hopper or stand made a new tile)
  if (containerView?.kind === "enchanting") {
    // ContainerEnchantment.canInteractWith: the table must still exist and be within 8 blocks.
    const [x, y, z] = containerView.key.split(",").map(Number);
    if (world.get(x, y, z) !== ENCHANTING_TABLE || !withinEnchantReach(position, x, y, z)) resume();
  }
  if (containerView?.kind === "beacon") { // ContainerBeacon.canInteractWith: the block must remain within 8 blocks
    const [x, y, z] = containerView.key.split(",").map(Number);
    if (world.get(x, y, z) !== BEACON || (position.x - x - .5) ** 2 + (position.y - y - .5) ** 2 + (position.z - z - .5) ** 2 > 64) resume();
  }
  if(containerView?.kind==='anvil'){
    const [x,y,z]=containerView.key.split(',').map(Number);
    if(world.get(x,y,z)!==ANVIL||(position.x-x-.5)**2+(position.y-y-.5)**2+(position.z-z-.5)**2>64)resume();
  }
}
// TileEntityBrewingStand.updateEntity for every loaded stand: the 400-tick brew, bottle bits as metadata (flag 2), comparator updates.
function tickBrewingStands() {
  for (const [key, data] of Object.entries(survival.brewing ?? {})) {
    const [x, y, z] = key.split(",").map(Number);
    if (world.get(x, y, z) !== BREWING_STAND) { if (!world.streaming || world.isTicking(x, z)) delete survival.brewing[key]; continue; }
    if (world.streaming && !world.isTicking(x, z)) continue;
    const view = brewingView(data), before = data.brewTime | 0, bits = view.tick();
    if (bits !== null || world.getMeta(x, y, z) !== view.bottleBits()) {
      world.set(x, y, z, BREWING_STAND, true, view.bottleBits());
      scene.updateBlock(x, z, y);
    }
    if (bits !== null || (before > 0 && !(data.brewTime | 0))) { saved = false; redstoneRuntime?.containerClosed([key]); }
    else if (!before && (data.brewTime | 0)) saved = false;
  }
}
function updateFurnace() {
  if (containerView) refreshContainer();
}
// The client's hurt (status 2, fresh hits only) and death (status 3) sounds:
// EntityLivingBase.handleHealthUpdate, volume getSoundVolume() 1, pitch (r - r) * 0.2 + 1.
function playHurtSounds() {
  for (const name of survival.hurtSounds.splice(0))
    sounds.play(name, { volume: 1, pitch: (Math.random() - Math.random()) * 0.2 + 1 });
}
// b60 S19 hurt / death and S1D / S1E effects from the dedicated server (multiplayer/client-health.js): sounds now, the hurt counters drive the camera tilt and heart blink.
function applyHealthFx(m) {
  if (m.type === 'healthHurt') { survival.hurtSounds.push(...applyHurtMessage(survival, experience, m)); playHurtSounds(); renderHotbar(); }
  else if (m.type === 'healthEffect') applyEffectMessage(survival, m);
  else applyEffectEnd(survival, m);
  renderVitals();
}
hitPoseSource.get = () => (multiplayer ? null : { x: position.x, z: position.z, yawDeg: 180 - (yaw * 180) / Math.PI }); // b75: attackedAtYaw is taken at each hit (death-throw.js)
function die() {
  if (screen === "dead") return;
  if (bedSleep.sleeping) bedWake(true, false, false);
  startDeathRide(vehicleState()); // b97 horse97 (Executed: Kill96Probe, Kill97Probe): onDeath does no dismount; the seat is let go the tick after deathTime 20 (tickDeathRide) or at the respawn
  playHurtSounds();
  statsLive.death(multiplayer ? undefined : survival.combat.fighter()); // b108 credit108: the killed-by stat is aX() (code-read, main.js is not importable)
  // EntityPlayerMP.onDeath broadcasts the death message to chat at the moment of death.
  const message = survival.died && !serverDeathShown && deathComponent(survival.combat, scoreboard.formatName(PLAYER_NAME), { selfItem: survival.held?.displayName, selfStack: survival.held }); // CombatTracker.func_151521_b; EntityPlayer.func_145748_c_: the team-formatted name, one component per argument (team-names.js)
  survival.died = false; serverDeathShown = false;
  if (message) showChatLine(document, message);
  closeContainer();
  const reason = survival.lastDamage || "an accident";
  screen = "dead";
  deathTime = 0;
  keys.clear();
  mining = null;
  eating = null; // b101: the world ticks on under the death screen; a dead player finishes no meal
  mineHeld = false;
  // gamerule keepInventory: the inventory is not dropped and the experience is kept (EntityPlayerMP.clonePlayer copies both).
  const keep = !ruleOn(active, "keepInventory");
  const stacks = keep && !multiplayer ? survival.inventory.takeAll() : []; // over a connection the server drops the items and the client's copy is emptied by healthHurt (client-health.js)
  // EntityPlayer.onDeath -> InventoryPlayer.dropAllItems scatters every stack.
  for (const s of stacks) items.dropPlayer(s, position, yaw, pitch, true, true);
  if (!multiplayer) { survival.knockQueue = []; const t = deathThrow(survival.attackedAt, position, 180 - (yaw * 180) / Math.PI); velocity.set(t.x, t.y, t.z); } // b74: EntityPlayer.onDeath's motion reaches the client by S12 (death-throw.js); the dead loop moves the body
  // EntityLivingBase.onDeathUpdate (not overridden by EntityPlayer) leaves the orbs only while gamerule doMobLoot is true.
  const deathScore=experience.score;if(keep&&!multiplayer){const dropped=experience.death();if(gameRule("doMobLoot"))xpOrbs.spawn(dropped,position);}
  renderHotbar();renderVitals();$("#block-label").classList.remove("visible");
  save();
  gameOverScore = deathScore;
  showGameOver();
}
// GuiGameOver (modal-dialogs.js): the death screen and its GuiYesNo quit question are Gui screens, not DOM dialogs.
let gameOverScore = 0;
function showGameOver() {
  keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  const hardcore = active?.hardcore === true;
  gui.show(gameOverScreen({
    hardcore, remote: !!multiplayer, score: gameOverScore, show: (s) => gui.show(s), again: showGameOver, isDead: () => screen === "dead",
    respawn: respawnPlayer,
    leave: () => leaveToTitle(true),
    // GuiGameOver.confirmClicked(false): Respawn. In a hardcore world the server kicks the player and deletes the world
    // (NetHandlerPlayServer.processClientStatus).
    confirmNo: hardcore && !multiplayer ? async () => { const record = active; leaveToTitle(false); await deleteWorld(record); toast(HARDCORE_KICK); } : respawnPlayer,
  }));
}
// b93 credit93 (bytecode-read oi.a(mw, int, boolean), zk.j, zc.c): every snowball, egg, pearl, potion, bottle and arrow the dead player had in flight keeps the old EntityPlayerMP, which stays
// where it was removed (the Nether and End death position too). The body is built where the player died, before leaveByDeath moves him, and given to the lists of the dimension he is in
// when the respawn finishes (the Overworld's) and, for a Nether/End death, to the live lists he leaves behind.
let pendingDeathBody = null;
function deathBodyHere() { return { corpseOf: "player", dead: true, position: { x: position.x, y: position.y, z: position.z }, survival: { creative: !!survival.creative, held: survival.held ? { ...survival.held } : null, health: 0, inventory: { armor: (survival.inventory?.armor ?? []).map((a) => (a ? { ...a } : a)) } } }; } // b94 credit94: armour left after the death drop (keepInventory keeps it) for Bane on the body's arrows
function giveDeathBody(body) { for (const b of projectiles.balls) if (!b.dead && !b.dispensed) b.ownerBody ??= body; for (const b of mobs?.potions?.projectiles?.balls ?? []) if (!b.dead && b.owner === "player") b.ownerBody ??= body; for (const a of arrows.list) if (!a.dead && a.shooter === "player") a.ownerBody ??= body; for (const e of primed) if (e.placer === "player") e.placerBody ??= body; giveStashDeathBody(active, body); } // b106 spcopy106: the other dimensions' stashed TNT too
async function respawnPlayer() {
    if (dimensionOf(active)) { // died in the Nether/End: back to the Overworld, then the usual respawn below
      if (!multiplayer) { pendingDeathBody = deathBodyHere(); giveDeathBody(pendingDeathBody); }
      if (await dims.leaveByDeath()) await respawnPlayer(); else pendingDeathBody = null;
      return;
    }
    try {
    let spawn=await spawnPosition();
    // EntityPlayer.verifyRespawnCoordinates: a bed spawn point must still be a bed with a free cell beside it.
    if (bedSleep.spawn) {
      const [bx, by, bz] = bedSleep.spawn;
      if (world.streaming && !world.isLoaded(bx, bz) && streamStorage) { await streamStorage.ensure(streamStorage.columns(bx, bz)); const change = world.streamAround(bx, bz); if (change) { scene.syncChunks(change); materializeFresh(); } }
      const cell = verifyRespawn(world, bedSleep.spawn, false);
      if (cell) spawn = bedRespawnPosition(cell);
      else { bedSleep.spawn = null; showChatLine(document, BED_TEXT.notValid); }
    } else if (active.playerSpawn) spawn = { x: active.playerSpawn[0] + 0.5, y: active.playerSpawn[1], z: active.playerSpawn[2] + 0.5 }; // /spawnpoint
    // b92 credit92 (bytecode-read zk.j, oi.a(mw, int, boolean)): a snowball, egg or pearl in flight keeps the EntityPlayerMP that threw it; respawnPlayer removes that entity where it died.
    if (!multiplayer) { giveDeathBody(pendingDeathBody ?? deathBodyHere()); pendingDeathBody = null; }
    const time = survival.time;
    { const v = vehicleState(); if (releaseDeathRide(v)) applyVehicleState(v); } // b97 horse97: the respawn's removal unlinks a rider still seated
    multiplayer?.respawn(); // C16 perform respawn; the server answers with the new health
    const kept = (ruleOn(active, "keepInventory") || multiplayer) && { slots: survival.inventory.serialize(), armor: survival.inventory.serializeArmor() };
    scoreboardLive.respawn(); // the new EntityPlayerMP re-sends its health criteria
    mobs?.playerJoined?.(true); // the new EntityPlayerMP takes a new entity id and joins the end of loadedEntityList (tracker-joint2-b53.test.js)
    const xpLost = survival.xpLostAtDeath === true; // b106 console106: a multiplayer death without keepInventory empties the experience at the respawn, not at the death message (client-health.js)
    survival = new Survival({ time, slots: [], ...kept, furnaces: survival.furnaces, chests: survival.chests, dispensers: survival.dispensers, hoppers: survival.hoppers, brewing: survival.brewing }, survival.mode);
    statsLive.bind(survival);
    portalTimer.reset();
    dims.restorePlayer({});
    survival.protection = 60;
    survival.furnaceActive = key => !world.streaming || world.isTicking(...[key.split(",")[0],key.split(",")[2]].map(Number));
    survival.furnaceChanged = key => redstoneRuntime?.containerClosed([key]);
    updateDifficulty();
    if (!kept || xpLost) experience=new Experience();
    position.copy(new THREE.Vector3(...Object.values(spawn)));
    previous.copy(position);
    playerBody.reset(position, yaw, pitch);
    velocity.set(0, 0, 0);
    fallDistance = 0;
    flying = false; // b106 abilities106: the respawned EntityPlayer is a new PlayerCapabilities (isFlying false)
    motion.inWeb = false;
    renderHotbar();
    renderVitals();
    resume();
    save();
    } catch(e) {toast('Could not load the respawn area. Reopen the world to retry: '+e.message);}
}
// One weather tick: timers, lightning (flash, damage, sound) and the client's rain
// splashes and rain sound (see weather.js).
const sceneLight = { skyAt: (x, y, z) => (world.ringSink?.outside(x, z) ? world.ringSink.light.skyAt(x, y, z) : scene.light?.skyAt(x, y, z) ?? 15), blockAt: (x, y, z) => (world.ringSink?.outside(x, z) ? world.ringSink.light.blockAt(x, y, z) : scene.light?.blockAt(x, y, z) ?? 0) }; // ring cells read RingLight (the mood roll of a ring chunk draws but cannot be heard)
function tickWeather() {
  if (weather.mood) weather.mood.light ??= moodLight(world, sceneLight);
  if (world.dimension) {
    // The Nether and the End have no weather (World.updateWeatherBody skips provider.hasNoSky), but WorldServer's chunk loop runs there
    // unchanged: mood sound, the lightning/ice rolls and the random block ticks (natural-spawning.md "Round 9").
    if (!weather.mood) return;
    weather.tickDimension(world, position);
    for (const e of weather.drain()) sounds.play(e.sound, { volume: e.volume, pitch: e.pitch, position: { x: e.x, y: e.y, z: e.z } });
    return;
  }
  tickWeatherSimulation({ world, weather, mobs, survival, things: () => ({ items, orbs: xpOrbs, minecarts, boats, hanging, arrows, cartHost }) }, position, PHYSICS.width, PHYSICS.height);
  finishNight();
  weather.rainParticles(world, { x: position.x, y: position.y + PHYSICS.eye, z: position.z }, (kind, x, y, z) => scene.fx.addDirect(kind, x, y, z));
  for (const e of weather.drain()) {
    // Thunder is volume 10000 in vanilla: gain 1, and a LINEAR distance of 160000 blocks (SoundManager.playSound), so the
    // falloff is nil in range but it still pans. The rain loop and the explosion are placed where they happen.
    sounds.play(e.sound, { volume: e.volume, pitch: e.pitch, position: { x: e.x, y: e.y, z: e.z } });
  }
}
// EntityPlayerSP.timeInPortal: Nausea longer than 60 ticks winds the screen warp up (potion-fx.js).
const portalTimer = new PortalTimer();
// b90 entnbt90 (dimension-live.js deliver): a copy whose travelToDimension destination is the dimension the player is in is spawned in it at once (sa.b(I) calls
// dst.spawnEntityInWorld for every destination). `record` is the saved record deliver built; returns true when the live lists took it.
function arriveLive(kind, record) {
  if (!world) return false;
  if (kind === "write") { const [x, y, z, id, meta] = record; world.set(x, y, z, id, true, meta); return true; }
  if (kind === "mob") { const m = mobs?.restore(record); if (!m) return false; mobs.entities.push(m); mobs.nextId++; return true; }
  if (kind === "item") {
    const keep = items.items;
    items.load([record], (st) => survival.inventory.read(st, true), survival.time); // load() joins the new item and replaces the list; the old ones go back in front
    items.items = [...keep, ...items.items];
    return true;
  }
  if (kind === "orb") { const o = new ExperienceOrbs([record], undefined, entityIds).orbs[0]; if (!o) return false; xpOrbs.orbs.push(o); xpOrbs.joined?.(o); return true; }
  if (kind === "arrow") { const a = arrows.fromRecord(record); if (!a) return false; arrows.list.push(a); arrows.joined?.(a); return true; }
  if (kind === "rocket") { const r = rockets.fromRecord(record); if (!r) return false; rockets.rockets.push(r); rockets.joined?.(r); return true; }
  const owner = kind === "boat" ? boats : minecarts;
  if (!owner) return false;
  const made = (kind === "boat" ? Boats.fromJSON([record], { ids: entityIds }) : minecarts.constructor.fromJSON({ version: 1, carts: [record] }, { ids: entityIds })).carts[0];
  if (!made) return false;
  made.id = owner.nextId++; // a new id in this world's list (the copy's id is not kept)
  owner.carts.push(made); owner.joined?.(made);
  return true;
}
const dims = new DimensionLive({
  arriveLive,
  active: () => active, worlds: () => worlds, save: () => save(), openWorld, dirty: () => { saved = false; }, remote: () => !!multiplayer, // remote: b61 the dedicated server runs the portals
  // Away run (away-world.js): copies of the resident columns, the physics tick counter, and the clock ticks a loading screen skipped.
  ticks: () => tickCounter,
  totalTime: () => mobs?.saveTotalTime(), // WorldInfo.getWorldTotalTime, the Teleporter cache clock (dimension-live.js clock)
  difficulty: () => worldDifficulty(active, options.difficulty),
  // A column outside the streamed window comes from the headless ring (headless-columns.js, 21 x 21 chunks around the player) when it holds it; any other column is not copied.
  chunks: (cols) => cols.flatMap(([x, z]) => { const c = world.chunks?.get(`${x},${z}`); if (c) return [{ x, z, blocks: c.blocks.slice(), meta: c.meta.slice() }]; const r = world.ringSink?.column?.(x, z); return r ? [{ x, z, ...fullColumn(r, world.height) }] : []; }),
  entityIds, // the shared Entity.nextEntityID: finishAway hands the away run its start (plan.idBase)
  advanceTicks: (n) => advanceWorldClock({ mobs, weather, survival, scene }, n), // WorldInfo total time too: the server ticks through loading screens (dimension-live.js clock)
  // Command blocks that ran while away (away-commands.js): /time shifts the clock, /weather the Overworld's timers, rules, and the chat lines they printed.
  // The player as he returns: the away run's shadow player starts from it (the queued commands then advance it in firing order).
  awayPlayer: () => { const sp = JSON.parse(JSON.stringify(survival.serialize())); for (const k of TILE_KEYS) delete sp[k]; return { state: sp, experience: experience.serialize(), mode: survival.mode === "creative" ? 1 : survival.mode === "adventure" ? 2 : 0, level: experience.level }; },
  awayResult: (r, root) => { if (r.difficulty !== undefined) commandHost.setDifficulty(r.difficulty); survival.time += awayTimeShift(r); /* b94 tiles94: applied whatever the live rule at return */ if (r.weather) weather.overworld?.restore(r.weather); if (r.world) Object.assign(active, r.world); for (const l of r.chat ?? []) printChat(l);
    // Batch 34: the commands that act on the player, queued by the run in firing order, through the live command host (/give goes straight into the inventory).
    if (r.playerCommands?.length || r.playerDelta) r.stats.commands.replayed = replayPlayerCommands(r.playerCommands, { host: commandHost, records: root?.commandBlocks, carts: root?.minecarts?.carts, delta: r.inventoryDelta, inventory: survival.inventory, playerDelta: r.playerDelta, xpOps: r.xpOps, survival, death: !!r.playerDeath, giveStack: (s) => { survival.inventory.add(s); if (s.count > 0) items.dropPlayer(s, position, yaw, pitch); renderHotbar(); renderVitals(); saved = false; } });
    // Batch 43 (away-death.js): the shadow died. Its drops went to the dimension he died in (finishAway); here the live player loses the inventory and experience they stood for and dies
    // through the usual path (death screen on the Overworld, message, respawn), so die() drops nothing.
    if (r.deathPlaced) { if (!r.deathPlaced.keepInventory) { survival.inventory.takeAll(); experience.death(); } survival.hurtTicks = 0; survival.protection = 0; if (!survival.damage(survival.health + 1, r.deathPlaced.cause) && survival.health > 0 && !survival.creative) { survival.health = 0; survival.lastDamage = r.deathPlaced.cause; survival.died = true; } r.stats.commands.death = r.deathPlaced; renderHotbar(); renderVitals(); }
    // The return builds the Overworld record from `root`, whose player state is the departure's: carry what the replay changed (the tile maps in root.player are the Overworld's own).
    if (r.stats.commands.replayed?.applied || r.deathPlaced) { const sp = survival.serialize(); root.player = { ...(root.player ?? {}) }; for (const k of Object.keys(sp)) if (!TILE_KEYS.includes(k)) root.player[k] = sp[k]; root.experience = experience.serialize(); root.mode = survival.mode; root.achievements = achievements.save(); root.stats = stats.save(); } },
  arrivalHint: (hint) => { if (mobs?.ai?.player) mobs.ai.player.depart(hint); }, // b95 spcopy95: the Teleporter's result, known before the old world's save point (dimension-live.js announceArrival)
  player: () => ({ x: position.x, y: position.y, z: position.z, yaw, motion: mobs?.ai?.player?.motion }), // b89 spcopy89: the server copy's motion rides the transit
  sound: (n, o) => sounds.play(n, o),
  creditsRuns: () => lan.public, // GuiWinGame pauses the integrated server unless the LAN server is public (screen-pause.js)
  showCredits: async () => {
    screen = "credits";
    keys.clear();
    if (document.pointerLockElement) document.exitPointerLock();
    await showEndCredits();
    screen = "playing";
  },
});
// First entry to the End (dimension-live.js): ChunkProviderEnd's dragon, spawned once the new world's mobs exist (launch).
let pendingDragon = false;
dims.onDragonSpawn = () => { pendingDragon = true; };
// Per-tick achievement observers: the biome set (every 20 ticks), minecart distance and a beacon reaching level 4.
function watchAchievements() {
  if (achievementTicks++ % 20 === 0) achievements.visit(world.biomeAt?.(Math.floor(position.x), Math.floor(position.z))?.name, 0);
  const cart = rider.vehicle;
  if (cart && !cart.boat && !cart.horse) achievements.rideMinecart(position.x, position.y, position.z); else achievements.stopRiding();
  for (const [key, tile] of beacons.tiles) {
    const [bx, by, bz] = key.split(",").map(Number);
    const near = position.x >= bx - 10 && position.x <= bx + 11 && position.y >= by - 5 && position.y <= by + 6 && position.z >= bz - 10 && position.z <= bz + 11;
    achievements.beacon(key, tile.levels | 0, near);
  }
}
// Entity.moveEntity: playSoundAtEntity(random.fizz, 0.7, 1.6 + (r - r) * 0.4) at the player (fire-fx.js entityFizz).
function playerFizz() { const s = entityFizz(Math.random); sounds.play(s.name, { volume: s.volume, pitch: s.pitch, position: { x: position.x, y: position.y, z: position.z } }); }
// The landing hooks of player-environment.js landPlayer (the tick's landing and a piston push's).
function playerLanding() {
  return {
    trample: trampleFarmland,
    fallSound: (s) => sounds?.play(s.name, { volume: s.volume, pitch: s.pitch }),
    landingDust: (x, y, z, count) => scene.particles.landingDust(world, x, y, z, count, [position.x, position.y + PHYSICS.eye, position.z]),
  };
}
// b91 tiles91: WorldServer.tick (mt.b, bytecode-read in b88) calculates skylightSubtracted = calculateSkylightSubtracted(1.0F) from the world time BEFORE it
// adds 1 (and after this tick's weather update), then ticks random blocks, entities and tile entities, so every mob reader sees that value. While the clock moves
// that reads the fraction (T-1+1)/24000 for post-step time T, which is exactly what scene.setTime(T) samples (partial 0), so the scene's `subtracted` was already
// native then. With the clock frozen (doDaylightCycle off) it is (T+1)/24000 natively and the scene's T/24000 was one tick behind. `entitySub` is the native value
// (sensorSky, the daylight sensor's convention), set once per tick right after tickSurvival and cleared when a world opens; null reads the scene's value. Other
// dimensions have a fixed angle (no clock), so the scene's value stands.
let entitySub = null;
const entitySubtracted = () => entitySub ?? scene.subtracted ?? 0;
let spawnSubtracted = 0; // b90 tiles90: skylightSubtracted as the previous tick's WorldServer.tick left it, for SpawnerAnimals
function tickSurvival(inWater, oldPosition, inLavaNow = false) {
  // Game rules the Survival object reads (gamerule naturalRegeneration / doDaylightCycle).
  survival.naturalRegeneration = ruleOn(active, "naturalRegeneration");
  survival.timeFrozen = !ruleOn(active, "doDaylightCycle");
  survival.deferCounters = !multiplayer; // b102 mobrec102: the hurt-window countdown runs at the player's turn in the entity walk (survival.js tick)
  // Nether/End portals (BlockPortal / BlockEndPortal collision, Entity.onEntityUpdate) and the overlay + sounds.
  const inPortalNow = dims.tick(world, oldPosition, position, { creative: survival.creative, riding: !!rider.vehicle, alive: survival.health > 0 });
  portalTimer.tick(survival.effects.get(NAUSEA)?.duration ?? 0, inPortalNow);
  dims.portalFrame(portalTimer, inPortalNow);
  const env95 = tickPlayerEnvironment({ world, weather, position, survival, motion, flying, sleeping: bedSleep.sleeping }, { inWater, inLavaNow }, {
    tickWeather,
    slow: (f) => { velocity.x *= f; velocity.z *= f; }, // BlockSoulSand.onEntityCollidedWithBlock
    afterSurvival: () => {
      // Drowning bubbles and potion particles run before the block-collision tail.
      const posY = position.y + Math.fround(PHYSICS.eye);
      if (survival.drowned) {
        survival.drowned = false;
        drownBubbles(scene.fx, { x: position.x, y: posY, z: position.z, mx: velocity.x, my: velocity.y, mz: velocity.z }, playerRandom);
      }
      potionParticles(scene.fx, { x: position.x, y: posY, z: position.z, yOffset: Math.fround(PHYSICS.eye), width: PHYSICS.width, height: PHYSICS.height }, potionColor(survival.effects.active.values()), playerRandom, { invisible: survival.effects.has(INVISIBILITY) });
    },
    fizz: playerFizz,
  });
  if (env95.underwater && rider.vehicle?.entity && survival.health > 0) mobs?.riderSneakOff?.(rider.vehicle.entity); // b95 horse95 (sv.C 278-310, Executed): eyes in water and riding an EntityLivingBase -> mountEntity(null), the same let-go as the sneak (horse-live.js)
  // Scheduled sand and gravel updates and the falling-block entities (WorldServer.tick).
  if (falling) {
    foreignTicks?.tick(mobs?.saveTotalTime());
    falling.tick({ entities: !isWalked(mobs) }); // walked: the entity updates run in EntityWorld.tickMobs's list walk
    world.redstoneBlocks?.tick();
    scene.setFalling?.(objectViews(objectTracker, falling.entities, "falling"));
  }
  // WorldClient.doVoidFogParticles: Block.randomDisplayTick around the viewer (torch and
  // furnace flames, fire smoke and crackle, water and lava particles, sounds and drips).
  displayTicks(world, Math.floor(position.x), Math.floor(position.y + PHYSICS.eye), Math.floor(position.z), {
    rand: scene.explosionParticles.worldRandom,
    fx: scene.fx,
    voidFog: hasVoidParticles({ worldType: world.worldType, dimension: world.dimension || 0 }),
    canStrike: (x, y, z) => canLightningStrikeAt(weather, world, x, y, z),
    lit: (x, y, z) => scene.litFurnaces.has(`${x},${y},${z}`),
    repeaterLit: (x, y, z) => redstoneRuntime?.redstone?.lit?.has(`${x},${y},${z}`) === true,
    sound: (name, x, y, z, volume, pitch) => sounds.play(name, { volume, pitch, position: { x, y, z } }),
  });
  // MobSpawnerBaseLogic.updateSpawner on the client: smoke and flame, the display mob's spin.
  tickSpawnersClient({ spawners, minecarts, random: scene.explosionParticles.worldRandom, eye: { x: position.x, y: position.y + Math.fround(PHYSICS.eye), z: position.z } },
    { particle: (name, x, y, z) => scene.fx.spawn(name, x, y, z) });
  if (grounded && !survival.serverPlayer?.fallOwner) addFallStat(stats, landedFall, survival.creative); // EntityPlayer.fall (b88 spcopy88: the copy's handleFalling counts it when it ticks)
  const movement = { world, position, survival, motion, grounded, fallDistance, landedFall };
  const moveFlags = { eyeInWater: clientEyeInWater(), onLadder: isOnLadder(world, position.x, position.y, position.z) /* b72: EntityPlayer.k uses isOnLadder (ladder or vine at floor(minY)), no flying test */ };
  finishPlayerMovement(movement, { inWater, inLavaNow, oldPosition, ...moveFlags, riding: !!rider.vehicle }, playerLanding()); // b81 exhaust81: yz.k's exhaustion (none riding)
  ({ fallDistance, landedFall } = movement);
  // b87 tiles87: TileEntityBeacon.updateEntity reads World.getTotalWorldTime (aoq.h -> ahb.I, bytecode-read), not the world time /time and doDaylightCycle move. The mobs' tick later in
  // this step moves worldTicks to this tick's value before WorldServer.tick's increment, so the beacon (World.updateEntities, after it) sees the previous worldTicks + 2.
  tickBeacons(beacons, { world, time: (mobs?.worldTicks ?? -1) + 2, players: dims.busy ? [] : [{ x: position.x, y: position.y, z: position.z, width: PHYSICS.width, height: PHYSICS.height }], apply: (_p, e) => survival.effects.add(e) });
  watchAchievements();
  scoreboardLive.tick(survival.health, survival.absorption || 0); // EntityPlayerMP.onUpdate: health criteria
  statsLive.tick({ oldPosition, position, vehicle: rider.vehicle, inWater, ...moveFlags, grounded });
  fireworkFx.viewer = [position.x, position.y + PHYSICS.eye, position.z];
  for (const e of eyes.eyes) objectTracker.birth(e); // b87 sptrack87: an eye's spawn state, before its first update (the tracker pass comes after)
  eyes.tick({ world, particle: (name, x, y, z, vx, vy, vz) => scene.fx.spawn(name, x, y, z, vx, vy, vz), drop: (stack, x, y, z) => items.spawn(stack, x, y, z) });
  const facing = mcYaw(yaw);
  maps.tick({ survival, position, yaw: facing, world, time: survival.time, frames: hanging.entities });
  if (compassEpoch !== spriteEpoch()) { compassEpoch = spriteEpoch(); Object.assign(compass, createCompass()); } // new sprite after a pack with another strip
  const previousCompassFrame = compass.frame, compassFrames = compassFrameCount();
  setCompassWorld(active.worldSpawn, !world.dimension); // item frames read it (hanging-renderer.js)
  const frame = tickCompass(compass, compassAngle(position, Math.fround(facing), active.worldSpawn, !world.dimension), compassFrames);
  if (frame !== previousCompassFrame || compassFrames !== compassShownFrames) {
    compassShownFrames = compassFrames;
    setCompassTextureFrame(frame);
    document.documentElement.style.setProperty("--compass-frames", String(compassFrames));
    document.documentElement.style.setProperty("--compass-position", `${frame * 100 / Math.max(1, compassFrames - 1)}%`);
  }
  const dropVehicleItem = (d) => { if (d.stack) items.spawn(copyStack(d.stack), d.x, d.posY, d.z, { delay: d.delay, motion: d.motion }); saved = false; };
  const cartHooks = { drop: dropVehicleItem, cartHost };
  const boatHooks = {
    drop: dropVehicleItem,
    particle: ([kind, x, y, z, mx, my, mz]) => scene.fx.spawn(kind, x, y, z, mx, my, mz),
    splash: (b, volume, pitch) => sounds.play("game.neutral.swim.splash", { volume, pitch, position: { x: b.x, y: b.posY, z: b.z } }),
    rain: rainAt, fizz: (b, volume, pitch) => sounds.play("random.fizz", { volume, pitch, position: { x: b.x, y: b.y, z: b.z } }), // b84 rain84: moveEntity's isWet and the wet-and-burning fizz at the feet (boats.js)
    // b87 ride87: xi.h's clears are World.setBlockToAir (snow) and World.func_147480_a(x, y, z, true) (lily pad: 2001, the pad's own drop, then air), with no player:
    // no exhaustion, mine stat or tool wear (breakPlayerBlock charged all three before). boats.js boatClearCell is the server's path too.
    clear: (x, y, z, block) => {
      boatClearCell(world, x, y, z, block, {
        aux: (id, ax, ay, az, data) => multiplayerBreakFx([ax, ay, az], data & 4095, data >> 12), // RenderGlobal 2001: break sound and destroy particles
        drop: (stacks, dx, dy, dz) => items.dropBlock(stacks.map((d) => makeStack(d.id, d.count, d.damage || 0)), dx, dy, dz),
        set: (cx, cy, cz) => { if (world.set(cx, cy, cz, 0)) scene.updateBlock(cx, cz, cy); },
      });
      saved = false;
    },
  };
  entityTick = { state: { world, items, primed, projectiles, arrows, rockets, mobs, xpOrbs, falling, survival, position, sneaking: !!motion.sneaking, onGround: grounded, flying,
    minecarts, boats, hanging, velocity, rider, alive: survival.health > 0, width: PHYSICS.width, height: PHYSICS.height, sleeping: bedSleep.sleeping }, hooks: {
    carts: cartHooks,
    boats: boatHooks,
    // the live rocket's hooks (fireworks-live.js): the 32-block ring, the 64-block tracking range for status 17, sounds and sparks; the client rocket copies draw the trail and the explosion (object-tracker.js)
    rocketHooks: () => ({ ringActive: (r) => ringEntityActive(world, r), tracked: (r) => trackedWithin(ROCKET_TRACKING, r.x, r.z, position), sound: (name, x, y, z, volume, pitch) => sounds.play(name, { volume, pitch, position: { x, y, z } }), spark: (...a) => fireworkFx.spawnSpark(...a), clientCopies: true, rain: rainAt }), // b83 rain83: rain
    hangingActive: (e) => !world.streaming || world.isTicking(e.x, e.z),
    hangingDrop: (d) => { items.spawn(copyStack(d.stack), d.x, d.posY, d.z, { delay: d.delay }); saved = false; },
    mobExplosion: (ev) => explodeEvent(ev, explodeAt),
    maxStack: st => survival.inventory.maxStack(st),
    smoke: (x, y, z) => scene.explosionParticles.spawn("smoke", x, y, z),
    explodeTnt: explodeAt,
    tntRain: rainAt, tntFizz: (sound, x, y, z) => sounds.play(sound.name, { volume: sound.volume, pitch: sound.pitch, position: { x, y, z } }), // b83 rain83: primed TNT in the rain (explosion.js tickTnt)
    itemPicked: ({ item }) => {
      const pickedId = pickedAchievement(item.stack?.id);
      if (pickedId) achievements.trigger(pickedId);
      sounds.play("random.pop", { volume: 0.2, pitch: ((Math.random() - Math.random()) * 0.7 + 1) * 2 });
      scene.drops.pickup(item, position);
    },
    itemsCollected: () => { renderHotbar(); saved = false; },
    // b74 order74: an orb taken in the one pickup pass (pickup-order.js); the same steps as tickLivingSimulation's orb branch
    orbTaken: (amount) => { const oldLevel = experience.level; experience.add(amount); const v = experience.levelUp(oldLevel, playerTicks); if (v) sounds.play("random.levelup", { volume: v, pitch: 1 }); renderVitals(); saved = false; },
    orbSound: (s) => sounds.play(s.name, { volume: s.volume, pitch: s.pitch }),
    // EntityThrowable's ray takes every collidable entity: the paintings and item frames too (hanging.js).
    projectileTargets: () => [...mobTargets(liveOrder(mobs, mobs?.entities || []), position, PHYSICS.width, PHYSICS.height), ...vehicleTargets(entityTick.state)], // and the carts and boats too (entity-simulation.js)
    projectileHit: (e, ball) => e === "player" ? false : thrownAtStruck(e, ball) || thrownHit(mobs, e, ball?.ownerBody?.position ?? position, ball), // a snowball does 3 to a blaze (projectiles.js)
    projectilePearlImpact: ({pearl,hit}) => {
      const state={world,position,previous,survival,rider,minecarts,fallDistance,landedFall};
      impactPlayerPearl(state,pearl,hit,{
        hit:(e,source)=>e!=="player"&&(thrownAtStruck(e,pearl)||mobs?.attackEntityFrom(e,source.amount,{
          name:'thrown',player:!!source.thrower,attacker:'projectile',
          ...(source.thrower?{from:pearl.ownerBody?{x:pearl.ownerBody.position.x,z:pearl.ownerBody.position.z}:{x:position.x,z:position.z}}:{}),
          ...(pearl.ownerBody?{deadAttacker:true}:{}), // b92 credit92: the old EntityPlayerMP is the thrower (zm.a, zk.j)
        })),
        particle:()=>{}, // the client's copy of the pearl portals on impact (object-tracker.js, Projectiles.clientImpact)
        teleport:({from,to})=>{
          // Count the physical movement preceding the teleport, not its displacement.
          oldPosition.x+=to.x-from.x;oldPosition.y+=to.y-from.y;oldPosition.z+=to.z-from.z;
          mobs?.ai?.player?.setLocation?.(to); // b86 spcopy86: EntityEnderPearl -> mw.setPositionAndUpdate -> setPlayerLocation
          if (mobs?.ai?.player && !pearl.ownerBody) mobs.ai.player.fallDistance = 0; // b92 credit92: a dead thrower's fall reset lands on the old entity; b87 spcopy87: EntityEnderPearl.onImpact zeroes the thrower's fallDistance before its 5 fall damage
        },
        markUnsaved:()=>{saved=false;},
      });
      ({fallDistance,landedFall}=state);
    },
    // EntityEgg.onImpact: hatched chicks join the mob list before mob events drain.
    projectileEvent: h => {
      if (h.sound) sounds.play(h.sound, { position: h.position, volume: h.volume, pitch: h.pitch });
      else if (mobs) for (let i = 0; i < h.chicks; i++) mobs.hatch(h.x, h.y, h.z, h.yaw);
    },
    handleEntityEvents,
    arrowOptions: () => ({ targets: [...arrowTargets(mobTargets(liveOrder(mobs, mobs?.entities || []), position, PHYSICS.width, PHYSICS.height), survival.creative), ...hangingArrowTargets(hanging)],
      hanging, mobs, survival, player: position, igniteTnt: (x, y, z, placer) => {
        lightTnt(x, y, z, placer);
        if (world.set(x, y, z, 0)) scene.updateBlocks([[x, y, z, TNT, 0]]);
      } }),
    arrowsCollected: () => { renderHotbar(); saved = false; },
    flushArrows,
  } };
  const trackLists = () => {
    const lists = { item: items.items.filter((e) => e.stack), orb: xpOrbs.orbs, arrow: arrows.list, falling: falling?.entities ?? [], tnt: primed, eyeOfEnder: eyes.eyes, firework: rockets.rockets, fishHook: fishing.active ? [fishing.hook] : [] };
    for (const k of THROWN_KINDS) lists[k] = thrownOf(k);
    return liveLists(mobs, lists); // b61: entities of unloaded chunks are in no tracker
  };
  if (!isWalked(mobs) && world && screen !== "home") objectTracker.births(trackLists()); // b87 sptrack87: no walk: the spawn states before this tick's updates
  tickEntitySimulation(entityTick.state, !isWalked(mobs) && world && screen !== "home" ? { ...entityTick.hooks, born: () => objectTracker.births(trackLists()) } : entityTick.hooks); // b88 track88: objects spawned inside the pass keep their spawn state
  const afterTrack = () => {
    for (const e of objectTracker.drainEvents()) if (e.firework) fireworkFx.spawnStarter(e.firework.x, e.firework.y, e.firework.z, e.firework.vx, e.firework.vy, e.firework.vz, e.firework.fireworks); // S1A 17
    scene.setArrows(objectViews(objectTracker, arrows.list, "arrow"));
  };
  // Batch 51: with the one list walk the object tracker's entries join the mob tracker's loop (EntityWorld.tickMobs, `jointTracking`), as EntityTracker walks mobs and objects together
  if (mobs && awayIdle) { awayCatchUp(mobs, objectTracker, trackLists(), world, awayIdle); awayIdle = null; } // b60 (away-track.js): mobs and objects together
  if (mobs) mobs.jointTracking = () => world && screen !== "home" ? { tracker: objectTracker, lists: trackLists(), world, after: afterTrack } : null;
  const trackObjects = () => {
  if (world && screen !== "home") { // EntityTracker.updateTrackedEntities then the client's world tick for the non-mob entities
    if (mobs?.tracker) objectTracker.shareOrder(mobs.tracker); // EntityTracker.trackedEntities: one HashSet for mobs and objects
    objectTracker.update(trackLists(), position, world);
    afterTrack();
  }
  };
  entityTick.track = () => { if (mobs?.jointRan) mobs.jointRan = false; else trackObjects(); }; // the walked tick's tracker pass ran in tickMobs when `jointRan`
  if (!isWalked(mobs)) trackObjects();
  if (fishing.active) objectTracker.birth(fishing.hook); // b87 sptrack87: the hook's spawn state, before its first update (the walked tick's tracker pass comes after)
  fishing.tick(fishingHost());
  statsLive.fishing(fishing);
  // EntityMinecartChest.onUpdate and the player's and mobs' pushes against carts; spilled
  // contents and the broken cart's items become item entities.
  if (!isWalked(mobs)) {
  if (tickMinecartSimulation({ world, minecarts, mobs, position, velocity, rider, width: PHYSICS.width, height: PHYSICS.height, alive: survival.health > 0 }, cartHooks).length) saved = false;
  // EntityBoat.onUpdate: buoyancy, rider input, breakage; its splash particles and cleared snow or lily pads.
  if (tickBoatSimulation({ world, boats, mobs, position, velocity, rider, width: PHYSICS.width, height: PHYSICS.height, alive: survival.health > 0 }, boatHooks).length) saved = false;
  // EntityHanging.onUpdate: the surface check every 100 ticks; broken ones drop their items.
  hanging.tick(world, { active: entityTick.hooks.hangingActive });
  spawnHangingDrops();
  } // walked: carts, boats and hanging entities run in the list walk (entity-simulation.js)
  const vehicle = vehicleState();
  finishVehicleTick(vehicle);
  applyVehicleState(vehicle);
  seatOnCartCopy();
  if (containerView?.container.cart && !minecarts.usable(containerView.container.cart, position)) resume();
  $("#pumpkin-blur").hidden = !showsPumpkinBlur(survival.inventory?.armor?.[3], thirdPersonView) || $("#hud").classList.contains("hidden"); // GuiIngame.renderPumpkinBlur
  scene.setFishing(fishing.active ? { hook: objectViews(objectTracker, [fishing.hook], "fishHook")[0], first: !thirdPersonView, sneaking: !!motion.sneaking, swing: Math.min(1, animation.swingTime / SWING_SECONDS), angler: multiplayer ? null : playerBody } : null); // b65: swing = getSwingProgress for the first-person line
  scene.setDrops(objectViews(objectTracker, items.items, "item"));
  scene.setProjectiles(eyes.eyes.length || rockets.rockets.length || mobs?.potions?.balls?.length || mobs?._golemBalls?.balls.length || mobs?._fireballs?.balls.length || mobs?._skulls?.balls.length ? [...viewBalls(projectiles.balls), ...eyes.rows(objectViews(objectTracker, eyes.eyes, "eyeOfEnder")), ...rockets.rows(objectViews(objectTracker, rockets.rockets, "firework")), ...viewBalls(mobs?.potions?.balls ?? []), ...(mobs?._golemBalls?.balls ?? []), ...(mobs?._fireballs?.balls ?? []), ...(mobs?._skulls?.balls ?? [])] : viewBalls(projectiles.balls), projectiles.particles);
  scene.setTime(survival.time);
  renderVitals();
  updateFurnace();
  if (survival.health <= 0) die();
}
// What the fishing hook needs from the running game (fishing-simulation.js).
function fishingHost() {
  return {
    world, position, yaw, pitch, survival, mobs, itemRand, fx: scene.fx, worldRand: weather.random,
    canLightningStrike: (x, y, z) => canLightningStrikeAt(weather, world, x, y, z),
    canSeeSky: (x, y, z) => canSeeSky(world, x, y, z),
    sound: (name, volume, pitch, hook) => sounds.play(name, { volume, pitch, ...(hook ? { position: { x: hook.x, y: hook.y, z: hook.z } } : {}) }),
    targets: () => mobTargets(liveOrder(mobs, mobs?.entities || []), position, PHYSICS.width, PHYSICS.height),
    hit: (e) => thrownHit(mobs, e, position),
    pull: (e, [dx, dy, dz]) => { if (Number.isFinite(e.vx)) { e.vx += dx; e.vy += dy; e.vz += dz; } },
    drop: (stack, x, y, z, motion) => { const live = liveFishStack(stack); if (live) items.spawn(live, x, y, z, { motion }); }, // b64: the roll uses native ids (fishing-loot.js)
    orb: (n) => xpOrbs.spawn(n, { x: position.x, y: position.y + 0.5, z: position.z + 0.5 }),
    wear: (n) => { if (!survival.creative) survival.wear(FISHING_ROD, n); renderHotbar(); reportBrokenTool(); saved = false; },
  };
}
// The sounds the arrows made (the bow's, the hits', the pickup's) and the arrows to draw.
function flushArrows() {
  for (const e of arrows.drain())
    sounds.play(e.sound, e.position ? { volume: e.volume, pitch: e.pitch, position: e.position } : { volume: e.volume, pitch: e.pitch });
  scene.setArrows(objectViews(objectTracker, arrows.list, "arrow"));
}
// ItemBow.onPlayerStoppedUsing: the right button was let go after `eating.ticks` ticks of
// draw. The captured release dispatches immediately to player-throw-simulation.js.
function releaseBowUse() {
  const action = captureReleaseAction();
  traceAction(action);
  const state = { screen, eating, survival, arrows, position, yaw, pitch };
  dispatchReleaseAction(state, action, { flushArrows, renderHotbar, markUnsaved: () => { saved = false; } });
  eating = state.eating;
}
// BlockRedstoneOre.func_150185_e (redstone-ore.js): onBlockClicked, onEntityWalking and onBlockActivated sparkle and light the ore.
function touchRedstoneOre(x, y, z) {
  if (world.populationBlocks?.touch(x, y, z, { rand: scene.explosionParticles.worldRandom, spawn: (...a) => scene.fx.spawn(...a) })) saved = false;
}
function trampleFarmland(entity, distance) {
  const x = Math.floor(entity.x), y = Math.floor(entity.y - 0.2), z = Math.floor(entity.z);
  if (farming.trample(x, y, z, distance, Math.random, entity === position || !!entity?.isPlayer || gameRule("mobGriefing"))) { // BlockFarmland.onFallenUpon: a player (yz) tramples whatever mobGriefing says
    applyFarmUpdates(farming.drain());
    saved = false;
  }
}
function applyFarmUpdates(updates){const chunks=new Set();for(const[x,y,z]of updates)if(!world.ringSink||world.isLoaded(x,z))chunks.add([Math.floor(x/16)*16,Math.floor(z/16)*16].join(','));for(const key of chunks)scene.buildChunk(...key.split(',').map(Number));}
// Shared synchronous event routing, also used immediately after player attacks/interaction.
function mobEventHooks() {
  return {
    push: (v) => { velocity.x += v.x; velocity.y += v.y; velocity.z += v.z; },
    knock: (s) => drainKnockback(s, velocity, position),
    sound: (event, raw) => {
      sounds.play(event.sound, { position: event.position, volume: event.volume, pitch: event.pitch });
      // World event 2002 (EntityPotion.onImpact): the glass and spell particles at the impact block.
      if (raw?.splashBreak) splashBreak(scene.fx, scene.fx.worldRandom, raw.splashBreak.damage, raw.splashBreak.x, raw.splashBreak.y, raw.splashBreak.z);
    },
    explode: explodeAt,
    // A villager's EntityAIOpenDoor swung a door: redraw both halves.
    doorUpdate: (cells) => { for (const [x, y, z] of cells) scene.updateBlock(x, z, y); saved = false; },
    // A silverfish hid in or released a monster egg (EntitySilverfish.updateEntityActionState).
    blockEdit: (cells, event) => {
      for (const [x, y, z] of cells) scene.updateBlock(x, z, y);
      // EntityAIBreakDoor's World.destroyBlockInWorldPartially: the crack overlay of the zombie at the door.
      if (event.crack) scene.effects.mobCrack(event.crack.id, [event.crack.x, event.crack.y, event.crack.z], event.crack.stage);
      const b = event.blockBreak;
      if (b) {
        const s = breakSound(b.block);
        sounds.play(s.name, { position: { x: b.x + 0.5, y: b.y + 0.5, z: b.z + 0.5 }, volume: s.volume, pitch: s.pitch });
        scene.particles.destroyBlock(world, b.x, b.y, b.z, b.block);
      }
      saved = false;
    },
    // EntityAIEatGrass: the edit already happened; level event 2001 updates its presentation.
    eatGrass: ({ x, y, z, block }) => {
      scene.updateBlock(x, z, y);
      const s = breakSound(block);
      sounds.play(s.name, { position: { x: x + 0.5, y: y + 0.5, z: z + 0.5 }, volume: s.volume, pitch: s.pitch });
      scene.particles.destroyBlock(world, x, y, z, block);
      saved = false;
    },
  };
}
function handleEntityEvents() {
  drainMobEvents({ mobs, xpOrbs, items }, mobEventHooks());
}
// EntityPlayer.updateItemUse for food: n "iconcrack" crumbs and random.eat from Entity.rand.
const playerEye = () => ({ x: position.x, y: position.y + Math.fround(PHYSICS.eye) + Math.fround(0.12), z: position.z, yaw: Math.fround(180 - (yaw * 180) / Math.PI), pitch: Math.fround((-pitch * 180) / Math.PI) });
// EntityPlayer.getBreakSpeed's isInsideOfMaterial(water) on the client player, whose posY is
// the eye (yOffset 1.62F) and getEyeHeight 0.12F.
const clientEyeInWater = () => eyeInWater(world, position.x, playerEye().y, position.z);
function eatEffects(id, n) {
  itemCrumbs(scene.fx, n, "iconcrack_" + id, playerEye(), playerRandom);
  sounds.play("random.eat", { volume: 0.5 + 0.5 * playerRandom.nextInt(2), pitch: (playerRandom.nextFloat() - playerRandom.nextFloat()) * 0.2 + 1 });
}
function beginEating(id) {
  if (survival.food >= 20 && !ITEMS[id]?.alwaysEdible) { // ItemFood.onItemRightClick: canEat(alwaysEdible) - the golden apple is always edible
    return; // ItemFood.onItemRightClick refuses silently
  }
  if (survival.usable(id) && !eating) eating = { id, ticks: 32 };
}
// Development-only bounded trace of captured edit/release actions with their player tick.
function traceAction(action) {
  if (!import.meta.env.DEV) return;
  editActionLog.push({ tick: survival.time, action });
  if (editActionLog.length > 256) editActionLog.shift();
}
// Browser adapters transfer live references and scalar movement state synchronously.
function vehicleState() {
  return { screen, world, minecarts, boats, horses: seatsFor(mobs, rider), rider, position, previous, velocity, motion, survival, yaw, eating,
    grounded, collidedH, flying, fallDistance, landedFall,
    fallSound: (s) => sounds?.play(s.name, { volume: s.volume, pitch: s.pitch, position: { x: position.x, y: position.y, z: position.z } }) }; // b72 riders72: the fall sounds of a boat or cart landing under the player
}
// Batch 52: the client player on a minecart is seated from the cart's client copy (World.updateEntity: the copy's update, then the rider's updateRiderPosition), so the camera and
// the player model follow the interpolated cart the renderer draws. The server side (the tick's physics, the dismount) keeps the live seat; this runs at the end of each seating.
function seatOnCartCopy() {
  const live = rider.vehicle;
  if (live?.horse && live.entity) { // Batch 53 (pig), batch 54 (horse): seated from the packet-driven client copy the same way (Entity.updateRiderPosition; horse-copy.js)
    const seat = copySeat(mobs?.tracker?.clientIfTracked(live.entity), live.entity);
    if (seat) { position.x = seat.x; position.y = seat.y; position.z = seat.z; }
    return;
  }
  const c = live && !live.horse && rideCopy(objectTracker, live);
  if (!c) return;
  if (c.kind === "boat") { const seat = boatSeat(c); position.x = seat.x; position.y = seat.y; position.z = seat.z; return; } // Batch 56: the boat copy runs its own physics from the rider's input
  position.x = c.x; position.y = c.y + minecarts.getMountedYOffset() - 0.5; position.z = c.z;
}
function applyVehicleState(state) {
  ({ grounded, collidedH, flying, fallDistance, landedFall } = state);
}
function spawnHangingDrops() {
  for (const d of hanging.drain()) { items.spawn(copyStack(d.stack), d.x, d.posY, d.z, { delay: d.delay }); saved = false; }
}
// NetHandlerPlayServer C08 / C07 / C02 acceptance on the integrated server (server-handlers.js): the second gate behind the client reach.
// A refused block click is resent as it is (the client changes nothing); a click above the build limit also prints the server's message.
function serverAcceptsClick(place) {
  const feet = [position.x, position.y, position.z];
  const resend = (b, a) => { for (const c of [b, a]) if (c) scene.updateBlock(c[0], c[2], c[1]); };
  // C02 for every aimed entity (mob, cart, boat, painting, frame): posY and getEyeHeight as the native entity has them, sight by a block ray.
  const aimed = aimedEntity ? { pos: [aimedEntity.entity.x, aimedEntity.entity.y, aimedEntity.entity.z], eye: aimedEntity.entity.knotRef ? 0 : mobs.ai.brain(aimedEntity.entity).eyeHeight } // a leash knot (EntityHanging) keeps Entity.getEyeHeight, 0
    : aimedCart ? { pos: [aimedCart.cart.x, aimedCart.cart.posY, aimedCart.cart.z], eye: 0 }
    : aimedHanging ? { pos: [aimedHanging.entity.x, aimedHanging.entity.y, aimedHanging.entity.z], eye: 0 } : null;
  if (aimed) return serverClick({ kind: 'entity', player: feet, entity: aimed.pos, eyeHeight: aimed.eye, action: place ? 'interact' : 'attack',
    lineBlocked: (a, b) => rayTraceBlocks(world, a, b, false, false) !== null }).accept;
  if (!target) return true;
  const r = serverClick({ kind: place ? 'place' : 'dig', player: feet, pos: target.block, adjacent: target.adjacent });
  if (r.accept) return true;
  resend(target.block, target.adjacent);
  if (r.message) printChat(r.message);
  return false;
}
// Batch 50: C02 (use entity) / C08 / C07 packets are handled in the network tick, after the worlds' entity walk of the same server tick
// (MinecraftServer.updateTimeLightAndEntities; bytecode-read). An action aimed at an entity, or one that throws or places an entity, waits for the walk's
// afterEntities hook; the client's own swing stays at once.
let pendingEdits = [], runningEdits = false;
function defersToNetworkTick(place) {
  if (runningEdits || !mobs) return false;
  if (aimedEntity || aimedCart || aimedHanging) return true;
  if (pendingEdits.length) return true; // packets are handled in arrival order: nothing overtakes a queued action
  if (place && (target || tracedBucket(heldId()))) return true; // C08 on a block (and ItemBucket's own trace, which can hit water with no block target) (placement, doors, containers, item use): the client's own prediction is the swing and the GUI, which waits for the server anyway
  const h = heldId();
  return place && (isThrowable(h) || throwsPotion(h, survival.held?.damage) || h === BOAT_ITEM || h === ITEM_EXP_BOTTLE || h === ITEM_SPAWN_EGG);
}
function runPendingEdits() {
  if (!pendingEdits.length) return;
  const list = pendingEdits; pendingEdits = [];
  const was = [aimedEntity, aimedCart, aimedHanging], wasTarget = target;
  runningEdits = true;
  try {
    for (const q of list) {
      if (q.fn) { q.fn(); continue; } // a C07 stop-digging / creative break queued by breakBlockPacket
      [aimedEntity, aimedCart, aimedHanging] = q.aimed; target = q.target;
      endPrediction(q.predicted); mutePlaceSound = !!q.predicted?.soundDone; muteFizzSmoke = !!q.predicted?.smokeDone; eggClientDone = !!q.predicted?.eggDone;
      q.predicted?.undoHeld?.(); // the client's own held-stack change gives way to the server's (b58 prediction4)
      try { edit(q.place); } finally { mutePlaceSound = false; muteFizzSmoke = false; eggClientDone = false; }
      revertPrediction(q.predicted);
      if (q.predicted?.undoHeld) renderHotbar();
    }
  } finally { runningEdits = false; [aimedEntity, aimedCart, aimedHanging] = was; target = wasTarget; }
}
// ItemInWorldManager's own dig timer (b53 digfinish, server-dig.js): the player's update (before the network tick) counts a tick and runs a delayed break.
const serverDig = createServerDig();
let serverDigTicked = false;
const serverDigRate = (p) => { const b = world.get(p[0], p[1], p[2]); return b ? playerMiningState(survival, b, heldId(), clientEyeInWater(), grounded).progress : null; };
function tickServerDig() {
  if (serverDigTicked) return;
  serverDigTicked = true;
  mobs?.endTilePass?.(); // b56tm: the tile entity pass is over; what the network tick spawns from here is early at the next flush (entities.js spawnsEarly)
  const hit = serverDig.tick(serverDigRate);
  if (hit) breakBlock(hit, false);
}
// C07 status 1 (b54 digabort): PlayerControllerMP.resetBlockRemoving sends it when the client stops a dig it has not finished (the button released, the aim or the
// held item changed, a screen opened); the server half (ItemInWorldManager.cancelDestroyingBlock) clears its cracks and its digging flag, in the network tick.
// The digger itself never receives the crack packets (they go to the other players), so only the timer's state shows here.
let watchedDig = null;
function digAbortPacket() { watchedDig = null; serverTask(() => serverDig.abort()); }
// Over a connection the abort is C07 status 1 to the server, whose own timer clears its cracks; the local copy of the timer is single player's.
{ const abortLocal = serverDig.abort; serverDig.abort = () => { if (!multiplayer) abortLocal(); else if (!survival.creative) multiplayer.dig(1); }; }
function watchClientDig() {
  if (watchedDig && mining !== watchedDig) { if (!watchedDig.finished) digAbortPacket(); watchedDig = null; }
  if (mining && !watchedDig) watchedDig = mining;
}
// C07 status 2 on the server: breaks whatever block is at the cell once 0.7 of its own damage is reached, else resends it (S23) and waits for damage 1.
function serverFinishDig(p) {
  const r = serverClick({ kind: 'dig', player: [position.x, position.y, position.z], pos: p }).accept && serverDig.finish(p, serverDigRate(p));
  if (r !== 'break') scene.updateBlock(p[0], p[2], p[1]);
  return r === 'break';
}
// C07 (finished digging, creative / instant break): the block goes in the network tick. The progress, sounds and hit particles stay client-side and at once.
function breakBlockPacket(p, creative = false, accept = null) {
  if (accept && watchedDig) watchedDig.finished = true; // a finished dig ends the client's dig state (onPlayerDestroyBlock): no abort follows
  if (multiplayer && accept && !survival.creative) { multiplayerBreakFx(p); multiplayer.dig(2); return true; } // Survival over a connection: C07 status 2, the server breaks the block (or waits) and sends the cell
  if (runningEdits || !mobs || multiplayer) return !accept || accept() ? breakBlock(p, creative) : false;
  const predicted = predictBreak(p);
  pendingEdits.push({ fn: () => {
    endPrediction(predicted);
    muteBreakFx = !!predicted;
    try { if (!accept || accept()) breakBlock(p, creative); } finally { muteBreakFx = false; }
    revertPrediction(predicted);
  } });
  return true;
}
// Batch 55 (instantbreak, client-prediction.js): PlayerControllerMP removes the block on the client world at once (onPlayerDestroyBlock: aux 2001, then setBlockToAir)
// and ItemBlock.onItemUse places on it at once; the shared world keeps the server half in the network tick, so the client half is an overlay the renderer, the aim ray
// and the client player's collision read until the queued task runs. The sound and particles play here, once, and the queued run skips them.
let eggClientDone = false, eggClient = (p) => clientDragonEgg({ world, clientRandom: () => new JavaRandom(BigInt(Math.floor(Math.random() * 2 ** 48))), spawnParticle: (...a) => scene.fx.spawn(...a) }, ...p);
let prediction = null, predictionToken = 0, muteBreakFx = false, mutePlaceSound = false, muteFizzSmoke = false;
function predictionLayer() {
  if (!prediction || prediction.world !== world) { prediction = createPrediction(world); }
  scene.predicted = prediction;
  return prediction;
}
const clientWorld = () => (prediction && prediction.world === world ? prediction.read() : world);
const crystalFireLayer = createCrystalFireLayer({ world: () => world, layer: predictionLayer, seen: clientWorld, scene: () => scene });
function showPrediction(list) { return drawPrediction(predictionLayer(), scene, ++predictionToken, list); } // client-prediction.js
// PlayerControllerMP.onPlayerDestroyBlock: the broken cell and what its neighbour chain removes on the client world at once (a door's or bed's other half, a double
// plant's top, unsupported torches, plants, signs...), measured by the probe (client-predict-reference.json).
function predictBreak(p) {
  const seen = predictionLayer().read(), block = seen.get(...p); // a cell an earlier queued break already cleared on the client is air
  if (!block) return null;
  const meta = seen.getMeta(...p), s = breakSound(block);
  sounds?.play(s.name, { volume: s.volume, pitch: s.pitch, position: { x: p[0] + 0.5, y: p[1] + 0.5, z: p[2] + 0.5 } });
  scene.particles.destroyBlock(world, ...p, block, meta);
  return showPrediction(dryBreak({ world: seen }, p).cells.map((c) => [c.x, c.y, c.z, c.block, c.meta])) ?? { token: 0, cells: [] };
}
// PlayerControllerMP.onPlayerRightClick on the client world: Block.onBlockActivated (door, trapdoor, gate toggle), else Item.onItemUse (ItemBlock, door item, cake, seeds...).
function predictPlace() {
  const held = heldId(), layer = predictionLayer(), seen = layer.read(), aimed = aimedEntity || aimedCart || aimedHanging;
  let kind = useKind({ world: seen, target, heldId: held, heldDamage: survival.held?.damage ?? 0, sneaking: !!motion.sneaking, aimed });
  // ItemSnowball / ItemEgg / ItemEnderPearl / ItemExpBottle.onItemRightClick take one from the client stack at once (the entity itself is the server's).
  if (!kind && !aimed && (isThrowable(held) || held === ITEM_EXP_BOTTLE || throwsPotion(held, survival.held?.damage)) && !(target && !motion.sneaking && activatesOnClick(seen.get(...target.block), seen, target.block, held, survival.held?.damage ?? 0))) kind = 'throw';
  if (!kind) return null;
  const state = { world: seen, survival, position, flowers: FLOWERS, yaw, entities: placementEntities /* b82 mpplace82 */, redstoneHooks: { lit: (x, y, z) => redstoneRuntime?.redstone?.lit?.has(`${x},${y},${z}`) === true, successCount: (x, y, z) => redstoneRuntime?.commandBlocks?.get?.(x, y, z)?.successCount ?? 0 /* b83 cmdblock83: the S35 SuccessCount */ } }; // b60: client comparator input powers
  let soundDone = false, cells = [], smokeDone = false, bucket = null, eggDone = false, potContent = null;
  if (kind === 'activate') {
    cells = dryActivate(state, target) ?? [];
    const s = cells.length ? activateSound(seen.get(...target.block)) : null; // the door's aux effect 1003 plays at the click; a button's click and a block's place sound do not (the client's own playSoundEffect is silent, the server's S29 plays them in the network tick; b58 probe)
    if (s) { soundDone = true; sounds?.play(s.event, { volume: s.volume, pitch: s.pitch, position: { x: target.block[0] + 0.5, y: target.block[1] + 0.5, z: target.block[2] + 0.5 } }); }
  } else if (kind === 'bucket') {
    bucket = eyeRay ? dryBucketUse({ world: seen, heldId: held }, eyeRay.origin, eyeRay.dir) : null;
    cells = bucket?.cells ?? [];
    if (bucket?.fizz) { smokeDone = true; for (let i = 0; i < 8; i++) scene.fx.spawn('largesmoke', bucket.fizz[0] + Math.random(), bucket.fizz[1] + Math.random(), bucket.fizz[2] + Math.random(), 0, 0, 0); } // the Nether's water: smoke at the click, the fizz comes with the server's S29
  } else if (kind === 'egg') { eggClient(target.block); eggDone = true; // BlockDragonEgg.onBlockActivated on the client: the portal particles at the click, the egg moves with the server's half
  } else if (kind === 'command') { if (screen === "playing") openCommandBlock(...target.block, null, true); return null; // BlockCommandBlock.onBlockActivated: the client opens its screen from its own tile at once, the server does nothing (probe 'commandblock-tile')
  } else if (kind === 'pot') {
    const pot = dryPot({ world: seen, heldId: held, heldDamage: survival.held?.damage ?? 0 }, target);
    if (pot) { cells = [pot.cell]; potContent = pot.content; }
  } else if (kind === 'flint') cells = dryFlint(state, target); // ItemFlintAndSteel.onItemUse sets fire on the client world (the ignite sound is the server's)
  else if (kind === 'use') cells = dryUse(state, { id: held, item: ITEMS[held], target });
  else if (kind === 'place') {
    const out = dryPlace(state, { id: held, item: ITEMS[held], target }, {});
    cells = out.placed ? out.cells : [];
  }
  const plan = heldPlan({ kind, stack: survival.held, creative: survival.creative, itemCreative: isCreativeMode(survival.creative), placed: kind === 'bucket' ? !!bucket?.used : kind === 'flint' ? true : cells.length > 0, took: bucket?.took ?? 0 });
  const undoHeld = applyHeldPlan(survival.inventory, plan);
  if (undoHeld) renderHotbar();
  if (!cells.length && !undoHeld && !smokeDone && !eggDone) return null;
  const shown = cells.length ? showPrediction(cells.map((c) => [c.x, c.y, c.z, c.block, c.meta])) : null;
  if (potContent) { layer.setPot(...target.block, potContent); scene.updateBlock(target.block[0], target.block[2], target.block[1]); } // the pot's plant is drawn from the view's pots
  return { token: shown?.token ?? 0, cells: shown?.cells ?? [], soundDone, smokeDone, undoHeld, eggDone };
}
function endPrediction(pred) { if (pred) for (const c of pred.cells) prediction?.clear(c.x, c.y, c.z, pred.token); }
// S23 for a cell the server left as it was (a refusal): the chunk is meshed from the real world again.
function revertPrediction(pred) { revertCells(world, scene, pred); }
// A server-side effect of a click (ItemInWorldManager.onBlockClicked at C07 status 0): queued in arrival order, at once in multiplayer or while the queue runs.
function serverTask(fn) {
  if (runningEdits || !mobs || multiplayer) { fn(); return; }
  pendingEdits.push({ fn });
}
// The player's click entry points call this instead of edit: the client's own part (the swing) at once, the packet's part in the network tick.
function clickEdit(place = false) {
  if (screen === "playing" && !multiplayer && defersToNetworkTick(place)) {
    if (!place) animation.swing(); // Minecraft.clickMouse swings at once; the server handles the attack in the network tick
    pendingEdits.push({ place, aimed: [aimedEntity, aimedCart, aimedHanging], target, predicted: place && (target || tracedBucket(heldId()) || isThrowable(heldId()) || heldId() === ITEM_EXP_BOTTLE || throwsPotion(heldId(), survival.held?.damage)) ? predictPlace() : null });
    return;
  }
  edit(place);
}
// PlayerControllerMP.clickBlock for a Survival player over a connection (bytecode-read): a dig of another block or tool is aborted (status 1) first, status 0 starts it,
// and a block with damage 1 per tick breaks on the server at once. The same `mining` state as single player then drives the crack, the sounds and the finish (status 2).
function multiplayerDigStart() {
  if (aimedEntity || aimedCart || aimedHanging || !target) return;
  const block = world.get(...target.block), id = heldId();
  if (!block || block === 11) return;
  if (mining && mining.tool === id && mining.block.every((v, i) => v === target.block[i])) return;
  if (mining) { digAbortPacket(); mining = null; }
  multiplayer.dig(0);
  if (playerMiningState(survival, block, id, clientEyeInWater(), grounded).progress >= 1) { multiplayerBreakFx(target.block); return; } // instant: no timer, no delay
  mining = { block: [...target.block], type: block, progress: 0, tool: id, auto: !mineHeld };
}
// b66 mpbooks: ItemWritableBook / ItemEditableBook.onItemRightClick over a connection: the screen opens on the client, a finished edit or signature is applied to the client's own stack
// and sent as MC|BEdit / MC|BSign (bookEdit / bookSign); the server's slot correction then carries the authoritative book.
// b85 mppredict85: PlayerControllerMP.sendUseItem runs ItemStack.useItemRightClick on the client too (client-item-use.js, bytecode-read per item): the lily pad, bucket,
// bottle, boat and throwable change the client world / stack at once. The server's S23 / S2F then set the same values (applySlots is absolute: no double decrement).
function predictMultiplayerUse() {
  if (!eyeRay || !survival.held) return;
  const pbox = [position.x - PHYSICS.width / 2, position.y, position.z - PHYSICS.width / 2, position.x + PHYSICS.width / 2, position.y + PHYSICS.height, position.z + PHYSICS.width / 2];
  const mcYaw = Math.fround(180 - yaw * 180 / Math.PI), mcPitch = Math.fround(-pitch * 180 / Math.PI);
  const entities = survival.held.id === BOAT_ITEM ? clientEntityBoxes({ players: remotePlayers?.entries, mobs: remoteMobs, vehicles: remoteVehicles, primed: remoteDispense?.primed, arrows: remoteDispense?.arrows, balls: remoteDispense?.balls,
    falling: remoteDispense?.falling ?? [], // b89 mpobjects89: the falling-block copies (EntityFallingBlock.canBeCollidedWith)
    items: [...remoteItems.values()].filter(e => !takenDrops.has(e.eid)), orbs: [...remoteOrbs.values()], hooks: remoteFishing?.rows ?? [] }) : []; // b86 predict86: ItemBoat's sight and box checks on the client's copies (b87 boatcheck87: + hooks)
  const out = clientUseItem({ world, survival, held: survival.held, eye: eyeRay.origin, dir: eyeRay.dir, yaw: mcYaw, mcYaw, mcPitch, position, ySize: motion.ySize ?? 0, playerBox: pbox, entities, maps: mapStore, dimension: world.dimension ?? 0 });
  const cells = [];
  for (const c of out.cells) { const old = world.get(c.x, c.y, c.z); if (old !== c.block || world.getMeta(c.x, c.y, c.z) !== c.meta) { world.put(c.x, c.y, c.z, c.block, c.meta, false); cells.push([c.x, c.y, c.z, old, c.block]); } }
  if (cells.length) scene.updateBlocks(cells);
  if (applyHeldPlan(survival.inventory, out.plan)) { renderHotbar(); if (out.plan.equip !== undefined) renderVitals(); } // b86 predict86: ItemArmor's equip shows on the armour bar at once
}
function openMultiplayerBook() {
  const held = survival.held;
  if (!held || !multiplayer) return;
  screen = "inventory"; mining = null; mineHeld = false;
  const name = multiplayer.players?.find(q => q.id === multiplayer.id)?.name ?? PLAYER_NAME;
  openBookUi({ show: (title, html) => containerShell("book", html, "book-modal", { noLabels: true }, "screen"), close: () => { resume(); renderHotbar(); }, markUnsaved: () => {} },
    { stack: held, editable: held.id === ITEM_WRITABLE_BOOK, playerName: name, send: (channel, packet) => { (channel === "MC|BSign" ? applyBookSign : applyBookEdit)(survival.held, packet, name); multiplayer?.send(bookMessage(channel, packet)); renderHotbar(); } });
}
function edit(place = false) {
  if (screen !== "playing") return;
  if (multiplayer) { sendMultiplayerInput(captureMovementInput(d => binds.isDown(d))); if (aimedRemoteVeh) { if (place && survival.creative && aimedRemoteVeh.vehicle?.type === 6) openMpCommandCart(aimedRemoteVeh); /* b63: xn.c opens GuiCommandBlock on the client */ multiplayer.vehicle(aimedRemoteVeh.key, !place); if (!place) animation.swing(); return; } /* b61: C02 on a minecart or boat; b80 spswing80: rightClickMouse never swings on an entity */ if (!place && aimedRemotePlayer) { multiplayer.attackPlayer(aimedRemotePlayer.id); animation.swing(); return; } /* b63 mppvp: C02 attack on another player */ if (!place && aimedRemoteMob) { multiplayer.attack(aimedRemoteMob.id); animation.swing(); return; } if (place && aimedRemoteMob) { const used = predictAnimalUse(aimedRemoteMob.entity, survival, { selfId: multiplayer.id, sneak: !!motion.sneaking }); /* b77: lead and horse clicks */ multiplayer.animUse(aimedRemoteMob.id, used.handled); if (used.handled) { if (used.sound) sounds?.play(used.sound, { volume: 1, position: { x: aimedRemoteMob.entity.x, y: aimedRemoteMob.entity.y, z: aimedRemoteMob.entity.z } }); renderHotbar(); return; } } /* b61: C02 interact on an animal, predicted here (multiplayer/animal-use.js), the server decides */ if (!place && !survival.creative) { multiplayerDigStart(); animation.swing(); return; } if (!place && target && !aimedEntity && !aimedCart && !aimedHanging) multiplayerBreakFx(target.block); if (place && bookOpensOnUse({ held: survival.held, sneaking: !!motion.sneaking, targetBlock: target ? world.get(...target.block) : 0, jukeboxLoaded: !!target && world.getMeta(...target.block) !== 0, aimedEntity: !!(aimedEntity || aimedCart || aimedHanging) })) { openMultiplayerBook(); return; } /* b66 mpbooks: GuiScreenBook opens on the client; b80 spswing80: ItemWritableBook.onItemRightClick does not swing */ const swings = !place || rightClickSwings({ world, target, held: survival.held, sneaking: !!motion.sneaking, aimed: !!(aimedEntity || aimedCart || aimedHanging || aimedRemoteMob || aimedRemotePlayer), aimedType: aimedRemoteMob?.entity?.type ?? null, survival, position, yaw, flowers: FLOWERS, entities: mpPlacementEntities }); /* b80 spswing80: the single-player swing table (right-click-swing.js); b82 mpplace82: the copies refuse a placement */ const air = place && !swings && !(aimedEntity || aimedCart || aimedHanging || aimedRemoteMob || aimedRemotePlayer) && clientWithholdsPlace({ world, target, held: survival.held, sneaking: !!motion.sneaking, survival, position, yaw, flowers: FLOWERS, entities: mpPlacementEntities }); /* b83 attack83: an ItemBlock the client's copies refuse sends only the C08 255 */ multiplayer.send({ type: 'edit', place, ...(air ? { air: true } : {}) }); if (place && !(target && world.get(...target.block) === CAULDRON && !(motion.sneaking && survival.held))) { multiplayer.use(true); if (!swings && !(aimedEntity || aimedCart || aimedHanging || aimedRemoteMob || aimedRemotePlayer)) predictMultiplayerUse(); /* b85 mppredict85: sendUseItem's own onItemRightClick on the client world */ if (!eating) eating = predictUse(survival.held, survival); /* b77 mpknots77: a cauldron click is consumed by the client (PlayerControllerMP.onPlayerRightClick true), so no item use starts */ /* b63/b64: the draw, eat, drink and block look from this player's own use state (client-use-predict.js; the server decides) */ } if (swings) animation.swing(); return; }
  if (!serverAcceptsClick(place)) { mining = null; return; }
  // A painting or item frame under the crosshair, or a held painting/frame item on a wall (hanging-interaction.js).
  if (applyHangingEdit({ hanging, world, survival, heldId: heldId(), place, target, aimed: aimedHanging }, {
    swing: () => animation.swing(),
    renderHotbar,
    markUnsaved: () => { saved = false; },
  })) { mining = null; saved = false; spawnHangingDrops(); return; }
  // A chest minecart under the crosshair (nearer than any block or mob): attack or open it.
  if (aimedCart && !aimedCart.cart.dead) {
    mining = null;
    const state = vehicleState();
    const action = captureVehicleAction({ cartId: aimedCart.cart.id, boat: !!aimedCart.cart.boat, place, sneak: binds.isDown("key.sneak"), heldTool: heldId() });
    traceAction(action);
    const done = dispatchVehicleAction(state, action, {
      swing: () => animation.swing(),
      damage: () => heldAttackDamage(heldId(), survival),
      openContainer: (container, kind) => openContainer(container, kind ?? "chest"),
      openCommandCart: (cart) => openCommandBlock(0, 0, 0, cart.command),
      toast,
      markUnsaved: () => { saved = false; },
    });
    applyVehicleState(state);
    if (done.handled) {
      renderVitals();
      saved = false;
      return;
    }
  }
  const state = { screen, heldTool: heldId(), world, survival, position, velocity, motion, mobs, minecarts,
    farming, trees, fire, fluids, items, projectiles, eyes, maps, rockets, grounded, fallDistance, wasInWater, yaw, pitch,
    eating, mining, mineCooldown, mineHeld, flowers: FLOWERS, boneRandom, itemRand, worldRand: weather.random, signs, difficulty: survival.difficulty, rider }; // b68 fixes68: worldRand = World.rand for the bone meal click
  // A right click with a bucket also captures the bucket's own fluid-aware trace along the
  // last frame's eye ray (ItemBucket: 5 blocks, liquids only when empty).
  const bucket = place ? captureBucketTarget(world, state.heldTool, eyeRay) : null;
  const action = capturePlayerAction({ place, target: aimedHanging ? null : target, aimedEntity, heldTool: state.heldTool, bucket }); // a painting that declined the click is the ray's hit: no block behind it is clicked (spuseorder76)
  traceAction(action);
  const syncContainerState = () => {
    state.screen = screen;
    state.mining = mining;
    state.mineHeld = mineHeld;
  };
  const acted = dispatchPlayerAction(state, action, {
    apply: world.redstoneApply,
    unlock: () => sounds.unlock(),
    swing: () => animation.swing(),
    resetEquipped: () => animation.resetEquipped(),
    destroyParticles: (x, y, z, block, meta) => scene.particles.destroyBlock(world, x, y, z, block, meta),
    criticalHit: entity => { scene.fx.crit2(() => mobs.fxTarget(entity)); },
    enchantmentCriticalHit: entity => { scene.fx.crit2(() => mobs.fxTarget(entity), true); },
    handleEntityEvents,
    useFishingRod: () => { const r = fishing.use(fishingHost()); statsLive.fishing(fishing); return r; },
    renderHotbar,
    renderVitals,
    spawnWither: (x, y, z, yaw) => { achievements.trigger("spawnWither"); return mobs.spawnWither(x, y, z, yaw); }, // wither-boss-mobs.js
    markUnsaved: () => { saved = false; },
    playSound: (name, options) => { if (!mutePlaceSound) sounds.play(name, options); }, // mutePlaceSound: the click's own sound already played with the prediction
    particle: (name, x, y, z, vx, vy, vz) => scene.fx.spawn(name, x, y, z, vx, vy, vz),
    scheduleFalling:(x,y,z)=>falling.schedule(x,y,z,ANVIL),
    placement: { entities: placementEntities }, // b81 collide81: World.checkNoEntityCollision sees the mobs, carts, boats, falling blocks and primed TNT
    sound,
    reportBrokenTool,
    toast,
    applyFarmUpdates,
    updateBlock: (x, z, y) => scene.updateBlock(x, z, y),
    updateBlocks: changes => scene.updateBlocks(changes),
    boneMealSparkles: (block, x, y, z, height, random) => { boneMealSparkles(scene.fx, block, x, y, z, height, random); },
    lightTnt,
    openInventory: station => { inventory(station); syncContainerState(); },
    useFurnace: key => { useFurnace(key); syncContainerState(); },
    useAnvil: key => { useAnvil(key); syncContainerState(); },
    useBeacon: key => { useBeacon(key); syncContainerState(); },
    useBed,
    openSignEditor: (tile) => { screen = "inventory"; mining = null; mineHeld = false; openSignEditor(signEditHost(gui, { close: resume, markUnsaved: () => { saved = false; } }), signs, tile, world); syncContainerState(); },
    // GuiScreenBook (book-ui.js); MC|BEdit / MC|BSign are applied to the selected stack as NetHandlerPlayServer does.
    openBook: (held) => { if (!held) return; screen = "inventory"; mining = null; mineHeld = false; openBookUi({ show: (title, html) => containerShell("book", html, "book-modal", { noLabels: true }, "screen"), close: () => { resume(); renderHotbar(); }, markUnsaved: () => { saved = false; } }, { stack: held, editable: held.id === ITEM_WRITABLE_BOOK, playerName: PLAYER_NAME, send: (channel, packet) => { (channel === "MC|BSign" ? applyBookSign : applyBookEdit)(survival.held, packet, PLAYER_NAME); renderHotbar(); } }); syncContainerState(); },
    useCommandBlock: openCommandBlock,
    // ItemRecord.onItemUse / BlockJukebox / BlockNote.onBlockActivated; the disc leaves the stack outside Creative.
    useNoteJukebox: (x, y, z, held) => {
      const r = redstoneRuntime?.music.use(x, y, z, held, survival.held);
      if (!r?.handled) return false;
      if (r.consumed && !survival.creative) { survival.take(held); renderHotbar(); }
      saved = false;
      return true;
    },
    clientDragonEgg: (x, y, z) => { eggClient([x, y, z]); },
    useDragonEgg: (x, y, z, skipClient = false) => { useDragonEgg({ world, serverRandom: () => scene.explosionParticles.worldRandom, clientRandom: () => new JavaRandom(BigInt(Math.floor(Math.random() * 2 ** 48))), updateBlock: (i, j, k) => scene.updateBlock(i, k, j), spawnParticle: (...a) => scene.fx.spawn(...a) }, x, y, z, skipClient || eggClientDone); saved = false; return true; },
    touchRedstoneOre,
    blockClicked: (x, y, z) => { if (!survival.creative) { redstoneRuntime?.music.click(x, y, z); saved = false; } },
    openMerchant: entity => { const opened = useMerchant(entity); if (opened) syncContainerState(); return opened; },
    useEnchantingTable: key => { useEnchantingTable(key); syncContainerState(); },
    openChest: (chest, key) => { openContainer(chest, "chest", key); redstoneRuntime?.chestViewersChanged(chest.keys); syncContainerState(); },
    openBrewing: (tile, key) => {
      const brewing = new BrewingContainer(survival.inventory, brewingView(tile), () => { saved = false; });
      brewing.onPotionTaken = () => achievements.trigger("potion"); // SlotBrewingStandPotion.onPickupFromSlot (damage > 0 checked in the container)
      openContainer(brewing, "brewing", key);
      syncContainerState();
    },
    openHopper: (hopper, key) => { openContainer(new HopperContainer(survival.inventory, hopper, () => { saved = false; }), "hopper", key); syncContainerState(); },
    openHorse: (e) => { openHorse(e); syncContainerState(); },
    setLook: (y, p) => { yaw = y; pitch = p; }, // b104 horse104: EntityHorse.mountTo's look copy (mountLook clamps)
    openDispenser: (dispenser, key, _block, title = DISPENSER_TITLE) => { openContainer(Object.assign(new DispenserContainer(survival.inventory, dispenser, () => { saved = false; }), typeof dispenser.name === "string" ? { title: dispenser.name, titleLocalized: true } : { title }), "dispenser", key); syncContainerState(); },
    breakBlock: breakBlockPacket,
    clientEyeInWater,
    serverTask,
    digStart: (cell) => serverDig.start(cell, serverDigRate(cell)),
    // ItemBoat.onItemRightClick: a water trace along the view ray (works on land too); the boat is taken
    // from the stack except in Creative.
    placeBoat: () => {
      // Entities the new boat must not overlap (the player and every entity) and the canBeCollidedWith ones its line of sight checks (b87 boatcheck87: every kind, boat-place-entities.js).
      const pbox = [position.x - PHYSICS.width / 2, position.y, position.z - PHYSICS.width / 2, position.x + PHYSICS.width / 2, position.y + PHYSICS.height, position.z + PHYSICS.width / 2];
      const sight = boatPlaceEntities({ mobs, items: items.items, orbs: xpOrbs.orbs, arrows: arrows.list, balls: [projectiles.balls, ...mobBallLists(mobs)], fireballs: [mobs._fireballs, mobs._skulls].filter(Boolean),
        falling: falling?.entities ?? [], primed, rockets: rockets.rockets, eyes: eyes.eyes, hooks: fishing.active && fishing.hook ? [fishing.hook] : [], vehicles: [boats.carts, minecarts?.carts], hanging: hanging.entities });
      if (!eyeRay || !boats.place(world, { eye: eyeRay.origin, dir: eyeRay.dir, yaw: Math.fround(180 - yaw * 180 / Math.PI), box: pbox }, [{ bb: pbox }, ...sight], sight)) return false;
      if (!survival.creative) survival.take(BOAT_ITEM, 1);
      animation.swing(); renderHotbar(); saved = false;
      return true;
    },
  });
  ({ eating, mining, mineCooldown } = state);
  // BlockPumpkin.onBlockAdded: a pumpkin set on an iron T builds a player-created iron golem.
  const put = acted?.placement;
  if (put?.placed && (put.block === PUMPKIN || put.block === JACK_O_LANTERN) && put.position) {
    const [px, py, pz] = Array.isArray(put.position) ? put.position : [put.position.x, put.position.y, put.position.z];
    const cleared = mobs.tryBuildGolem(px, py, pz);
    if (cleared) { for (const [x, y, z] of cleared) scene.updateBlock(x, z, y); saved = false; }
  }
}
// BlockTNT.func_150114_a: an EntityTNTPrimed at the block centre (fuse 80) and
// game.tnt.primed (volume 1, pitch 1). `placer` is "player" or null.
function lightTnt(x, y, z, placer) {
  const e = primeTnt(x + 0.5, y + 0.5, z + 0.5, { placer });
  primed.push(e);
  sounds.play("game.tnt.primed", { volume: 1, pitch: 1, position: { x: e.x, y: e.y + TNT_Y_OFFSET, z: e.z } });
  saved = false;
}
// World.newExplosion(exploder, x, y, z, size, false, true) on the integrated server:
// Explosion.doExplosionA (rays in explosion.js; orchestration in explosion-simulation.js),
// then doExplosionB(true). DamageSource.setExplosionSource names the attacker: the creeper
// itself, or the TNT's placer. The block edits run through world.set like breakBlock:
// containers spill, farmland and crops update, and the edits are saved.
// Furnace, TNT and hopper carts (cart-variants.js): the explosion, smoke, primed sound and the hopper transfer host.
// b83 rain83: World.canLightningStrikeAt of the current world, the rain half of Entity.isWet (entity-wet.js) for TNT, rockets, items, carts and client TNT copies.
function rainAt(x, y, z) { return canLightningStrikeAt(weather, world, x, y, z); }
const cartHost = {
  rain: rainAt, // b83 rain83: moveEntity's isWet for carts (minecarts.js)
  explode: (cart, x, y, z, power) => { explodeAt(x, y, z, power, { exploder: null, smoking: true }); saved = false; },
  particle: (name, x, y, z, mx, my, mz) => scene.fx?.spawn(name, x, y, z, mx, my, mz),
  sound: (name, cart, volume, pitch) => sounds.play(name, { ...(volume === undefined ? {} : { volume, pitch }), position: { x: cart.x, y: cart.posY, z: cart.z } }),
  get transfer() { return hopperTiles.host; },
  changed: () => { saved = false; },
  runCommand: (cart) => runCommandCart(cart, { host: commandHost, changed: () => { saved = false; } }), // command-cart.js
};
// EntitySnowball/EntityEgg/EntityEnderPearl.onImpact on a cart, boat, painting or item frame: attackEntityFrom(thrown by the player, 0) wobbles a vehicle (a Creative thrower breaks it)
// and breaks a painting (a frame with an item loses the item), entity-simulation.js. False for anything else (a mob).
function thrownAtStruck(e, ball) { if (!thrownAtVehicleOrHanging(entityTick.state, e, entityTick.hooks, ball?.dispensed ? null : { player: true, creative: ball?.ownerBody ? ball.ownerBody.survival.creative : survival.creative })) return false; /* b89 credit89: a dispensed ball has no thrower */ saved = false; return true; }
function explodeAt(x, y, z, size, { exploder = null, attacker = null, smoking = true, flaming = false, blue = false, placerBody = null } = {}) {
  applyExplosion({ world, weather, mobs, items, xpOrbs, arrows, projectiles, falling, primed, hanging, minecarts, boats,
    rockets, eyes, hooks: fishing.active && fishing.hook ? [fishing.hook] : [], // b82 spblast82: doExplosionA pushes these too (explosion-extras.js)
    survival, position, velocity, farming, sleeping: bedSleep.sleeping }, { x, y, z, size, exploder, attacker, smoking, flaming, blue, placerBody }, { // b68 fixes68: a lying player's posY, eye and 0.2 box
    ignite: (fx, fy, fz) => fire.ignite(fx, fy, fz), // Explosion.isFlaming (ender crystal): fire on a third of the cells above an opaque block
    brokenTool: reportBrokenTool,
    vehicleDrop: (d) => { if (d.stack) items.spawn(copyStack(d.stack), d.x, d.posY, d.z, { delay: d.delay, motion: d.motion }); },
    burst: (...args) => scene.explosionParticles.burst(...args),
    sound: (name, options) => sounds.play(name, options),
    updateBlocks: changes => scene.updateBlocks(changes),
    syncChests: () => chestRenderer.sync(world, survival.chests, undefined, survival.enderTiles),
    renderVitals,
    markDirty: () => { saved = false; },
  });
}
function breakBlock(p, creative = false) {
  return breakPlayerBlock({ world, survival, items, xpOrbs, farming, trees, heldTool: heldId() }, p, {
    creative,
    updateBlock: (x, z, y) => scene.updateBlock(x, z, y),
    renderHotbar,
    playBlockSound: (...a) => { if (!muteBreakFx) sound(...a); },
    destroyParticles: (...args) => { if (!muteBreakFx) scene.particles.destroyBlock(...args); },
    markUnsaved: () => { saved = false; },
    releaseSilverfish: (x, y, z) => mobs.spawnSilverfishAt?.(x, y, z),
    harvested: (info) => statsLive.harvested(info),
  });
}
// Block.getItem for middle-click: farmland gives dirt, crops give seeds, water nothing.
const pickItem = (block, meta = 0) => block === 139 ? 1139 : block === 177 || block === 178 ? block + 1000 : isColoredBlock(block) ? block + COLORED_ITEM_OFFSET : isDispenserPiston(block) ? (block === PISTON_HEAD ? itemForBlock(headBaseId(meta)) : itemForBlock(block)) : isRedstoneBlock(block) ? redstoneItemOf(block) : (block === 29 || block === 30 ? 2 : block === WOODEN_DOOR ? WOODEN_DOOR_ITEM : block === IRON_DOOR ? IRON_DOOR_ITEM : block === REEDS ? REEDS_ITEM : isCrop(block) ? cropItem(block) : !isLiquid(block) && ITEMS[block] ? blockItemId(block) : 0);
// EntityPlayer.dropOneItem: Q throws one item, Ctrl + Q the whole stack.
function dropHeld(all) {
  const inv = survival.inventory, s = inv.held;
  if (!s) return;
  if (multiplayer) { multiplayer.dropHeld(all); return; } // b60: the server drops it (thrower name) and corrects the slot
  throwStacks([inv.decr(inv.current, all ? s.count : 1)], PLAYER_NAME); // b79 spswing79: EntityPlayer.dropOneItem tags the thrower (xk.c)
  eating = null;
  renderHotbar();
}
// EntityLivingBase.renderBrokenItemStack plays the break sound and throws 5 crumbs of it.
function reportBrokenTool() {
  if (!survival.broken) return;
  statsLive.broken(survival.broken);
  sounds.play("random.break", { volume: 0.8, pitch: breakSoundPitch(weather.random) }); // World.rand, as every renderBrokenItemStack (attributes2-reference.json breakPitch)
  itemCrumbs(scene.fx, 5, "iconcrack_" + survival.broken, playerEye(), playerRandom);
  survival.broken = 0;
  renderHotbar();
}
// Minecraft.sendClickBlockToController: PlayerControllerMP.onPlayerDamageBlock, then
// EffectRenderer.addBlockHitEffects on the face being hit every tick the button is held on
// a block, during the hit delay and in Creative too; a block broken this tick is air by then.
function tickMining() {
  const state = { playing: screen === "playing", mineHeld, target, aimedEntity: aimedEntity || aimedCart || aimedHanging, mining,
    cooldown: mineCooldown, survival, heldTool: heldId(), grounded };
  tickPlayerMining(state, {
    getBlock: (x, y, z) => world.get(x, y, z),
    eyeInWater: clientEyeInWater,
    edit: place => {
      edit(place);
      // edit can start mining or break instantly; keep its mutations in this same tick.
      return { mining, cooldown: mineCooldown };
    },
    swing: () => animation.swing(),
    // PlayerControllerMP.onPlayerDamageBlock: the step sound at (volume + 1) / 8, frequency * 0.5, at the block.
    digSound: (type, cell) => {
      const s = hitSound(type);
      sounds.play(s.name, { volume: s.volume, pitch: s.pitch, position: cell && { x: cell[0] + 0.5, y: cell[1] + 0.5, z: cell[2] + 0.5 } });
    },
    // C07 status 2 (finished digging): refused past 6 blocks from the eye or at y >= 256; the block is resent unchanged.
    // ItemInWorldManager.blockRemoving also reads the block at the cell when the packet is handled: one that is no longer the dug type is refused and resent.
    digAbort: digAbortPacket,
    breakBlock: (p, c, type) => breakBlockPacket(p, c, () => type === undefined || serverFinishDig(p)), // a finished dig is the server's own check (ItemInWorldManager.blockRemoving); creative and instant breaks are unchecked
    hitParticles: (x, y, z, side) => scene.particles.hitBlock(world, x, y, z, side),
    mayHit: (x, y, z) => allowsEdit(!survival.adventure) || adventureExempt(world.get(x, y, z), world.getMeta(x, y, z), heldId()), // b105 abilities105: capabilities.allowEdit (S01/S07/S2B), else the mode
  });
  mining = state.mining;
  mineCooldown = state.cooldown;
  watchClientDig();
}
// Streamed population (version 13): chests, animals, spawners, carts and liquid ticks of columns that
// just became resident for the first time. Resident columns already claimed are never handed over again.
function materializeFresh() {
  containerResidency?.admit();
  const columns = world.claimFreshColumns();
  if (columns.length) {
    const handed = restorePopulationColumns(columns, { world, survival, mobs, spawners, minecarts, fluids, primed: genPrimed ?? primed });
    if (handed.primed || handed.animals || handed.chests || handed.dispensers || handed.pots || handed.spawners || handed.carts || handed.ticks) saved = false;
  }
  // Chest models follow the resident columns (chests of columns that left the window are removed).
  chestRenderer?.sync(world, survival.chests, undefined, survival.enderTiles);
}
// Streamed worlds build upcoming cells/columns in a worker (streaming-generator.js); without one,
// generation stays synchronous.
let streamPrefetch = null, streamStorage = null, containerResidency = null;
function startPrefetch() {
  streamPrefetch?.dispose();
  streamPrefetch = null;
  if (!world.streaming || (world.noPrefetch && !world.dimension) || typeof Worker !== "function") return; // the worker builds Overworld terrain and, through DimensionWorld, Nether/End columns (batch 28)
  try {
    const spawn = () => new Worker(new URL("./streaming-worker.js", import.meta.url), { type: "module" });
    streamPrefetch = new StreamPrefetch(world, spawn(), { ringSpawn: spawn, ringMax: Math.max(0, Math.min(3, (navigator.hardwareConcurrency ?? 4) - 3)) }); // the ring fills from extra workers made on demand and ended once it is full (a Nether/End column 40-60 ms, an Overworld cell 1-2 s each); none up to 3 cores
    // A ring hopper reaching a never-resident chest waits for the worker to build its population cell instead of building it here (ring-chests.js).
    if (world.population) world.population.requestCell = (cx, cz) => { if (!streamPrefetch || streamPrefetch.failed) return false; streamPrefetch.whenHas([[cx, cz]]); return true; };
  } catch (e) {
    console.error(`streaming-generator: no worker, generating on the main thread: ${e.message}`);
  }
}
async function spawnPosition() {
  if(streamStorage)await streamStorage.ensure(streamStorage.columns(64,64));
  if(containerResidency)await containerResidency.ensure(containerResidency.columns(64,64));
  const change = world.streaming && world.streamAround(64,64);
  if (change) { scene.syncChunks(change); materializeFresh(); }
  return world.spawn();
}
function movementTick(controls) {
  // Over a connection the server moves the player; a Survival dig still runs the client's own timer (PlayerControllerMP.onPlayerDamageBlock in runTick) to send C07 status 2.
  if (multiplayer) { tickClientHealth(survival); if (!survival.creative) renderVitals(); } // b60: hurt counters, effect timers (multiplayer/client-health.js)
  if (multiplayer) { sendMultiplayerInput(screen === 'playing' ? controls : IDLE_INPUT); (mpHorse ??= new MpHorseRider(power => multiplayer?.horseJump(power))).tick(mountedHorse(remoteMobs, mpRiding), screen === 'playing' && !!controls.jump); remoteMobs?.tick(); remoteVehicles?.ride(mpRiding || null, screen === 'playing' ? { yaw, forward: controls.forward, strafe: controls.strafe, sneak: controls.sneak } : { yaw }); /* b84 mpboat84 */ remoteVehicles?.tick(); { const seat = remoteVehicles?.seatOf(mpRiding); if (seat) { previous.copy(position); position.set(seat.x, seat.y, seat.z); velocity.set(position.x - previous.x, position.y - previous.y, position.z - previous.z); } } /* b85 boatseat85: the player follows his client boat */ remotePlayers?.followMounts(); /* b77 mpvelocity77 */ remoteLightning?.tick(); tickSpawnersClient({ spawners, minecarts: remoteVehicles?.carts, random: scene.explosionParticles.worldRandom, eye: { x: position.x, y: position.y + Math.fround(PHYSICS.eye), z: position.z } }, { particle: (name, x, y, z) => scene.fx.spawn(name, x, y, z) }); if (remoteDispense) tickRemoteDispense(); if (remoteFishing) tickRemoteFishing(); if (!survival.creative) tickMining(); return; }
  survival.blocking = !!eating?.block; // EntityPlayer.isBlocking for this tick's damage (survival.js damage)
  if(containerResidency) {
    if(containerResidency.update(position.x,position.z).length)containerResidency.pruneRecord(active);
    if(!containerResidency.ready(position.x,position.z))return;
  }
  if(streamStorage) {
    streamStorage.update(position.x,position.z);
    if(!streamStorage.ready(position.x,position.z))return;
  }
  // While the worker is still building the next square, the shift waits as long as the player is
  // inside the ticking area; past it the square is generated here.
  const hold = streamPrefetch && world.isTicking(position.x, position.z) && !streamPrefetch.ready(position.x, position.z);
  const change = !hold && world.streamAround(position.x,position.z);
  if (change) { scene.syncChunks(change); materializeFresh(); }
  const state = { world: clientWorld(), position, previous, velocity, motion, survival, yaw, eating, minecarts, boats, horses: seatsFor(mobs, rider), rider,
    grounded, collidedH, flying, fallDistance, landedFall, sleeping: bedSleep.sleeping };
  const { inWater, inLavaNow, sneakOnGround, oldPosition } = moveRidingPlayer(state, controls,
    { trace: traceAction, markUnsaved: () => { saved = false; } }) ?? movePlayer(state, controls, toast);
  ({ grounded, collidedH, flying, fallDistance, landedFall } = state);
  if (CLIENT_PUSHES_PLAYER) pushClientPlayer(mobs, { x: position.x, y: position.y, z: position.z, width: PHYSICS.width, height: PHYSICS.height, riding: !!rider.vehicle, dead: survival.health <= 0 }, velocity); // sv.bo on the client player, after the move
  streamPrefetch?.update(position.x, position.z);
  if (world.ringSink?.rtList && world.warmBiomes) world.warmBiomes(world.ringSink.rtList); // ring chunks' biomes, a few ms a tick, before their ice rolls need them
  walkFrozen = sneakOnGround;
  $("#movement-label").textContent = rider.vehicle ? "RIDING" : flying
    ? "FLYING"
    : inWater
      ? "SWIMMING"
      : "WALKING";
  // b90 tiles90: SpawnerAnimals (the mob pass below) runs before WorldServer.tick's calculateSkylightSubtracted, so it reads the previous tick's value: the pre-step darkness of the clock as it stands before this tick's step.
  spawnSubtracted = sensorSky(survival.time, !survival.timeFrozen, weather.rainStrength(1), weather.weightedThunder(1)).subtracted;
  tickSurvival(inWater, oldPosition, inLavaNow);
  entitySub = world.dimension ? null : sensorSky(survival.time, !survival.timeFrozen, weather.rainStrength(1), weather.weightedThunder(1)).subtracted; // b91 tiles91
  tickWorldSystems({ farming, fluids, fire, tickTree, hoppers: hopperTiles, brewing: tickBrewingStands, redstone: redstoneRuntime, deferTiles: true },
    { time: survival.time, daylight: scene.daylight, x: position.x, z: position.z },
    { farming: applyFarmUpdates,
      // Fluid writes notify redstone one by one through fluids.writers (added where the tree attaches), as each native setBlock does; fire edits pass the
      // redstone funnel of world.set. The scene batch follows per kind.
      fluids: changes => { scene.updateBlocks(changes); if (tickTree) redstoneRuntime?.flush(); else redstoneRuntime?.fluidChanges(changes); },
      fire: changes => scene.updateBlocks(changes) });
  recordHud.tick();
  // NetHandlerPlayClient.handleEntityAttach: boarding any vehicle (cart, boat, pig, horse) shows
  // GuiIngame.func_110326_a(I18n "mount.onboard" with the sneak key's display string, false) above the hotbar.
  if (rider.vehicle && rider.vehicle !== onboardVehicle) recordHud.message(translate("mount.onboard", "Press %1$s to dismount").replace("%1$s", keyDisplayString(binds.code("key.sneak")) ?? "null"));
  onboardVehicle = rider.vehicle ?? null;
  scene.setFurnaces(active?.remote ? mpFurnaces : survival.furnaces); // b60: a server's lit furnaces (contFurnaceLit) in multiplayer
  tickChests();
  enchantBooks.tick(world, [{ x: position.x, y: position.y, z: position.z }]); // TileEntityEnchantmentTable.updateEntity
  if (containerView?.kind === "enchanting") enchantExtras?.tick(containerView.container); // GuiEnchantment.updateScreen
  mobs.look = { yaw, pitch }; // the enderman stare rule reads the view
  spGateConfig.enabled = !active?.remote; // b94 spcopy94: the integrated server sends the nearest five columns per tick; trackers made from now on gate entities on them
  mobs.viewChunks = options.distance; // the integrated server's view distance: the chunk square the tracker shows entities in (entity-tracker.js)
  // b89 spcopy89: from the portal tick until the new world launches, the old world no longer has the player (mt.f(sa)); a failed trip gives it back.
  // b92 spcopy92: in the portal tick itself the copy leaves at its own list entry (EntityWorld.copyDeparts), not at the tick's start: the spawner, the villages and the entities before
  // it still had the player, and the entity after it is stepped over. The ticks after that (the port's async save) start with the copy gone.
  if (mobs?.ai?.player) {
    const copy = mobs.ai.player;
    if (!dims.busy && copy.hint) copy.depart(null); // b95 spcopy95: a failed trip gives the copy back at its own place
    if (!dims.busy) { copy.left = false; copy.departing = null; }
    else if (!copy._left && !copy.departing) copy.departing = { skip: dims.listSkip };
  }
  const living = { world, position, survival, inhabited, mobs, xpOrbs, experience, items,
    playerTicks, width: PHYSICS.width, height: PHYSICS.height, sleeping: bedSleep.sleeping,
    sneaking: !!motion.sneaking, flying, rider, packetGround: grounded, sprinting: !!motion.sprinting, yaw, // b83 attack83: the C03 / C0B flags the integrated server's copy reads (living-simulation.js; sneaking, flying and riding were never set in single player)
    orbPass: isWalked(mobs) && !!entityTick }; // orbPass (b74): finishEntitySimulation takes the orbs // b67: a lying player is a 0.2 x 0.2 target (ai.js PlayerView)
  playerTicks = tickLivingSimulation(living, {
    ...mobEventHooks(),
    heldItem: heldId,
    levelUpSound: volume => sounds.play("random.levelup", { volume, pitch: 1 }),
    experienceCollected: () => { renderVitals(); saved = false; },
    orbSound: s => sounds.play(s.name, { volume: s.volume, pitch: s.pitch,
      position: s.name === "random.orb" ? undefined : { x: s.x, y: s.y, z: s.z } }),
  });
  tickServerDig(); runPendingEdits(); // no-ops when the walk already ran them
  serverDigTicked = false;
  redstoneRuntime?.tickTiles(); // no-op when the walk's afterEntities hook already ran them
  if (isWalked(mobs) && entityTick) { finishEntitySimulation(entityTick.state, entityTick.hooks); entityTick.track?.(); const seat = vehicleState(); finishVehicleTick(seat); applyVehicleState(seat); seatOnCartCopy(); } // after the list walk: pickups, thrown-entity events, then the tracker's view of the end state
  dims.tickEntities(world, { mobs, items, xpOrbs, carts: minecarts, boats, arrows, rockets }); // mobs, items, orbs, minecarts and boats in portals (entity-portal.js)
  // EntityAIControlledByPlayer wore the carrot on a stick (pig-saddle-live.js); reportBrokenTool runs at the tick's end.
  if (mobs?.stickWorn) { mobs.stickWorn = false; renderHotbar(); saved = false; }
  // MobSpawnerBaseLogic.updateSpawner on the server (tile entities tick after the entities).
  if (mobs && (spawners?.size || minecarts?.carts.some((c) => c.type === 4))) {
    const level = (x, y, z, sub) => (scene.light ? scene.light.level(x, y, z, sub) : 15);
    const spawned = tickSpawnerSimulation({ spawners, mobs, minecarts, boats, random: weather.random, isLoaded: world.streaming ? (x, z) => world.isLoaded(x, z) : null,
      feet: survival.health > 0 && !dims.busy ? { x: position.x, y: position.y, z: position.z } : null }, {
      skyLight: (x, y, z) => (scene.light ? scene.light.skyAt(x, y, z) : 15),
      lightValue: (x, y, z) => level(x, y, z, entitySubtracted()), // b91 tiles91: the tile entity pass reads the same skylightSubtracted as the entities
      thunderLightValue: (x, y, z) => level(x, y, z, 10),
      thundering: () => weather.isThundering(),
    }, { spawnParticles: (x, y, z) => spawnerBurst(x, y, z, scene.explosionParticles.worldRandom, (name, px, py, pz) => scene.fx.spawn(name, px, py, pz)) });
    mobs.noteMobSpawns?.(false); // b56tm: a spawner's mobs spawn in the tile entity pass, after the player's flush (executed: mobSpawn m4)
    if (spawned.length) { handleEntityEvents(); saved = false; }
  }
  // Entity.moveEntity: the vertical part of the move counts only with a ladder 0.2 below the feet.
  const stepB = stepBlock(world, position.x, position.y - motion.ySize, position.z); // b71 steps71: Entity.moveEntity's block (fence-likes replace the cell above them)
  const onLadderStep = !flying && stepB.ladder;
  const distance = Math.hypot(
    position.x - oldPosition.x,
    onLadderStep ? position.y - oldPosition.y : 0,
    position.z - oldPosition.z,
  );
  // Entity.moveEntity (sa.d, bytecode-read; b72 riders72 executed): the whole step block (distanceWalkedModified, distanceWalkedOnStepModified, the step sound, onEntityWalking) needs ridingEntity == null
  const stepRiding = !!rider.vehicle || mpRiding;
  if (!sneakOnGround && !stepRiding) stepDistance += distance;
  // Entity.handleWaterMovement: the splash volume follows the entry speed.
  if (inWater && !wasInWater) {
    const s = enterWater(scene.fx, { x: position.x, z: position.z, minY: position.y, width: PHYSICS.width, mx: velocity.x, my: velocity.y, mz: velocity.z }, playerRandom);
    sounds.play("game.player.swim.splash", { volume: s.volume, pitch: s.pitch });
  }
  wasInWater = inWater;
  if (!stepRiding && stepDistance > 1.667 && (grounded || inWater || onLadderStep) && !flying) {
    stepDistance = 0;
    const sx = stepB.x, sy = stepB.y, sz = stepB.z; // b71 steps71: floor(posY - 0.2 - yOffset), not the old y - 0.05
    const b = stepB.id;
    if (inWater) sounds.play("game.player.swim", { volume: 0.3 });
    else {
      // Entity.func_145780_a: Block.SoundType volume * 0.15 at its frequency; a snow layer on top substitutes the snow
      // type and liquids stay silent (block-sounds.js).
      const s = footstepSound(b, onLadderStep ? 0 : world.get(sx, sy + 1, sz));
      if (s && b) sounds.play(s.name, { volume: s.volume, pitch: s.pitch }); // air plays no step (material check)
    }
    // Entity.moveEntity: Block.onEntityWalking runs with the step sound, on the cell 0.2 below the feet (redstone ore lights up); a fence below replaces the block, so no ore is touched.
    if (!stepB.replaced) touchRedstoneOre(sx, sy, sz);
  }
  playHurtSounds();
  eating = tickPlayerItemUse(eating, heldId(), survival, {
    foodEffects: eatEffects,
    finishDrinking,
    sound: (name, options) => sounds.play(name, options),
    renderHotbar,
    markUnsaved: () => { saved = false; },
    random: Math.random,
    predicted: !!multiplayer, // b64: a connected client's eat / drink is animation only
  }).use;
  if (screen !== "dead" && useHold.tick(binds.isDown("key.use"), !!eating, !disablesDamage(survival.creative) && !!ITEMS[heldId()]?.food)) clickEdit(true);
  if (survival.health <= 0) die();
  // EntityRenderer.updateFovModifierHand: once a tick, toward getFOVMultiplier (flight, sprint, bow).
  easeFov(bowFovState, fovMultiplier({ flying, sprinting: motion.sprinting, potion: survival.effects?.moveSpeedMultiplier?.() ?? 1, bow: eating?.bow ? bowFov(eating.ticks) : 1 }));
  tickMining();
  reportBrokenTool();
}
function bindActions() {
  document.querySelectorAll("[data-action]").forEach(
    (b) =>
      (b.onclick = (e) => {
        e.preventDefault();
        ({
          notes,
          home: () => {
            if (screen !== "home") goHome();
            else closeModal();
          },
        })[b.dataset.action]?.();
      }),
  );
}
$("#pause-button").onclick = pause;
$("#fullscreen").onclick = toggleFullscreen;
// Shared by the Blockworld .json import and the Java save-folder import (which builds the same export object).
async function importBlockworldData(data, { id } = {}) {
  if (
    data.format !== "blockworld" ||
    data.version !== 1 ||
    typeof data.name !== "string" ||
    typeof data.seed !== "string" ||
    (!["meadow", "alpine", "island", "snowy"].includes(data.biome) && !isJavaLandscape(data.biome))
  )
    throw new Error("Choose a Blockworld export file");
  const check = new World(data.seed, data.biome, data.generationVersion ?? 1, data.worldType, data.generatorOptions);
  check.restore(data.edits);
  const record = {
    ...makeRecord(data),
    ...(id ? { id } : {}),
    ...(data.wholeSave ? { wholeSave: data.wholeSave } : {}),
    ...importedRuntime(data),
    edits: [...check.edits],
    generationVersion: data.generationVersion ?? 1,
    mode: gameModeOf(data.mode),
    player: new Survival(legacyPlayer(data), data.mode).serialize(),
  };
  const columns = [];
  if ([-1, 1].includes(data.dimension)) record.dimension = data.dimension;
  for (const d of [-1, 1]) {
    const blob = data.dimensions?.[d];
    if (!blob || typeof blob !== 'object') continue;
    const check = new DimensionWorld(record.seed, d);
    check.restore(blob.edits ?? []);
    const { edits, ...state } = blob;
    (record.dimensions ??= {})[d] = importedDimensionState(state);
    columns.push(...chunkRecords(viewId(record.id, d), check.edits));
  }
  const baseRecords = basesFromJson(data.bases, (d) => (d ? viewId(record.id, d) : record.id)); // stored full columns of a whole-save export
  if (baseRecords.length) for (let i = 0; i < baseRecords.length; i += 16) await writeBaseColumns(baseRecords.slice(i, i + 16));
  worlds.unshift(record);
  if (!await persist(columns)) throw new Error('World imported in memory. Export a copy because device storage is unavailable.');
  if (gui.screen?.id === "select-world") gui.build();
}
$("#file-input").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 128 * 1024 * 1024) throw new Error("File is too large");
    const data = JSON.parse(await file.text());
    await importBlockworldData(data);
    toast(data.wholeSave?.basesOmitted ? `World imported. ${data.wholeSave.basesOmitted} imported columns did not fit in the backup file and regenerate from the seed.` : "World imported.");
  } catch (err) {
    toast(err.message);
  }
  e.target.value = "";
};
// Java save folder (import-screen.js): showDirectoryPicker where present, else <input webkitdirectory>.
let importAbort = null;
async function importPickedSave(entries) {
  if (importAbort) return;
  try {
    // A save with Anvil region files is imported whole (whole-save-import.js): every chunk becomes a stored column. Others use the area importer.
    if (regionFiles(indexSave(entries).files).length) {
      const worldId = crypto.randomUUID(), abort = importAbort = new AbortController();
      const status = (text) => { menuContext.importStatus = text; if (gui.screen?.id === "import-world") gui.build(); };
      menuContext.importCancel = () => abort.abort();
      let last = 0;
      try {
        const { record, report } = await importWholeSave(entries, { worldId, writeBases: writeBaseColumns, readBases: readBaseColumns, signal: abort.signal, onProgress: (p) => {
          const now = performance.now(); if (now - last < 250) return; last = now;
          status(p.phase === 'chunks' ? `Importing chunks: ${p.chunks} (region file ${p.fileIndex + 1} / ${p.fileCount})` : p.phase === 'populate' ? `Populating chunks the save never populated: ${p.done} / ${p.total}` : 'Reading level.dat...');
        } });
        await importBlockworldData(record, { id: worldId });
        const s = report.save, c = report.chunks;
        toast(`Java save imported whole: ${c.converted} chunks (${c.overworld} Overworld, ${c.nether} Nether, ${c.end} End)${c.skipped ? `, ${c.skipped} skipped` : ''}. ${(s?.notImported ?? []).join('; ')}`.trim());
      } catch (err) {
        for (const id of [worldId, `${worldId}~-1`, `${worldId}~1`]) await deleteStoredWorld(id).catch(() => {});
        throw err.name === 'AbortError' ? new Error('Import cancelled') : err;
      } finally { importAbort = null; menuContext.importStatus = ''; menuContext.importCancel = null; if (gui.screen?.id === "import-world") gui.build(); }
      return;
    }
    const { record, report } = await importSaveFolder(entries);
    await importBlockworldData(record);
    const s = report.save;
    toast(`Java save imported: ${s?.area?.width}x${s?.area?.depth} chunks around the ${s?.area?.around}. ${(s?.notImported ?? []).join('; ')}`.trim());
  } catch (err) {
    toast(err.message);
  }
}
async function chooseSaveFolder() {
  if (window.showDirectoryPicker) {
    try { await importPickedSave(await entriesFromDirectoryHandle(await window.showDirectoryPicker())); }
    catch (err) { if (err?.name !== "AbortError") toast(err.message); }
    return;
  }
  $("#folder-input").click();
}
$("#folder-input").onchange = async (e) => {
  const list = e.target.files;
  if (list?.length) await importPickedSave(entriesFromFileList(list));
  e.target.value = "";
};

// key.screenshot (F2): ScreenShotHelper.saveScreenshot after the frame is drawn, then a chat message; works on every screen.
const playerList = new PlayerListUi(document);
const shotNames = new Set();
function screenshot() {
  takeScreenshot({
    // The canvas frame, then the DOM GUI drawn over it (screenshot-compose.js); the plain frame if that fails.
    capture: (cb) => scene.requestCapture((blob) => (blob ? composeWithDom(blob, { skip: (el) => el === scene.renderer.domElement }).then(cb, () => cb(blob)) : cb(blob))),
    save: (blob, name) => { shotNames.add(name); downloadBlob(blob, name); },
    taken: (name) => shotNames.has(name),
    print: ({ text, links }) => chat.print(text, Math.floor(performance.now() / 50), 0, links),
  });
}
// GuiIngame.renderGameOverlay: the scoreboard sidebar (display slot 1) at the right edge, in scaled GUI pixels (scoreboard-live.js).
function sidebarFrame() {
  const scale = guiScale(innerWidth, innerHeight, Number(options.guiScale) || 0);
  sidebar.update(multiplayer ? mpBoard : scoreboard, screen !== "home" && screen !== "credits" && !$("#hud").classList.contains("hidden"), Math.ceil(innerWidth / scale), Math.ceil(innerHeight / scale), fontWidth);
}
// key.playerlist (Tab) held: GuiIngame draws the list unless a lone integrated player is on the server (player-list.js).
const showPlayerList = () => {
  if (multiplayer) { const lo = mpBoard.slot(0); playerList.show(multiplayer.players.map(p => ({ name: mpBoard.formatName(p.name), ping: multiplayer.pings.get(p.name), /* b68 mpping: S38 */ score: lo ? mpBoard.peek(p.name, lo)?.value ?? 0 : undefined })), /* b64 mpscoreboard: team names and the list objective's scores */ Math.ceil(innerWidth / guiScale(innerWidth, innerHeight, Number(options.guiScale) || 0))); return; }
  const listObjective = scoreboard.slot(0); // display slot "list": shows the overlay even for a lone player, with a score column
  if (!playerListVisible({ integrated: true, players: 1, hasObjective: !!listObjective, lanShared: lan.public })) return;
  playerList.show([{ name: scoreboard.formatName(PLAYER_NAME), ping: 0, score: listObjective ? scoreboard.peek(PLAYER_NAME, listObjective)?.value ?? 0 : undefined }], Math.floor(window.innerWidth / ((parseFloat(getComputedStyle(chatUi.box).fontSize) / 8) || 1)));
};
// Minecraft.dispatchKeypresses, after the screen's keyTyped and in every screen: a press that is not a
// repeat (nor within 20 ms of GuiControls taking a key) of key.screenshot or key.fullscreen. The stream
// keys have no Twitch stream to start here and do nothing.
function dispatchKeypress(e, code) {
  if (e.repeat || code === 0 || (gui.open && gui.screen?.id === "controls" && gui.screen.time > performance.now() - 20)) return;
  if (code === binds.code("key.screenshot")) { e.preventDefault(); screenshot(); }
  else if (code === binds.code("key.fullscreen")) { e.preventDefault(); toggleFullscreen(); }
}
// GuiContainer / GuiInventory: Block-pick of the targeted block (Minecraft.middleClickMouse).
function pickBlock() {
  const hitEntity = aimedPickEntity({ aimedEntity, aimedCart, aimedHanging, aimedRemoteMob, aimedRemoteVeh, aimedRemotePlayer }), entityPick = hitEntity ? entityPickAction(survival.inventory, hitEntity, isCreativeMode(survival.creative)) : null; // b104: an entity hit picks only with the creative flag, and never falls through to the block
  if (hitEntity && !entityPick) return;
  const stonePick = target && (stoneUtilityPick(world, ...target.block) ?? shapedPick(world.get(...target.block), world.getMeta(...target.block)) ?? plantPick(world, ...target.block)); // b83 plants83: flower/shrub/double-plant getDamageValue (plant-damage.js)
  const id = stonePick?.id ?? (target && pickItem(world.get(...target.block), world.getMeta(...target.block)));
  if (id || entityPick) {
    const doPick = entityPick ?? (() => survival.inventory.pick(id, isCreativeMode(survival.creative), stonePick ? stonePick.damage : isColoredBlock(world.get(...target.block)) ? coloredPickDamage(world.get(...target.block), world.getMeta(...target.block)) : treePickDamage(id, world.getMeta(...target.block)) ?? (id === WOOL || id === RED_FLOWER || id === 2 || id === 6 || id === 56 || id === 58 ? world.getMeta(...target.block) : undefined), stonePick?.rawDamage)); // b82 pots82: a rawDamage pot picks its stored stack
    if (isCreativeMode(survival.creative) && multiplayer?.ready && active?.remote) creativePick(survival.inventory, multiplayer, doPick); else doPick(); // b62: C10 for the picked hotbar slot
    mining = null;
    eating = null;
    renderHotbar();
    showHeldName();
  }
}
// Minecraft.runTick with no screen: the actions of a KeyBinding press (isPressed), whichever key or
// mouse button it is bound to.
function bindingPressed(d, ctrl) {
  if (d === "key.togglePerspective") thirdPersonView = nextView(thirdPersonView);
  else if (d === "key.smoothCamera") smoothCamera = !smoothCamera;
  else if (d === "key.inventory") inventory();
  else if (d === "key.drop") dropHeld(ctrl);
  else if (d === "key.chat") openChat("");
  else if (d === "key.command") openChat("/");
  else if (d === "key.attack") { mineHeld = true; clickEdit(false); }
  else if (d === "key.use") { useHold.press(); clickEdit(true); }
  else if (d === "key.pickItem") pickBlock();
  else if (d === "key.playerlist") showPlayerList();
  else if (HOTBAR.includes(d)) selectSlot(HOTBAR.indexOf(d));
}
// A binding released: key.playerlist hides the list, key.attack stops mining and key.use stops using.
function bindingReleased(d) {
  if (d === "key.playerlist") playerList.hide();
  else if (d === "key.attack") { mineHeld = false; if (mining && !mining.auto) mining = null; }
  else if (d === "key.use") { multiplayer?.use(false); if (!multiplayer) releaseBowUse(); /* b63: the server shoots a connected player's bow */ eating = null; } // PlayerControllerMP.onStoppedUsingItem
}
// Minecraft.runTick keyboard loop, run on every screen (no currentScreen test): Keyboard.isKeyDown for the F3 combinations and the F3+C crash timer.
// bytecode-read: F1 hideGUI and F3 (showDebugInfo, Shift = profiler chart) toggle on their press; with F3 down, B toggles RenderManager.debugBoundingBox,
// S and T run refreshResources, F saves the options, A reloads the renderers, H and P toggle advancedItemTooltips / pauseOnLostFocus and save. No chat line.
const rawHeld = new Set();
let debugHitbox = false, crashStamp = -1, hitboxes = null;
function debugCrashTick() {
  const r = crashStep(crashStamp, performance.now(), rawHeld.has(KEY_C), rawHeld.has(KEY_F3));
  crashStamp = r.stamp;
  if (r.crash) { crashStamp = -1; rawHeld.clear(); if (screen === "playing") pause(); showCrashReport(document, crashReport(), () => {}); }
}
function debugKeyDown(e, code) {
  rawHeld.add(code);
  if (code === 59 || code === 61) e.preventDefault(); // F1, F3 are never the browser's
  debugCrashTick();
  if (e.repeat || screen === "home") return;
  const f3 = rawHeld.has(KEY_F3);
  if (f3 && code === 33) saveOptions();
  if (f3 && code === 30) for (const k of scene.chunks.keys()) scene.dirty.add(k); // RenderGlobal.loadRenderers
  if (f3 && (code === KEY_S || code === KEY_T)) { refreshResources(); for (const k of scene.chunks.keys()) scene.dirty.add(k); } // bao.c ends with loadRenderers
  if (f3 && code === 35) { options.advancedTooltips = !options.advancedTooltips; saveOptions(); }
  if (f3 && code === 25) { options.pauseOnLostFocus = options.pauseOnLostFocus === false; saveOptions(); }
  if (f3 && code === KEY_B) debugHitbox = !debugHitbox;
  if (code === 59) hideGUI = !hideGUI;
  if (code === 62) scene.post.deactivateShader(); // F4: EntityRenderer.deactivateShader
  if (code === 61) { debug = !debug; debugChart = e.shiftKey; $("#debug").classList.toggle("hidden", !debug); if (!debug) debugOverlay.hide(); }
}
window.addEventListener("keyup", (e) => { rawHeld.delete(lwjglCode(e)); debugCrashTick(); }, true);
window.addEventListener("blur", () => rawHeld.clear());
window.addEventListener("keydown", (e) => {
  if (screen === "credits") return;
  const code = lwjglCode(e);
  debugKeyDown(e, code);
  if (exportBusy) { dispatchKeypress(e, code); e.preventDefault(); return; }
  // An open menu screen takes every key (GuiScreen.handleKeyboardInput), then dispatchKeypresses.
  if (gui.open) {
    gui.key(e);
    dispatchKeypress(e, code);
    return;
  }
  dispatchKeypress(e, code);
  if (e.code === "Escape") {
    e.preventDefault();
    if (screen === "dead") return;
    if (screen === "inventory") resume();
    else if (screen === "playing") pause();
    else if (screen === "paused") {
      if ($("#resume")) resume();
      else pause();
    } else closeModal();
    return;
  }
  // A key event dispatched on window or document has a non-Element target with no matches(); without this
  // guard the handler threw before reaching binds.set.
  if (e.target instanceof Element && e.target.matches("input,select,textarea")) return;
  // GuiContainer.keyTyped compares key codes directly: key.inventory closes, the hotbar keys and
  // key.drop act on the hovered slot. GuiContainerCreative opens search with key.chat first.
  const hotbar = HOTBAR.findIndex((d) => binds.code(d) === code), drop = code !== 0 && code === binds.code("key.drop");
  if (screen === "inventory" && containerView?.kind === "creative") {
    const gui = containerView.gui, before = gui.tab;
    if (gui.typed({ code: e.code, key: e.key, ctrl: e.ctrlKey || e.metaKey, chat: code !== 0 && code === binds.code("key.chat"), hotbar }, containerView.hovered)) {
      e.preventDefault();
      if (gui.tab !== before) renderCreativeBody();
      refreshContainer();
      return;
    }
  }
  if (screen === "inventory" && code !== 0 && code === binds.code("key.inventory")) {
    e.preventDefault();
    resume();
    return;
  }
  if (screen === "inventory" && containerView) {
    if (hotbar >= 0) containerView.gui.hotbarKey(containerView.hovered, hotbar);
    if (drop) containerView.gui.dropKey(containerView.hovered, e.ctrlKey);
    if (hotbar >= 0 || drop) {
      e.preventDefault();
      refreshContainer();
    }
    return;
  }
  if (screen !== "playing") return;
  // Bound keys and F1/F3/F4 must not reach the browser (F5 reloads, Ctrl+W can close the tab).
  if (binds.binding(code) || code === 59 || code === 61 || code === 62 || (e.ctrlKey && !e.metaKey && /^Key[A-Z]$|^Space$/.test(e.code)))
    e.preventDefault();
  if (!e.repeat) {
    if (debug && debugChart && (code === 11 || (code >= 2 && code <= 10))) debugSection = selectSection(clientProfiler, debugSection, code === 11 ? 0 : code - 1); // Minecraft.b(int)
    // KeyBinding.setKeyBindState + onTick through the hash, then the binding's action.
    const d = binds.set(code, true);
    if (d) bindingPressed(d, e.ctrlKey);
    if (screen !== "playing") return;
  }
  keys.add(e.code);
});
window.addEventListener("keyup", (e) => {
  bindingReleased(binds.set(lwjglCode(e), false));
  keys.delete(e.code);
});
// EntityRenderer.updateCameraAndRender: with pauseOnLostFocus (F3+P) the game menu opens once the
// window has been inactive for 500 ms.
window.addEventListener("blur", () => {
  keys.clear();
  if (screen === "playing" && options.pauseOnLostFocus !== false) setTimeout(() => { if (screen === "playing" && !document.hasFocus()) pause(); }, 500);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && screen === "playing" && options.pauseOnLostFocus !== false) pause();
});
document.addEventListener("pointerlockerror", () => { lockFallback = true; });
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement) lockFallback = false;
  // A request made while resuming can complete after the next menu opens.
  if (document.pointerLockElement && document.pointerLockElement === scene?.renderer.domElement && screen !== "playing") {
    document.exitPointerLock();
    return;
  }
  if (!document.pointerLockElement && screen === "playing" && !lockFallback && (document.hasFocus() || options.pauseOnLostFocus !== false))
    pause();
});
window.addEventListener("beforeunload", (event) => {
  if (!active || active.remote || screen === "home") return;
  if (!exiting) save();
  if (exiting || saveFailed) {
    event.preventDefault();
    event.returnValue = true;
  }
});
window.addEventListener(
  "wheel",
  (e) => {
    if (screen === "playing") {
      e.preventDefault();
      selectSlot(survival.inventory.current + (e.deltaY > 0 ? 1 : -1));
    }
  },
  { passive: false },
);
document.querySelectorAll("[data-key]").forEach((b) => {
  // A touch button holds the binding whose default is its key.
  const d = BINDINGS.find((k) => k.defaultKey === lwjglCode(b.dataset.key))?.description;
  b.onpointerdown = (e) => {
    e.preventDefault();
    keys.add(b.dataset.key);
    binds.touch.add(d);
    b.setPointerCapture(e.pointerId);
  };
  b.onpointerup = b.onpointercancel = () => { keys.delete(b.dataset.key); binds.touch.delete(d); };
});
$("#touch-break").onclick = () => clickEdit(false);
$("#touch-place").onclick = () => clickEdit(true);
$("#touch-inventory").onclick = () => inventory();
$("#touch-fly").onclick = () => {
  if (allowsFlight(survival.creative)) { // b101 abilities101
    flying = !flying;
    velocity.y = 0;
  }
};
function setupPointer() {
  const canvas = scene.renderer.domElement;
  // Without pointer lock, the same button aims and mines. Allow a short
  // window to start a drag before treating a stationary press as a hold.
  let drag = null;
  function endDrag() {
    if (!drag) return;
    clearTimeout(drag.timer);
    bindingReleased(binds.set(drag.code, false));
    drag = null;
  }
  window.addEventListener("blur", endDrag);
  canvas.addEventListener("lostpointercapture", e => {
    if (drag?.id === e.pointerId) endDrag();
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    if (screen !== "playing") return;
    // Mouse buttons reach their KeyBinding through the hash as -100 + button (Mouse.getEventButton).
    const d = binds.set(mouseCode(e.button), true);
    if (d === "key.use") {
      useHold.press();
      clickEdit(true); // the key.use path (bindingPressed): C08 waits for the network tick and the client world predicts the use at once (client-prediction.js)
      return;
    }
    if (d === "key.pickItem") {
      pickBlock();
      return;
    }
    if (document.pointerLockElement === canvas) {
      if (d) bindingPressed(d, e.ctrlKey);
      return;
    }
    if (!lockFallback && e.pointerType !== "touch") {
      requestLock();
      return;
    }
    if (drag) return;
    drag = { id: e.pointerId, code: mouseCode(e.button), x: e.clientX, y: e.clientY, distance: 0 };
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType !== "touch" && d === "key.attack") {
      drag.timer = setTimeout(() => {
        drag.timer = null;
        if (screen === "playing" && binds.isDown(d)) bindingPressed(d, e.ctrlKey);
      }, 200);
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    if (drag?.id === e.pointerId) {
      const tap = drag.timer && binds.isDown("key.attack");
      endDrag();
      if (tap && screen === "playing") clickEdit(false);
    } else bindingReleased(binds.set(mouseCode(e.button), false));
  });
  canvas.addEventListener("pointercancel", () => {
    endDrag();
    bindingReleased(binds.set(mouseCode(2), false));
    mineHeld = false;
    mining = null;
  });
  // A use button released outside the canvas still stops eating.
  window.addEventListener("pointerup", (e) => {
    const code = mouseCode(e.button);
    if (binds.binding(code) === "key.use" && binds.isDown("key.use")) bindingReleased(binds.set(code, false));
  });
  window.addEventListener("pointermove", (e) => {
    if (screen !== "playing") return;
    // Gathered until the frame applies it (MouseHelper.mouseXYChange); CSS pixels, y down.
    if (document.pointerLockElement === canvas) {
      mouseDelta.x += e.movementX;
      mouseDelta.y += e.movementY;
    } else if (drag?.id === e.pointerId) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      mouseDelta.x += dx;
      mouseDelta.y += dy;
      drag.distance += Math.abs(dx) + Math.abs(dy);
      if (drag.distance >= 5 && drag.timer) {
        clearTimeout(drag.timer);
        drag.timer = null;
      }
    }
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key !== "Tab" || $("#modal").classList.contains("hidden")) return;
  const focusable = [
    ...$("#modal").querySelectorAll("button,a,input,select"),
  ].filter((el) => el.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0],
    last = focusable.at(-1);
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});
// Minecraft.runTick: MusicTicker.update (music.js) once per 50 ms client tick on every screen, including the title screen,
// except while the game is paused (the single-player game menu, and the credits, GuiWinGame also pausing). Opening the
// game menu pauses the playing streams (SoundHandler.pauseSounds) and closing it resumes them.
let musicTicker = null, musicTime = 0, streamsPaused = false;
function tickMusic(dt) {
  if (!sounds) return;
  const menu = screen === "paused" && lan.paused(true);
  if (menu !== streamsPaused) {
    streamsPaused = menu;
    if (menu) sounds.pauseStreams();
    else sounds.resumeStreams();
  }
  if (menu || (screen === "credits" && lan.paused(true))) return;
  musicTicker ??= new MusicTicker({ play: (event) => sounds.playStream(event), stop: (h) => sounds.stop(h), isPlaying: (h) => sounds.isPlaying(h) });
  for (musicTime += dt; musicTime >= PHYSICS.tick; musicTime -= PHYSICS.tick) {
    musicTicker.update(ambientMusicType({
      credits: screen === "credits", inWorld: screen !== "home" || tripLoading, dimension: world?.dimension ?? 0,
      bossName: bossStatus.name, bossFrames: bossStatus.length, creative: isCreativeMode(!!survival?.creative), allowFlying: allowsFlight(!!survival?.creative),
    }));
    if (screen !== "home") (cartSounds ??= new CartSounds(sounds)).tick(minecarts?.carts ?? [], rider);
    sounds.tick();
    sounds.updateStreams();
  }
}
// GuiIngame's debug screen on every screen but the title: the playing, inventory and menu frames all call it (GuiIngame renders before the screen).
function updateDebugOverlay() {
  // GuiIngame debug screen (debug-overlay.js). Counts that the port has no native source for are sampled four times a second.
  const eyeY = position.y + PHYSICS.eye - motion.ySize, bx = floorD(position.x), by = floorD(eyeY), bz = floorD(position.z), ms = performance.now();
  if (Math.floor(elapsed) !== debugSecond.at) { debugSecond.shown = (scene.chunkUpdates || 0) - debugSecond.updates; debugSecond.updates = scene.chunkUpdates || 0; debugSecond.at = Math.floor(elapsed); }
  if (ms - debugCache.at > 250) {
    const pts = [];
    for (const m of mobs?.entities || []) pts.push([m.x, m.y + 0.9, m.z, 1.5]);
    for (const i of items.items) pts.push([i.x, (i.posY ?? i.y ?? 0) + 0.125, i.z, 0.5]);
    for (const o of xpOrbs.orbs) pts.push([o.x, o.y, o.z, 0.5]);
    for (const c of [...(minecarts?.carts || []), ...boats.carts]) pts.push([c.x, c.posY ?? c.y ?? 0, c.z, 1.5]);
    for (const h of hanging.entities) pts.push([h.x, h.y ?? 0, h.z, 1]);
    const col = columnStats(world, bx >> 4, bz >> 4);
    debugCache = { at: ms, renders: rendererStats(scene, world), entities: entityStats(scene, pts, { thirdPerson: thirdPersonView > 0 }), topSegment: col.topSegment, height: heightValue(world, bx, bz) };
  }
  const loaded = !world.chunkAt || !!world.chunkAt(bx >> 4, bz >> 4), lv = scene.light, biome = world.biomeAt?.(bx, bz)?.name ?? "Unknown";
  const u = guiScale(innerWidth, innerHeight, Number(options.guiScale) || 0);
  debugOverlay.update({
    u, scaledWidth: Math.ceil(innerWidth / u), w: innerWidth, h: innerHeight, mem: readMemory(),
    pie: debugChart ? { list: clientProfiler.results(debugSection) } : null,
    left: {
      fps, chunkUpdates: debugSecond.shown, renders: debugCache.renders, entities: debugCache.entities, particles: scene.effectRenderer.count(),
      chunkCache: world.chunks?.size ?? scene.chunks.size, x: position.x + (world.displayX || 0), z: position.z + (world.displayZ || 0), /* b64 mpend2: the End window's native coordinates */ feetY: position.y, eyeY, yaw: nativeYaw(yaw), onGround: grounded && !flying, height: debugCache.height,
      walkSpeed: shownAbilitySpeeds().walk, flySpeed: shownAbilitySpeeds().fly, // b99 entnbt99: the loaded ability speeds (code-read only)
      light: loaded && by >= 0 && by < 256 ? { topSegment: debugCache.topSegment, biome, block: lv ? lv.blockAt(bx, by, bz) : 0, sky: lv ? lv.skyAt(bx, by, bz) : 15, real: lv ? lv.level(bx, by, bz, 0) : 15 } : null,
    },
  });
}
// F3+B: every rendered entity's native box (debug-keys.js); the view entity only in third person.
function debugHitboxList() {
  const live = (e) => !world.streaming || world.isLoaded(e.x, e.z);
  return collectHitboxes({
    mobs: (mobs?.entities ?? []).filter(live), items: items.items, orbs: xpOrbs.orbs, carts: minecarts?.carts ?? [], boats: boats.carts, hanging: hanging.entities, tnt: primed,
    arrows: arrows.list, balls: [...projectiles.balls, ...(mobs?.potions?.projectiles?.balls ?? [])], rockets: rockets.rockets, fireballs: [...(mobs?.fireballs?.list ?? []), ...(mobs?.skulls?.list ?? [])],
    player: thirdPersonView > 0 ? { x: position.x, y: position.y - motion.ySize, z: position.z } : null,
  });
}
const pausedGui = new TickClock(PHYSICS.tick), statsLoad = new StatsLoad(PHYSICS.tick * 1000); // b102: stats/achievements pause only after the S37 answer
function animate(now) {
  requestAnimationFrame(animate);
  // Max Framerate: Display.sync(getLimitFramerate()) below Unlimited (frame-limit.js).
  if (!frameLimiter.ready(now, limitFramerate({ world: screen !== "home", screen: gui.open, maxFps: options.maxFps ?? 120 }))) return;
  // F1 (GameSettings.hideGUI): GuiIngame is drawn only while a screen is open.
  document.body.classList.toggle("hide-gui", hideGUI && screen === "playing" && !gui.open);
  sidebarFrame();
  const dt = Math.min((now - lastFrame) / 1000, 0.15);
  lastFrame = now;
  if (document.hidden) return;
  elapsed += dt;
  frames++;
  if (elapsed - fpsTime > 1) {
    fps = frames;
    frames = 0;
    fpsTime = elapsed;
  }
  // Minecraft.isGamePaused: the game menu stops the world unless the LAN server is public (lan.js).
  const running = () => screen !== "dead" && !gamePaused({ screen, multiplayer: !!multiplayer, lanPublic: lan.public, guiId: gui.screen?.id, statsLoading: statsLoad.loading(gui.screen?.id, performance.now()), chat: chatOpen, sleeping: bedSleep.sleeping, container: !!containerView, modal: !$("#modal").classList.contains("hidden") }) && !exiting; // screen-pause.js: GuiScreen.doesGuiPauseGame per screen
  { const want = debug && debugChart; if (clientProfiler.enabled !== want) { clientProfiler.clear(); clientProfiler.enabled = want; } clientProfiler.section = ""; clientProfiler.sections.length = 0; clientProfiler.stamps.length = 0; clientProfiler.start("root"); } // Minecraft.runGameLoop: profiler on while Shift+F3
  tickMusic(dt);
  if (running()) {
    accumulator += dt;
    while (accumulator >= PHYSICS.tick && running()) {
      profilerTick(profiler); // MinecraftServer.tick: /debug start takes effect here
      tickCounter++;
      gui.tick(); // Minecraft.runTick: currentScreen.updateScreen (sign editor blink)
      tickProf.start("root");
      tickProf.start("particles");
      updateParticleOptions();
      // --- Block particles (particles.js): Entity.onEntityUpdate's sprint particle uses the
      // pre-move position, last tick's motion and in-water flag, before movementTick moves the
      // player; EffectRenderer.updateEffects then runs after this tick's spawns. ---
      if (motion.sprinting) spawnRunningParticles(scene.particles, world, { x: position.x, y: position.y, z: position.z, mx: velocity.x, mz: velocity.z, sprinting: true, inWater: wasInWater, ySize: motion.ySize }, playerRandom, [position.x, position.y + PHYSICS.eye, position.z]);
      tickProf.endStart("tick");
      world.ringReads = !!world.ringSink; // simulation reads see the ring columns; meshing, light and the window shift do not
      try { movementTick(captureMovementInput(bedSleep.sleeping ? () => false : (d) => binds.isDown(d))); } finally { world.ringReads = false; } // a sleeping player ignores the keys
      tickProf.endStart("bed");
      if (!multiplayer) tickBed(); else { clientSleepTick(bedSleep); updateBedFade(); } // b66 mpsleep: the server decides the wake-ups
      tickProf.endStart("effects");
      scene.effectRenderer.tick(world);
      tickProf.endStart("player");
      // The model stands at posY - yOffset, and posY is lowered by ySize (the sneak drop).
      const lowered = (p, drop) => ({ x: p.x, y: p.y - drop, z: p.z });
      if (!multiplayer) playerBody.tick({ position: lowered(position, motion.ySize), previous: lowered(previous, motion.prevYSize), yaw, pitch, swinging: animation.swingTime < SWING_SECONDS, riding: !!rider.vehicle, motion: { x: velocity.x, y: velocity.y, z: velocity.z, onGround: grounded, frozen: walkFrozen } /* b70 cape */ });
      // EntityRenderer.updateRenderer: the cinematic camera filters advance once per tick.
      mouseLook.tick(options.sensitivity, smoothCamera);
      tickProf.end();
      tickProf.end();
      accumulator -= PHYSICS.tick;
    }
    const t = multiplayer ? Math.min(1, Math.max(0, (performance.now() - (multiplayer.at ?? performance.now())) / 50)) : accumulator / PHYSICS.tick;
    // EntityRenderer.updateCameraAndRender: this frame's mouse movement turns the player while the
    // game has focus (mouse-look.js: sensitivity curve, invertMouse, smoothCamera, +-90 degree pitch).
    if (screen === "playing") {
      const [turnYaw, turnPitch] = mouseLook.frame(mouseDelta.x, -mouseDelta.y, t, { sensitivity: options.sensitivity, invertMouse: options.invertMouse, smoothCamera });
      ({ yaw, pitch } = setAngles({ yaw, pitch }, turnYaw, turnPitch));
    }
    mouseDelta.x = mouseDelta.y = 0;
    scene.camera.position.lerpVectors(previous, position, t);
    // Entity.posY = minY + yOffset - ySize: sneaking lowers the eye by 0.08 (interpolated).
    scene.camera.position.y += PHYSICS.eye - motion.drop(t);
    const pose = animation.frame(dt, {
      item: heldId(),
      yaw, pitch,
      speed: Math.hypot(velocity.x, velocity.z),
      moving: keys.size > 0,
      grounded: grounded && !flying,
      bobbing: options.bobbing,
      // distanceWalkedModified does not advance while sneaking on the ground.
      freezeWalk: walkFrozen,
    });
    // The held wool's colour (stack damage) rides along with the displayed item, and so do the spawn egg's mob and the potion's effects (their render passes, item-passes.js).
    pose.meta = pose.item === WOOL || pose.item === RED_FLOWER || pose.item === DYE || pose.item === ITEM_SPAWN_EGG || pose.item === ITEM_POTION || [2,6,56,58,4,5,7,48,70,71].includes(pose.item) ? survival.held?.damage || 0 : 0;
    const b = pose.bob;
    scene.camera.position.x += b.x * Math.cos(yaw);
    scene.camera.position.z -= b.x * Math.sin(yaw);
    scene.camera.position.y += b.y;
    // EntityRenderer.hurtCameraEffect with the frame's partial tick (damage-fx.js); the roll is a GL angle, which
    // the camera's z rotation shares, so `- hurt` below adds it.
    const hurt = -(hurtCameraRoll({ hurtTime: survival.hurtTime, health: survival.health }, Math.min(1, accumulator / PHYSICS.tick)) * Math.PI) / 180;
    scene.camera.rotation.set(pitch + b.rx, yaw, b.rz - hurt, "YXZ");
    if (bedSleep.sleeping) {
      // EntityRenderer.orientCamera while sleeping: glTranslatef(0, 0.3, 0), glRotatef(bed meta * 90, 0, 1, 0), and the
      // player's yaw/pitch turns cancel against the common ones, then glTranslatef(0, yOffset - 1.62 + 1 = -0.42, 0).
      // The eye is posY + 0.12, just over the lying head, looking level along the bed towards its foot.
      const [hx, hz] = BED_DIR[bedSleep.facing];
      scene.camera.position.set(bedSleep.pos.x, bedSleep.pos.y + SLEEP_EYE_RISE, bedSleep.pos.z);
      scene.camera.rotation.set(0, Math.atan2(hx, hz), 0, "YXZ");
      if (bedEase) {
        const t = Math.min(1, (performance.now() - bedEase.start) / BED_EASE_MS), e = t * t * (3 - 2 * t); // smoothstep
        if (t >= 1) bedEase = null;
        else {
          scene.camera.position.lerpVectors(bedEase.position, scene.camera.position, e);
          scene.camera.quaternion.slerpQuaternions(bedEase.quaternion, scene.camera.quaternion.clone(), e);
        }
      }
    } else bedEase = null;
    animate.pose = pose;
    const dir = new THREE.Vector3();
    scene.camera.getWorldDirection(dir);
    // Mining and picking start at the player's eye in every view.
    const aim = scene.camera.position.clone();
    if (thirdPersonView && !bedSleep.sleeping) {
      // EntityRenderer.orientCamera: back off from the eye, pulled in by the world. A sleeper takes the bed branch instead.
      const cam = thirdPersonCamera(world, aim, yaw, pitch, thirdPersonView);
      scene.camera.position.set(...cam.position);
      scene.camera.rotation.set(cam.rotation.x + (thirdPersonView === 2 ? -b.rx : b.rx), cam.rotation.y, b.rz - hurt, "YXZ");
    }
    target = raycast(
      clientWorld(),
      aim,
      dir,
      survival.creative ? 5 : 4.5,
    );
    eyeRay = { origin: [aim.x, aim.y, aim.z], dir: [dir.x, dir.y, dir.z] };
    mobs.knotBoxOf ??= (k) => aimKnotBox(objectTracker, k, (live) => { const c = live.summoned ? [live.px, live.py, live.pz] : [live.x + 0.5, live.y + 0.5, live.z + 0.5]; return [c[0] - 0.25, c[1], c[2] - 0.25, c[0] + 0.25, c[1] + 0.5, c[2] + 0.25]; }); // Batch 50: a leash knot is aimed through its client copy's box
    aimedEntity = mobs.pick(
      aim,
      dir,
      survival.creative ? 6 : 3,
      target?.distance ?? 6,
    );
    aimedRemoteMob = remoteMobs ? remoteMobs.pick(aim, dir, Math.min(survival.creative ? 6 : 3, target?.distance ?? 6), survival.creative ? 6 : 3) : null; // a server mob's client copy (the attack goes out as C02)
    aimedRemoteVeh = remoteVehicles ? remoteVehicles.pick(aim, dir, survival.creative ? 6 : 3, target?.distance ?? 6, mpRiding || null) : null; // b61
    if (aimedRemoteVeh && aimedRemoteMob) { if (aimedRemoteMob.distance < aimedRemoteVeh.distance) aimedRemoteVeh = null; else aimedRemoteMob = null; }
    aimedRemotePlayer = multiplayer && remotePlayers ? pickPlayer(remotePlayers.entries, aim, dir, Math.min(survival.creative ? 6 : 3, target?.distance ?? 6)) : null; // b63 mppvp: another player's box, nearer than the block and any mob / cart
    if (aimedRemotePlayer && ((aimedRemoteMob && aimedRemoteMob.distance < aimedRemotePlayer.distance) || (aimedRemoteVeh && aimedRemoteVeh.distance < aimedRemotePlayer.distance))) aimedRemotePlayer = null;
    // EntityRenderer.getMouseOver: the nearest entity box (a cart grown by its 0.1 border) wins.
    aimedCart = pickMinecart(minecarts, aim, dir, survival.creative ? 6 : 3, target?.distance ?? 6, rider.vehicle, (c) => aimBox(objectTracker, c, rider.vehicle === c)); // Batch 49: the client copy's box, the live entity answers
    const aimedBoat = pickMinecart(boats, aim, dir, survival.creative ? 6 : 3, target?.distance ?? 6, rider.vehicle, (c) => aimBox(objectTracker, c, rider.vehicle === c));
    if (aimedBoat && (!aimedCart || aimedBoat.distance < aimedCart.distance)) aimedCart = aimedBoat;
    if (aimedCart && aimedEntity && aimedEntity.distance <= aimedCart.distance) aimedCart = null;
    if (aimedCart) aimedEntity = null;
    // EntityRenderer.getMouseOver: a painting or frame (box grown by 0.1) nearer than the block and any mob/cart.
    aimedHanging = pickHanging(hanging, aim, dir, survival.creative ? 6 : 3, target?.distance ?? 6, (e) => aimBox(objectTracker, e));
    if (aimedHanging && ((aimedEntity && aimedEntity.distance <= aimedHanging.distance) || (aimedCart && aimedCart.distance <= aimedHanging.distance))) aimedHanging = null;
    if (aimedHanging) { aimedEntity = null; aimedCart = null; }
    scene.outline.visible = !hideGUI && !!target && !aimedEntity && !aimedCart && !aimedHanging && !aimedRemoteVeh; // drawSelectionBox skips while hideGUI
    if (target) {
      // getSelectedBoundingBoxFromPool after setBlockBoundsBasedOnState (world.js selectionBounds: slabs, stairs, fences, plants, snow,
      // ladders, cactus...; block-sweep-reference.json). The outline is the box grown by 0.002.
      const [x0, y0, z0, x1, y1, z1] = selectionBounds(world, ...target.block);
      scene.outline.scale.set((x1 - x0 + 0.004) / 1.004, (y1 - y0 + 0.004) / 1.004, (z1 - z0 + 0.004) / 1.004);
      scene.outline.position.set(target.block[0] + (x0 + x1) / 2, target.block[1] + (y0 + y1) / 2, target.block[2] + (z0 + z1) / 2);
    }
    $("#mining-meter").classList.toggle("hidden", !mining);
    if (mining) {
      $("#mining-meter").setAttribute(
        "aria-valuenow",
        String(Math.round(meterPercent(mining.progress))),
      );
      $("#mining-meter i").style.width =
        meterPercent(mining.progress) + "%"; // b82 pots82: never NaN or negative at Mining Fatigue V (mining-crack.js)
    }
    if (debug) updateDebugOverlay();
    if (elapsed - lastSave > 5) save();
    scene.effects.crack(mining?.block, mining?.progress);
  } else if (screen === "inventory") {
    pausedGui.run(dt, () => gui.tick()); // a pausing screen (sign, book, command block): updateScreen still runs each client tick
  } else if (screen === "dead") {
    // GuiGameOver does not pause the game. Here only EntityLivingBase.onDeathUpdate and the
    // particles keep ticking (the rest of the world waits on the death screen): at deathTime
    // 20 the client player, still 0.6 x 1.8 (onDeath's setSize runs on the server), goes up
    // in 20 "explode" from posY, which is its eye.
    if (!exiting) accumulator += dt;
    while (accumulator >= PHYSICS.tick) {
      gui.tick(); // GuiGameOver / GuiYesNo updateScreen: the 20-tick button delay counts these client ticks
      { const v = vehicleState(); if (tickDeathRide(v, deathTime)) applyVehicleState(v); } // b97 horse97: ahb.h's unlink of the dead rider, the tick after deathTime 20
      if (deadTickPlan({ multiplayer: !!multiplayer }).worldTick) movementTick(IDLE_INPUT); // b101 spcopy101: GuiGameOver does not pause, so the world, clock, mobs and items tick (the thrown body moves by idle input as before; code-read only)
      survival.hurtTime = Math.max(0, survival.hurtTime - 1);
      { const feet = { x: position.x, y: position.y - motion.ySize, z: position.z }; playerBody.tick({ position: feet, previous: feet, yaw, pitch }); } // limb swing settles; the head and body stay put
      if (++deathTime === 20) burst(scene.fx, "explode", 20, { x: position.x, y: position.y + Math.fround(PHYSICS.eye), z: position.z, width: PHYSICS.width, height: PHYSICS.height }, playerRandom);
      scene.effectRenderer.tick(world);
      accumulator -= PHYSICS.tick;
    }
    // EntityRenderer.hurtCameraEffect: a dead view rolls 40 - 8000 / (deathTime + partial + 200)
    // degrees about the view axis (the same sign convention as the hurt tilt and view bob).
    const roll = (hurtCameraRoll({ hurtTime: survival.hurtTime, health: 0, deathTime }, Math.min(1, accumulator / PHYSICS.tick)) * Math.PI) / 180;
    scene.camera.rotation.z = roll;
    scene.camera.position.lerpVectors(previous, position, Math.min(1, accumulator / PHYSICS.tick)); scene.camera.position.y += PHYSICS.eye - motion.drop(1); // b74: the camera follows the thrown body
  } else if (screen === "home") scene.preview(elapsed);
  if (debug && screen !== "home" && !running()) updateDebugOverlay();
  const partial = Math.min(1, accumulator / PHYSICS.tick);
  // TileEntityMobSpawnerRenderer: the spinning display mob of each spawner within 64 blocks.
  const shown = spawners?.size && screen !== "home" ? spawners.values().filter((sp) => (sp.x + 0.5 - position.x) ** 2 + (sp.y + 0.5 - position.y) ** 2 + (sp.z + 0.5 - position.z) ** 2 < 4096).map((sp) => spawnerDisplayEntity(sp, partial)).filter(Boolean) : [];
  if (remoteVehicles && screen !== "home") for (const c of remoteVehicles.carts.carts) if (c.type === 4 && !c.dead && (c.x - position.x) ** 2 + (c.posY - position.y) ** 2 + (c.z - position.z) ** 2 < 4096) { const d = cartSpawnerDisplayEntity(remoteVehicles.carts, world, c, partial); if (d) shown.push(d); } // b65 mpspawners2: the server's spawner carts (Pig, as natively)
  if (minecarts && screen !== "home") for (const c of vehicleViews(objectTracker, minecarts.carts, (live) => rider.vehicle === live)) if (c.type === 4 && (c.x - position.x) ** 2 + (c.posY - position.y) ** 2 + (c.z - position.z) ** 2 < 4096) { const d = cartSpawnerDisplayEntity(minecarts, world, c, partial); if (d) shown.push(d); }
  const mpLeads = remoteMobs && multiplayer ? leadViews(remoteMobs.list(), multiplayer.id, id => remotePlayers?.entries.get(id)?.last ?? null) : { mobs: [], knots: [] }; // b62: leads of the dedicated world's mobs (multiplayer/remote-leads.js)
  if (mobs) horseGearRenderer?.update(screen === "home" ? [] : [...mobs.gearViews(), ...mpLeads.mobs], { holder: { x: position.x, y: position.y, z: position.z }, camera: position, looked: mobs.gearViewOf(aimedEntity), sneaking: !!motion.sneaking, knots: [...knotViews(objectTracker, mobs.knotList ?? []), ...mpLeads.knots, ...(remoteVehicles?.hanging.knots() ?? [])] }); // Batch 48: the knot copies
  if (mobs) mobRenderer.update([...(world.streaming ? mobs.entities.filter(e=>world.isLoaded(e.x,e.z)) : mobs.entities), ...(remoteMobs && screen !== "home" ? remoteMobs.list() : []), ...shown],dt,partial,180 - yaw * 180 / Math.PI,(e) => remoteMobs?.clientOf(e) ?? mobs.clientPosition(e));
  // Batch 48: drawn from the client copies (object-tracker.js vehicleViews / hangingViews); the boat or cart the client player rides keeps the live entity
  const drawn = (x, z) => !world.streaming || world.isLoaded(x, z), rides = (live) => rider.vehicle === live;
  minecartRenderer?.update(screen === "home" || !minecarts ? [] : vehicleViews(objectTracker, minecarts.carts, rides, drawn), partial, world);
  boatRenderer?.update(screen === "home" ? [] : vehicleViews(objectTracker, boats.carts, rides, drawn), partial, world);
  remoteVehicles?.draw(partial, screen === "home"); // b61
  hangingRenderer?.update(screen === "home" ? [] : hangingViews(objectTracker, hanging.entities, drawn));
  if (screen !== "home") { hitboxes ??= new HitboxRenderer(scene.scene); hitboxes.update(debugHitbox ? debugHitboxList() : null); } // RenderManager.debugBoundingBox
  signRenderer?.update(screen === "home" ? [] : [...signs.tiles.values()], world, position);
  skullRenderer?.update(screen === "home" ? [] : [...SKULLS.tiles.values()], world, position);
  enchantBookRenderer?.update(screen === "home" ? [] : [...enchantBooks.tiles.values()], world, position, partial);
  enchantExtras?.frame(partial);
  beaconRenderer?.update(screen === "home" ? [] : [...beacons.tiles.values()], world, survival.time, partial);
  tntRenderer?.update(screen === "home" ? [] : objectViews(objectTracker, tntRows(), "tnt"), partial);
  redstoneRuntime?.frame(screen === "home" ? 1 : partial);
  remotePistons?.frame(partial); // b66 mppistons: after the local (empty) list, the server's moving blocks
  recordHud.frame(partial);
  if (!multiplayer) applyLocalCape(playerRenderer, spCapeStore, capeTexture); // b72 spcapes: offline cape; the account's cape wins online
  if (!multiplayer && playerRenderer) { playerRenderer.name = PLAYER_NAME; applyLocalSkin(playerRenderer, spSkinStore, skinTexture); } // b73 skins73: offline skin and name (SkullOwner heads, ears); the account's skin wins online
  if (playerRenderer) firstPerson?.setSkin(playerRenderer.base.uniforms.map.value); // b73 skins73: the bare arm wears the body's skin
  playerRenderer?.update(playerBody, partial, {
    // RenderGlobal draws the view entity in first person too while it is sleeping (isPlayerSleeping).
    // The death screen keeps drawing the dying model until onDeathUpdate's setDead at deathTime 20 removes the entity.
    hideCape: options.showCape === false, // b71 mpcapes: the server sets the flag from showCape (single player: the same option)
    visible: (thirdPersonView > 0 || bedSleep.sleeping) && (["playing", "inventory", "paused"].includes(screen) || (screen === "dead" && deathTime < 20)),
    deathTime: screen === "dead" ? deathTime : 0,
    sleeping: bedSleep.sleeping ? { pos: bedSleep.pos, offset: bedSleep.offset, facing: bedSleep.facing } : null,
    swing: animate.pose ? (animate.pose.progress < 1 ? animate.pose.progress : 0) : 0,
    armor: survival?.inventory?.armor ?? [],
    held: heldId(),
    heldDamage: survival.held?.damage || 0,
    heldColor: itemPassColor(survival.held), // b82: a firework star's pass 1 colour too (item-passes.js)
    heldGlint: stackHasEffect(survival.held, ITEMS[survival.held?.id]),
    blocking: !!eating?.block,
    hurt: survival.hurtTime > 0,
    sneak: motion.sneaking,
    riding: !!rider.vehicle || !!mpRiding,
    mountYaw: localMountYaw({ vehicle: rider.vehicle, riding: mpRiding, mobs: remoteMobs }, partial), // b79 riderpose79
    arrowCount: survival.arrowCount,
    arrowEntityId: playerBody.entityId,
    burning: survival.fire > 0,
    fireViewYaw: 180 - yaw * 180 / Math.PI,
    invisible: survival.effects.has(INVISIBILITY),
  });
  if (screen === "inventory") { paperdollFrame(); horsePreviewFrame(); }
  chestRenderer?.update(running() ? accumulator / PHYSICS.tick : 1);
  endPortalRenderer?.update(world, position, scene.camera, PHYSICS.eye, thirdPersonView === 0 && !bedSleep.sleeping ? { pitch, yaw } : null); // b80 renderfx80: bmt texgen from the drawn camera; b81 render81: orientCamera's first-person 0.1 back-off
  if(xpRenderer)xpRenderer.update(objectViews(objectTracker, residentOnly(world,xpOrbs.orbs), "orb"),partial); // ring orbs are not drawn (headless-env.js)
  scene.dropPartial = partial;
  scene.particleView = { yaw, pitch, mirror: thirdPersonView === 2 };
  // EntityRenderer's potion terms (potion-fx.js): Night Vision / Blindness durations, the Nausea warp amount and the player's feet height.
  const potionEffects = screen === "home" ? null : survival?.effects;
  scene.potionView = potionEffects ? { nightVision: potionEffects.get(NIGHT_VISION)?.duration ?? 0, blindness: potionEffects.get(BLINDNESS)?.duration ?? 0, waterBreathing: potionEffects.has(13), respiration: getRespiration(survival.inventory.armor), nausea: potionEffects.has(NAUSEA), warp: portalTimer.amount(partial), feetY: position.y, eyeY: position.y + PHYSICS.eye, creative: isCreativeMode(survival.mode === "creative") /* b105 abilities105: setupFog reads capabilities.isCreativeMode (blt.a(int, float) yw.d) */ } : null;
  scene.setShadows(screen === "home" ? [] : shadowCasters(scene.dropPartial), { x: position.x, y: position.y + PHYSICS.eye, z: position.z });
  // EntityRenderer.getFOVModifier multiplies the field of view by the eased modifier.
  // getFOVModifier: x 60 / 70 while the view block is water (fire-fx.js worldFov).
  const fov = worldFov(options.fov * (bowFovState.prev + (bowFovState.cur - bowFovState.prev) * partial), viewpointBlock(world, scene.camera.position.x, scene.camera.position.y, scene.camera.position.z) === 10);
  if (Math.abs(scene.camera.fov - fov) > 1e-9) {
    scene.camera.fov = fov;
    scene.camera.updateProjectionMatrix();
  }
  // The title and world screens cover the view; a paused world still draws behind its menu.
  clientProfiler.start("render");
  remotePlayers?.frame();
  if (screen !== "home") scene.render(elapsed, dt);
  clientProfiler.end();
  clientProfiler.end();
  if (firstPerson && animate.pose)
    firstPerson.render(animate.pose, {
      // EntityRenderer.renderHand: first person only, and never while the player is sleeping.
      visible: thirdPersonView === 0 && !bedSleep.sleeping && !hideGUI && ["playing", "inventory", "paused"].includes(screen),
      light: scene.brightness(...heldLightCell(position, PHYSICS.eye, motion.drop(1))), // ItemRenderer: the player's tick posX/Y/Z, not the interpolated camera (held-light.js)
      view: scene.camera,
      time: elapsed,
      eating: eating && !eating.bow && !eating.block ? Math.max(0,eating.ticks-accumulator/PHYSICS.tick) : null,
      // The bow's icon follows the whole ticks of draw; its pull uses the ticks - 1 + partial.
      bow: eating?.bow ? { stage: bowStage(eating.ticks), draw: eating.ticks - 1 + partial } : null,
      blocking: !!eating?.block, // ItemRenderer: a sword in use (EnumAction.block)
      glint: stackHasEffect(survival.held, ITEMS[survival.held?.id]),
      color: itemPassColor(survival.held),
      map: survival.held?.id === ITEM_FILLED_MAP ? { data: mapStore.get(survival.held.damage | 0) } : null, // ItemRenderer's map branch
      pitchDeg: -pitch / (Math.PI / 180),
    });
  // ItemRenderer.renderOverlays (fire-fx.js, screen-overlays.js): fire, the inside-of-block darkening and the water tint, over the hand.
  if (screenOverlays && screen !== "home" && ["playing", "inventory", "paused"].includes(screen)) {
    const eye = playerEye(), posY = position.y + PHYSICS.eye, inside = clientInsideOpaque(insideOpaqueBlock, world, position.x, posY, position.z, 0.6, bedSleep.sleeping);
    screenOverlays.render({
      burning: survival.fire > 0, thirdPerson: thirdPersonView, sleeping: bedSleep.sleeping, inWater: clientEyeInWater(), viewInWater: viewpointBlock(world, scene.camera.position.x, scene.camera.position.y, scene.camera.position.z) === 10,
      insideBlock: inside ? insideOverlayBlock((x, y, z) => world.get(x, y, z), position.x, posY, position.z, 0.6, 1.8) : 0,
      brightness: playerBrightness((x, y, z) => scene.light.level(x, y, z, scene.subtracted), BRIGHTNESS, position.x, position.y, position.z, 1.8, !!scene.light),
      yawDeg: eye.yaw, pitchDeg: eye.pitch, tick: elapsed * 20, aspect: innerWidth / innerHeight,
    });
  }
  // GuiIngame.renderVignette (vignette.js): fancy graphics only, with the HUD (not under F1), smoothed brightness of the player's cell.
  if (screenOverlays && ["playing", "inventory", "paused"].includes(screen) && !document.body.classList.contains("hide-gui"))
    screenOverlays.renderVignette(options.graphics !== false, playerBrightness((x, y, z) => scene.light.level(x, y, z, scene.subtracted), BRIGHTNESS, position.x, position.y, position.z, 1.8, !!scene.light));
  if (screen !== "home") scene.endFrame(); // post shaders / anaglyph merge, after the hand
}
// Entities that cast a shadow, as Java positions: an item's posY is 0.125
// above its box (yOffset); items, orbs and mobs are interpolated like their
// renderers, with `pos` the tick position for the shadow's distance test.
function shadowCasters(partial) {
  const list = [], lerp = (a, b) => a + (b - a) * partial;
  for (const e of objectViews(objectTracker, items.items, "item"))
    if (e.stack) list.push({ ...SHADOWS.item, x: lerp(e.px, e.x), y: lerp(e.py, e.y) + 0.125, z: lerp(e.pz, e.z), pos: { x: e.x, y: e.y + 0.125, z: e.z }, height: 0.25 });
  // RenderTNTPrimed: shadowSize 0.5 under the box (posY is its centre).
  for (const e of objectViews(objectTracker, tntRows(), "tnt")) list.push({ ...SHADOWS.tnt, x: lerp(e.px, e.x), y: lerp(e.py, e.y) + TNT_Y_OFFSET, z: lerp(e.pz, e.z), pos: { x: e.x, y: e.y + TNT_Y_OFFSET, z: e.z }, height: TNT_SIZE });
  for (const o of objectViews(objectTracker, xpOrbs.orbs, "orb")) list.push({ ...SHADOWS.orb, x: lerp(o.px, o.x), y: lerp(o.py, o.y) + 0.25, z: lerp(o.pz, o.z), pos: { x: o.x, y: o.posY, z: o.z }, height: 0.5 });
  // The local player casts a shadow only when it is on screen.
  // A sleeper is rendered in first person too (RenderGlobal), so its shadow draws at the bed position in every view.
  if (bedSleep.sleeping && !survival.effects.has(INVISIBILITY)) list.push(sleeperShadowCaster(bedSleep.pos, SHADOWS.player));
  else if (thirdPersonView > 0 && !survival.effects.has(INVISIBILITY)) list.push(playerShadowCaster(position, previous, partial, SHADOWS.player, motion.prevYSize, motion.ySize));
  // RenderBoat: shadowSize 0.5; getShadowSize is 0, so `height` 0 keeps the cast at the boat's posY.
  for (const b of vehicleViews(objectTracker, boats.carts, (live) => rider.vehicle === live, (x, z) => !world.streaming || world.isLoaded(x, z))) list.push({ ...SHADOWS.boat, x: lerp(b.px, b.x), y: lerp(b.py, b.posY), z: lerp(b.pz, b.z), pos: { x: b.x, y: b.posY, z: b.z }, height: 0 });
  // RenderMinecart: shadowSize 0.5, EntityMinecart.getShadowSize 0 (the same cast as the boat's, from the copy view).
  if (minecarts) for (const c of vehicleViews(objectTracker, minecarts.carts, (live) => rider.vehicle === live, (x, z) => !world.streaming || world.isLoaded(x, z))) list.push({ ...SHADOWS.minecart, x: lerp(c.px, c.x), y: lerp(c.py, c.posY), z: lerp(c.pz, c.z), pos: { x: c.x, y: c.posY, z: c.z }, height: 0 });
  // b71 RenderFallingBlock: shadowSize 0.5, getShadowSize 0 (cast from posY = box bottom + 0.49, height 0).
  for (const e of objectViews(objectTracker, falling?.entities ?? [], "falling")) list.push({ ...SHADOWS.falling_block, x: lerp(e.px, e.x), y: lerp(e.py, e.y) + 0.49, z: lerp(e.pz, e.z), pos: { x: e.x, y: e.y + 0.49, z: e.z }, height: 0 });
  // b90 mpobjects90: the multiplayer client's falling-block copies cast the same shadow (their rows hold the box bottom, as the single-player entities).
  for (const e of remoteDispense?.falling ?? []) list.push({ ...SHADOWS.falling_block, x: lerp(e.px, e.x), y: lerp(e.py, e.y) + 0.49, z: lerp(e.pz, e.z), pos: { x: e.x, y: e.y + 0.49, z: e.z }, height: 0 });
  // b91 mpobjects91: the multiplayer client's boat and cart copies (RenderBoat / RenderMinecart shadowSize 0.5, getShadowSize 0); remote orbs already come through xpOrbs.orbs above.
  if (remoteVehicles) list.push(...vehicleShadowCasters(remoteVehicles.boats.carts, SHADOWS.boat, partial), ...vehicleShadowCasters(remoteVehicles.carts.carts, SHADOWS.minecart, partial));
  for (const e of mobs?.entities ?? []) {
    const child = e.growingAge < 0;
    // RendererLivingEntity passes Render.doRenderShadowAndFire no shadow for an invisible mob.
    if (SHADOWS[e.type] && !isInvisible(e)) { const c = mobs.clientPosition(e) ?? e; list.push({ ...SHADOWS[e.type], x: lerp(c.px, c.x), y: lerp(c.py, c.y), z: lerp(c.pz, c.z), pos: e, height: isSlimeLike(e) ? slimeHeight(e.size) : ENTITY_TYPES[e.type].height * (child ? 0.5 : 1), child }); } // b71: a slime's height is 0.6 * size
  }
  return list;
}
async function boot(){try {
  try { await acquireWorldWriter(); worldWriterAvailable = true; }
  catch { worldWriterAvailable = false; } // another local-save owner must not prevent multiplayer-only tabs
  // Read the shelf under ownership: another tab may have finished a save while
  // this page was starting up, before the browser granted its lock.
  if (worldWriterAvailable) {
    try {const shelf=JSON.parse(localStorage.getItem(storageKey)||'[]');worlds=Array.isArray(shelf)?shelf:[];}catch{worlds=[];}
    try { worlds = await readWorldShelf(worlds); } catch (e) { worlds = []; worldsError = String(e?.message ?? e); }
  } else worlds = [];
  scene = new VoxelScene($("#viewport"), { useDefaultAtlas: !options.resourcePacks?.length });
  if (meshWorkersEnabled()) scene.setMeshPool(new MeshPool()); // column meshes in workers; ?meshWorkers=0 keeps them on the page thread
  scene.post.anaglyph = () => !!options.anaglyph; // GameSettings.anaglyph (options.txt anaglyph3d)
  scene.weather = weather;
  projectiles.useEffects(scene.effectRenderer);
  projectiles.spawner = scene.fx;
  projectiles.clientParticles = true; // impacts are the client copies' (object-tracker.js)
  arrows.fx = null; // the crit trail, bubbles and splash of an arrow are drawn by its client copy
  bindObjectTracker();
  await scene.textures.ready;
  xpRenderer=new ExperienceRenderer(scene.scene,scene);
  sounds = new SoundBank(
    () => options,
    // SoundManager.setListener (probed): the player's posY (the eye, lowered by ySize while sneaking) interpolated by the partial tick, and the look.
    () => {
      const t = Math.min(1, accumulator / PHYSICS.tick);
      return {
        x: previous.x + (position.x - previous.x) * t,
        y: previous.y + (position.y - previous.y) * t + PHYSICS.eye - motion.drop(t),
        z: previous.z + (position.z - previous.z) * t,
        yaw, pitch, inWorld: screen !== "home",
        feet: { x: position.x, y: position.y, z: position.z }, // the server's position of the player, for the S29 range (sound-origin.js)
      };
    },
  );
  firstPerson = new FirstPerson(scene.renderer, scene.textures.texture, scene.lighting);
  screenOverlays = new ScreenOverlays(scene.renderer, scene.textures.texture);
  mobRenderer = new MobRenderer(scene.scene, scene);
  horseGearRenderer = new HorseGearRenderer(scene.scene);
  playerRenderer = new PlayerRenderer(scene.scene, scene, scene.textures.texture);
  skinBook.add({ skinOf: (lower) => (playerRenderer?.hasSkin && playerRenderer.name?.toLowerCase() === lower ? playerRenderer.base.uniforms.map.value : null) }); // b71: the signed-in player's own skin for SkullOwner heads
  chestRenderer = new ChestRenderer(scene.scene, scene);
  endPortalRenderer = new EndPortalRenderer(scene.scene, scene);
  beaconRenderer = new BeaconRenderer(scene.scene);
  tntRenderer = new TntRenderer(scene.scene, scene);
  minecartRenderer = new MinecartRenderer(scene.scene, scene, null);
  boatRenderer = new BoatRenderer(scene.scene, scene, boats);
  hangingRenderer = new HangingRenderer(scene.scene, scene);
  signRenderer = new SignRenderer(scene.scene, scene);
  skullRenderer = new SkullRenderer(scene.scene, scene);
  enchantBookRenderer = new EnchantingBookRenderer(scene.scene, scene);
  document.addEventListener("pointerdown", () => sounds.unlock(), {
    once: true,
  });
  world = new World("Overworld");
  scene.setWorld(world);
  scene.camera.fov = options.fov;
  scene.camera.updateProjectionMatrix();
  scene.setDistance(renderDistanceBlocks(options.distance));
  scene.setGamma(Number(options.gamma) || 0);
  scene.setRenderSettings(options);
  updateParticleOptions();
  setupPointer();
  // Development-only handle for browser checks; Vite strips it from builds.
  if (import.meta.env.DEV)
    window.__mc = { scene, dims, travel: (d) => dims.travel(d), get editActions() { return structuredClone(editActionLog); }, get survival() { return survival; }, get world() { return world; }, get streamStorage() { return streamStorage; }, get containerResidency() { return containerResidency; }, position, velocity, motion, get flying() { return flying; }, get grounded() { return grounded; }, look(p, y) { pitch = p; yaw = y; }, view(n) { thirdPersonView = n; }, playerBody, teleport(x, y, z) { position.set(x, y, z); mobs?.ai?.player?.setLocation?.(position); }, items, projectiles, arrows, eyes, rockets, get objectTracker() { return objectTracker; }, get mobs() { return mobs; }, get rider() { return rider; }, get minecarts() { return minecarts; }, get boats() { return boats; }, get hanging() { return hanging; }, get aimedHanging() { return aimedHanging; }, fishing, get target() { return target; }, get redstone() { return redstoneRuntime; }, get spawners() { return spawners; }, get aimedCart() { return aimedCart; }, save, breakBlock, get weather() { return weather; }, commands, chatUi, get chatOpen() { return chatOpen; }, get commandHost() { return commandHost; }, openChat, closeChat, get fire() { return fire; }, get trees() { return trees; }, get plants() { return plants; }, get falling() { return falling; }, get primed() { return primed; }, get xpOrbs() { return xpOrbs; }, get experience() { return experience; }, get sounds() { return sounds; }, explodeAt, lightTnt, useBed, get bedSleep() { return bedSleep; }, get playerRenderer() { return playerRenderer; } };
  if (import.meta.env.DEV) Object.defineProperty(window.__mc, 'multiplayer', { get: () => multiplayer });
  scene.preview(0);
  // The title screen's splash texts (assets/minecraft/texts/splashes.txt).
  menuContext.splashes = await fetch("/media/1.7.10/texts/splashes.txt").then((r) => (r.ok ? r.text() : "")).catch(() => "");
  gui.show(menus.mainMenu());
  renderHotbar();
  bindActions();
  $("#loading").classList.add("hidden");
  requestAnimationFrame(animate);
} catch (e) {
  $("#loading").innerHTML =
    `<div class="loading-cube">${cube}</div><h2>Couldn’t load the world.</h2><p>Try reloading in a current browser with WebGL enabled.</p><small>${esc(e.message)}</small>`;
}
}
boot();
