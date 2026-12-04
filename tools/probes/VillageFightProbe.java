import java.lang.reflect.Field;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;

// Batch 28 village3. A village fight on the unchanged classes in the VillageLiveProbe double, every mob ticked each game tick (Entity.onUpdate, sa.h): two
// EntityVillagers (yv: their whole task list, EntityAIAvoidEntity flee, MoveIndoors, village refresh), zombies (yq: AttackOnCollide on villagers, the
// player target, HurtByTarget), skeletons (yl, ticked but never given a target: they stand far from the player; their arrows would be new entities the
// double never ticks) and a real EntityIronGolem (wt: AttackOnCollide, DefendVillage, HurtByTarget, nearest monster). The player is a real EntityPlayer (P,
// 1000 health, yOffset 0 as EntityPlayerMP, never ticked) that a script moves and whose hits are scripted. The world updates the collection (wc.a()),
// then the entities in list order. Entities (index): 0, 1 villagers; 2, 3 zombies; 4 golem; 5, 6 skeletons; 7 player.
// (Batch 31: the player index is the mob count, 7 in the original records.) A script op is "tick op ...":
//   hit victim attacker amount kind   victim.attackEntityFrom(DamageSource, amount): kind mob (causeMobDamage), arrow (causeArrowDamage, attacker as shooter), player (causePlayerDamage)
//   walk idx dx dz                    from this tick on the entity's position moves by (dx, dz) before each tick (0 0 stops)
//   move idx x z                      teleport
//   rename name                       the player's name (reputation key); default "probe"
// Output per record: each tick's rows [per ticked entity: x, y, z, health, attack target index, revenge target index, its Random draws], the village aggressor list
// [entity index, tick], the reputation of every name, and the hit results.
// (Batch 32: names b32-*. Entity.rand is a SeedRandom (see SeedRandom.java), so an arrow's heading draws and the onSpawnWithEgg draws of a converted
// or reinforcement zombie are reproducible: each record lists them with their seed, and the zombies are ticked like any mob. The record fields
// `blocks` ([x0,y0,z0,x1,y1,z1,id,meta] fills), `water` (real water physics), `light` (World.getBlockLightValue) and `reinforce` (the zombies'
// spawnReinforcements base) describe the arena.)
public class VillageFightProbe {
  static String num(double v) { return Double.toString(v); }
  static Object field(Object o, String n) throws Exception { return MobMoveProbe.field(o.getClass(), n).get(o); }
  static void at(sa e, double x, double y, double z) throws Exception { MobMoveProbe.method(sa.class, "b", double.class, double.class, double.class).invoke(e, x, y, z); }
  // EntityLivingBase.onUpdate sends an equipment packet through (WorldServer) when a slot differs from its previous one; the double has no WorldServer, so previousEquipment follows each swap.
  // The rest of that block (sv.h bytecode): the previous stack's attribute modifiers come off the attribute map (sv.d), the new one's go on, and previousEquipment follows; so a zombie that
  // spawned with a sword hits with the sword's damage.
  static void equipSync(sv e, int slot) throws Exception {
    add[] prev = (add[]) MobMoveProbe.field(sv.class, "g").get(e); add cur = e.q(slot);
    if (add.b(prev[slot], cur)) return;
    tl map = (tl) MobMoveProbe.field(sv.class, "d").get(e);
    if (prev[slot] != null) map.a(prev[slot].D());
    if (cur != null) map.b(cur.D());
    prev[slot] = cur == null ? null : cur.m();
  }
  // Batch 36: setCurrentItemOrArmor(0) only; EntityLivingBase.onUpdate's equipment block (equipSync, run before each update below) takes the old stack's attribute modifiers off and the new one's on.
  static void held(sv e, add stack) throws Exception { e.c(0, stack); }
  // World.updateEntityWithOptionalForce: onUpdate, or updateRidden (onUpdate plus the mount's seat) for an entity that rides, then its rider's update right after.
  static final java.util.Set<sa> ghosts = new java.util.HashSet<>();
  static void update(sa e) throws Exception {
    if (e instanceof sv) for (int slot = 0; slot < 5; slot++) equipSync((sv) e, slot);
    if (e.m != null) e.ab(); else e.h();
    if (e.l != null) {
      if (e.l.K || e.l.m != e) { e.l.m = null; e.l = null; }
      else if (!ghosts.contains(e.l)) { e.l.aa++; update(e.l); } // a rider the world refused (not added to a chunk) is never ticked: World.updateEntityWithOptionalForce needs addedToChunk
    }
  }
  static double[] bx(azt b) throws Exception { return new double[] {b.a, b.b, b.c, b.d, b.e, b.f}; }
  static String searchJson() {
    StringBuilder b = new StringBuilder("[");
    for (long[] r : VillagerProbe.World.searches) b.append(b.length() > 1 ? "," : "").append("[").append(r[0]).append(",").append(r[1]).append(",").append(r[2]).append("]");
    long total = 0, worst = 0; for (long ns : VillagerProbe.World.searchNanos) { total += ns; worst = Math.max(worst, ns); }
    long points = 0, most = 0; for (long[] r : VillagerProbe.World.searches) { points += r[1]; most = Math.max(most, r[1]); }
    System.err.println("searches " + VillagerProbe.World.searches.size() + " points " + points + " max " + most + " native ms total " + total / 1e6 + " worst " + worst / 1e6);
    return b.append("]").toString();
  }
  static boolean b35or36(String name) { return name.startsWith("b35-") || b36up(name); }
  static boolean b36up(String name) { return name.startsWith("b36-") || b37up(name); }
  static boolean b37up(String name) { return name.startsWith("b37-") || name.startsWith("b85-") || name.startsWith("b86-") || b38up(name); }
  static boolean b98up(String name) { return name.startsWith("b98-") || name.startsWith("b99-") || name.startsWith("b100-"); } // batch 99: b99-* records (mobrec99) use the b98 layout; their villager rows also end with [rotationYaw, renderYawOffset, rotationYawHead, rotationPitch]
  static boolean b38up(String name) { return name.startsWith("b38-") || name.startsWith("b39-") || name.startsWith("b41-") || name.startsWith("b86-") || name.startsWith("b87-") || name.startsWith("b90-") || name.startsWith("b107-") || name.startsWith("b108-") || name.startsWith("b109-") || b98up(name); } // batch 98: b98-* (mobrec98: villagers); batch 87: b87-; batch 90: b90-* too (mobrec87: pigmen, baby and villager zombie kills); batch 86: b86-* too (the pigman fight); batch 39: b39-* records use the b38 legacy-row layout
  // batch 98: [growingAge, isMating (br), isPlaying (bs), has customer (bt), timeUntilReset (bv), needsInitilization (bw), riches (bx), offers, uses of each offer, max uses of each offer, Regeneration duration left, randomTickDivider (bq)]
  static String villagerState(yv v) throws Exception {
    StringBuilder b = new StringBuilder("[").append(v.d()).append(",").append(MobMoveProbe.field(yv.class, "br").getBoolean(v) ? 1 : 0).append(",").append(MobMoveProbe.field(yv.class, "bs").getBoolean(v) ? 1 : 0)
      .append(",").append(MobMoveProbe.field(yv.class, "bt").get(v) != null ? 1 : 0).append(",").append(MobMoveProbe.field(yv.class, "bv").getInt(v)).append(",").append(MobMoveProbe.field(yv.class, "bw").getBoolean(v) ? 1 : 0)
      .append(",").append(MobMoveProbe.field(yv.class, "bx").getInt(v));
    ago list = (ago) MobMoveProbe.field(yv.class, "bu").get(v);
    b.append(",").append(list == null ? -1 : list.size());
    StringBuilder uses = new StringBuilder("["), max = new StringBuilder("[");
    if (list != null) for (int i = 0; i < list.size(); i++) {
      agn r = (agn) list.get(i);
      uses.append(i > 0 ? "," : "").append(MobMoveProbe.field(agn.class, "d").getInt(r)); max.append(i > 0 ? "," : "").append(MobMoveProbe.field(agn.class, "e").getInt(r));
    }
    rw regen = v.b(rv.a[10]);
    b.append(",").append(uses).append("],").append(max).append("],").append(regen == null ? 0 : regen.b()).append(",").append(MobMoveProbe.field(yv.class, "bq").getInt(v)).append("]");
    return b.toString();
  }
  static String pname(yz p) { return p instanceof P ? ((P) p).n : ((ServerPlayerProbe.PM) p).n; }
  static String q(String s) { return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"") + "\""; }

  public static class Log extends Random {
    List<String> log = new ArrayList<>();
    boolean armed = false; // batch 100: the `rose k on|off` script op: nextInt(8000) answers 0 (EntityAILookAtVillager's 1 in 8000 roll), the stream still advances as natively
    Log(long seed) { super(seed); }
    public int nextInt(int bound) { int r = super.nextInt(bound); if (armed && bound == 8000) r = 0; log.add("i" + bound + (SeedRandom.TRACE ? SeedRandom.where() : "")); return r; }
    public float nextFloat() { float r = super.nextFloat(); log.add("f" + (SeedRandom.TRACE ? SeedRandom.where() : "")); return r; }
    public double nextGaussian() { double r = super.nextGaussian(); log.add("g"); return r; }
    public boolean nextBoolean() { boolean r = super.nextBoolean(); log.add("b"); return r; } // batch 31: the zombie's onKillEntity roll on Normal
  }
  public static class P extends yz {
    String n;
    P(ahb world, String n) { super(world, new com.mojang.authlib.GameProfile(java.util.UUID.nameUUIDFromBytes(n.getBytes()), n)); this.n = n; }
    public void a(fj message) {}
    public boolean a(int level, String command) { return false; }
    public r f_() { return null; }
    public String b_() { return n; }
    public float g() { return 1.62f; } // EntityPlayerMP.getEyeHeight (mw.g, bytecode-read): the server player's eye over its feet (yOffset 0)
  }
  // Index of an entity in the record: the mobs, the player (types.length), then the zombies spawned during the fight in spawn order.
  static List<sv> mobsForIndex = new ArrayList<>();
  static int index(Object[] ents, List<yq> extra, Object e) {
    for (int k = 0; k < ents.length; k++) if (ents[k] == e) return k;
    for (int k = 0; k < extra.size(); k++) if (extra.get(k) == e) return ents.length + k;
    for (int k = 0; k < mobsForIndex.size(); k++) if (mobsForIndex.get(k) == e) return ents.length + extra.size() + k; // batch 37: spiders and skeletons spawned during the fight follow the zombies
    return -1;
  }
  static String draws(List<String> log) {
    StringBuilder s = new StringBuilder();
    for (String d : log) s.append(s.length() > 0 ? "," : "").append("\"").append(d).append("\"");
    return s.toString();
  }

  // batch 35: `follow` > 0 sets every zombie's generic.followRange base value (yj.b): the live value after EntityZombie.onSpawnWithEgg's "Random zombie-spawn bonus" (operation 2, d0 = nextDouble * 1.5 * local difficulty, kept when above 1) reaches (40 + bonus) * (1 + d0), up to about 130 on Hard
  static void base(yq z) throws Exception { if (reinforce > 0) ((ti) z.a((th) MobMoveProbe.field(yq.class, "bp").get(null))).a(reinforce); if (follow > 0) ((ti) z.a(yj.b)).a(follow); }
  static double follow = 0;
  static double local = 0; // batch 37: World.func_147462_b (regional difficulty) the double answers, record field `local`
  static int[][] blocks = {}; static boolean water = false; static int light = 15; static double reinforce = 0; // batch 32 arena (reset after each scenario)
  static int bright = 15; static int[][] patches = {}; // batch 38: light level of World.getLightBrightness (everywhere, then [x0, z0, x1, z1, level] columns)
  static int[][] unloadedChunks = {}; // batch 34: [chunkX, chunkZ] pairs the ChunkProviderServer model has not loaded
  static int eggTimer = 6000; // batch 36: chickens' timeUntilNextEgg (the constructor's nextInt(6000) + 6000 is out of reach of any record)
  static int difficulty = 2; // batch 30: rd ordinal (0 Peaceful .. 3 Hard) the next scenarios run on
  static final String DEFAULT_TYPES = "VVZZGKK";
  static void scenario(String name, long seed, int ticks, double[][] pos, String[] script) throws Exception { scenario(name, seed, ticks, DEFAULT_TYPES, pos, script); }
  // Batch 31: `types` is one letter per mob (V villager, Z zombie, z zombie with CanBreakDoors, G iron golem, K skeleton with an empty hand,
  // B skeleton holding a bow); the player follows the last mob. A record with a bow skeleton, a villager that may convert or an equip op also
  // carries the spawned arrows (`shots`: their initial state, which natively comes from an unseedable Random) and per tick the arrows' rows.
  static void scenario(String name, long seed, int ticks, String types, double[][] pos, String[] script) throws Exception {
    int n = types.length();
    if (System.getenv("VF_ONLY") != null && !name.equals(System.getenv("VF_ONLY"))) return; // development aid: run one record
    if (System.getenv("VF_PREFIX") != null && !name.startsWith(System.getenv("VF_PREFIX"))) return; // development aid: run the records of one batch
    MobMoveProbe.set(VillageLiveProbe.world, "r", rd.values()[difficulty]);
    wc c = VillageLiveProbe.newCollection(seed);
    VillageLiveProbe.W.players.clear();
    VillageLiveProbe.W.day = false;
    if (b98up(name)) { // batch 98: EntityVillager.addDefaultEquipmentAndRecipies shuffles with Collections.shuffle(list) (the shared static Random): reseeded per record, as VillagerTradeLiveProbe does
      Field shuffle = java.util.Collections.class.getDeclaredField("r"); shuffle.setAccessible(true);
      Random shared = (Random) shuffle.get(null);
      if (shared == null) { shared = new Random(0); shuffle.set(null, shared); }
      shared.setSeed(987654321L + seed * 7919L);
    }
    VillageLiveProbe.door(50, 0, 50, 0);
    VillageLiveProbe.W.roofs.add(new int[] {40, 0, 49, 100});
    for (int[] b : blocks) for (int x = b[0]; x <= b[3]; x++) for (int y = b[1]; y <= b[4]; y++) for (int z = b[2]; z <= b[5]; z++) VillageLiveProbe.put(x, y, z, b[6], b[7]);
    VillagerProbe.World.light = light; MobMoveProbe.ProbeWorld.water = water;
    VillagerProbe.World.brightLevel = bright; VillagerProbe.World.brightPatches = patches; VillagerProbe.World.vulnerable = b38up(name); // batch 38
    // batch 34: b34-* records read blocks through the real ChunkCache (VF_CACHE_ALL=1 runs the older ones that way too, to see which of them depend on it) and may leave chunks unloaded
    boolean cache = name.startsWith("b34-") || b35or36(name) || System.getenv("VF_CACHE_ALL") != null;
    VillagerProbe.World.chunkCache = cache; VillagerProbe.World.unloaded.clear();
    for (int[] u : unloadedChunks) VillagerProbe.World.unloaded.add(VillagerProbe.World.chunkKey(u[0], u[1]));
    for (int t = 0; t < 5; t++) { if (t % 60 == 0) c.a(52, 0, 52); c.a(); }
    ahb w = VillageLiveProbe.world;
    yz player = name.startsWith("b41-") ? ServerPlayerProbe.make(w, "probe") : new P(w, "probe"); // batch 41: a real EntityPlayerMP (ServerPlayerProbe)
    Object[] ents = new Object[n + 1];
    for (int i = 0; i < n; i++) {
      switch (types.charAt(i)) {
        case 'V': ents[i] = VillagerProbe.villager((VillageLiveProbe.W) w, i % 5, 0, 0, i + 1); break;
        case 'Z': { yq z = new yq(w); base(z); ents[i] = z; break; }
        case 'z': { yq z = new yq(w); dh tag = new dh(); tag.a("CanBreakDoors", true); z.a(tag); base(z); ents[i] = z; break; }
        case 'G': ents[i] = new wt(w); break;
        case 'K': ents[i] = new yl(w); break;
        case 'X': ents[i] = new xz(w); break; // batch 108 (spcopy108): EntityCreeper
        case 'C': { wg hen = new wg(w); hen.bu = eggTimer; ents[i] = hen; break; }
        case 'B': { yl k = new yl(w); held(k, ArmorEnchantmentProbe.make(261, 0, ArmorEnchantmentProbe.ench())); ents[i] = k; break; }
        case 'S': ents[i] = new yn(w); break; // batch 38: EntitySpider, EntityCaveSpider (T), EntityPigZombie (P): the legacy EntityCreature AI, built bare (no onSpawnWithEgg)
        case 'T': ents[i] = new xy(w); break;
        case 'P': ents[i] = new yh(w); break;
        default: throw new RuntimeException(types);
      }
    }
    ents[n] = player;
    // EntityZombie.applyEntityAttributes draws the spawnReinforcements base (nextDouble * 0.1) from the constructor's Entity.rand: with Entity seeded it is part of the record.
    StringBuilder bases = new StringBuilder("[");
    for (int i = 0; i < n; i++) bases.append(i > 0 ? "," : "").append(ents[i] instanceof yq ? num(((ti) ((yq) ents[i]).a((th) MobMoveProbe.field(yq.class, "bp").get(null))).e()) : "null");
    bases.append("]");
    VillagerProbe.World.immediateZombies = (name.startsWith("b33-") || name.startsWith("b34-") || b35or36(name));
    boolean extras = name.startsWith("b31-") || name.startsWith("b32-") || name.startsWith("b33-") || name.startsWith("b34-") || b35or36(name); // rows then end with the arrows, and the record lists the shots and conversions
    VillagerProbe.World.spawned.clear();
    SeedRandom.next = 1000000L + seed * 1000; // the first Entity built from here on (an arrow, a converted or reinforcement zombie) gets this seed
    List<yq> extraZombies = new ArrayList<>(); List<String> zombieRecs = new ArrayList<>();
    List<wg> extraChickens = new ArrayList<>(); List<String> chickenRecs = new ArrayList<>(), spawnRecs = new ArrayList<>(); // batch 36
    VillagerProbe.World.immediateChickens = b36up(name);
    VillagerProbe.World.immediateMobs = b37up(name);
    VillagerProbe.World.localDiff = (float) local;
    List<String> lootRecs = new ArrayList<>();
    List<sv> extraMobs = mobsForIndex = new ArrayList<>(); List<String> mobRecs = new ArrayList<>(); // batch 37: spiders and skeletons the spawn ops built (a spider jockey's skeleton)
    Log[] logs = new Log[ents.length];
    for (int i = 0; i < ents.length; i++) {
      sa e = (sa) ents[i];
      for (String fn : new String[] {"y", "aO", "aM", "aN", "aP"}) MobMoveProbe.set(e, fn, 0f);
      logs[i] = new Log(seed * 10 + i);
      MobMoveProbe.set(e, "Z", logs[i]);
      at(e, pos[i][0], pos[i].length > 2 ? pos[i][2] : 0, pos[i][1]); // batch 33: an optional third element is the start height (a raised platform)
      MobMoveProbe.set(e, "D", true);
      VillagerProbe.World.entities.add(e);
    }
    player.a(yj.a).a(1000.0);
    player.g(1000.0f);
    MobMoveProbe.set(player, "L", 0f);
    at(player, pos[n][0], pos[n].length > 2 ? pos[n][2] : 0, pos[n][1]); // yOffset 0 as EntityPlayerMP: rebuild the box that the loop above made with EntityPlayer's 1.62 (batch 29: the stale box made a zombie's AttackOnCollide see a target that had moved)
    VillageLiveProbe.W.players.put("probe", player);
    VillagerProbe.World.closePlayers = new ArrayList<yz>(java.util.Arrays.asList(player));
    { Field hf = ahb.class.getDeclaredField("h"); hf.setAccessible(true); List pl = (List) hf.get(w); pl.clear(); if (name.startsWith("b39-") || name.startsWith("b41-") || name.startsWith("b107-") || name.startsWith("b108-") || name.startsWith("b109-")) pl.add(player); } // batch 39: World.playerEntities for the real getClosestVulnerablePlayer
    VillagerProbe.World.realPlayers = name.startsWith("b39-") || name.startsWith("b41-") || name.startsWith("b107-") || name.startsWith("b108-") || name.startsWith("b109-");
    player.bE.a = false; player.bE.d = false; // capabilities.disableDamage / isCreativeMode (the `creative` script op sets them)
    SeedMath.reset(seed * 7 + 5);
    double[][] vel = new double[ents.length][2];
    List<Integer> poison = new ArrayList<>();
    List<String> rows = new ArrayList<>(), hits = new ArrayList<>(), shots = new ArrayList<>(), conversions = new ArrayList<>();
    java.util.Map<sa, Integer> arrowId = new java.util.HashMap<>(); java.util.Map<sa, String> lastArrow = new java.util.HashMap<>(); List<sa> arrowList = new ArrayList<>(); List<sa> removed = new ArrayList<>();
    VillagerProbe.World.searches.clear(); VillagerProbe.World.searchNanos.clear();
    for (int t = 0; t < ticks; t++) {
      VillagerProbe.World.tick = t;
      for (String op : script) {
        String[] p = op.split(" ");
        if (Integer.parseInt(p[0]) != t) continue;
        switch (p[1]) {
          case "hit": {
            sv victim = (sv) ents[Integer.parseInt(p[2])];
            sa attacker = (sa) ents[Integer.parseInt(p[3])];
            ro src = p[5].equals("arrow") ? ro.a((zc) null, attacker) : p[5].equals("player") ? ro.a((yz) attacker) : ro.a((sv) attacker);
            boolean hit = victim.a(src, Float.parseFloat(p[4]));
            hits.add("[" + t + "," + hit + "," + num(victim.aS()) + "]");
            break;
          }
          case "hitmob": { // batch 37: "t hitmob k dmg player|mob": a hit on the k-th spider or skeleton built during the fight, by the player (the last entity) or the first mob
            sv victim = (sv) mobsForIndex.get(Integer.parseInt(p[2]));
            sa attacker = (sa) ents[p[4].equals("player") ? ents.length - 1 : 0];
            boolean hit = victim.a(p[4].equals("player") ? ro.a((yz) attacker) : ro.a((sv) attacker), Float.parseFloat(p[3]));
            hits.add("[" + t + "," + hit + "," + num(victim.aS()) + "]");
            break;
          }
          case "equip": held((sv) ents[Integer.parseInt(p[2])], p[3].equals("0") ? null : ArmorEnchantmentProbe.make(Integer.parseInt(p[3]), 0, ArmorEnchantmentProbe.ench())); break; // setCurrentItemOrArmor(0): setCombatTask runs at once
          case "spawn": { // batch 36: "t spawn x z y yaw" SpawnerAnimals' order: a zombie placed, World.spawnEntityInWorld (refused in an unloaded chunk), then onSpawnWithEgg(null) with its chicken-jockey rolls
            yq z = new yq(w);
            z.b(Double.parseDouble(p[2]), Double.parseDouble(p[4]), Double.parseDouble(p[3]), Float.parseFloat(p[5]), 0f);
            boolean in = w.d(z);
            if (!in) ghosts.add(z);
            int spawnedBefore = VillagerProbe.World.spawned.size();
            z.a((sy) null);
            int kind = 0, near = -1;
            if (z.m != null) { kind = 2; for (int k = 0; k < ents.length; k++) if (ents[k] == z.m) { kind = 1; near = k; } }
            boolean chickenIn = false; for (int k = spawnedBefore; k < VillagerProbe.World.spawned.size(); k++) if (VillagerProbe.World.spawned.get(k) instanceof wg) chickenIn = true;
            spawnRecs.add("[" + t + "," + (in ? 1 : 0) + "," + (z.f() ? 1 : 0) + "," + kind + "," + near + "," + (chickenIn ? 1 : 0) + "," + ((SeedRandom) MobMoveProbe.field(sa.class, "Z").get(z)).seed + "]");
            break;
          }
          case "spawnspider": { // batch 37: "t spawnspider x z y yaw" SpawnerAnimals' order for a spider: placed, World.spawnEntityInWorld, EntitySpider.onSpawnWithEgg(null): World.rand rolls the 1-in-100 skeleton jockey, then on Hard the potion effect
            yn sp = new yn(w);
            sp.b(Double.parseDouble(p[2]), Double.parseDouble(p[4]), Double.parseDouble(p[3]), Float.parseFloat(p[5]), 0f);
            w.d(sp);
            sp.a((sy) null);
            break;
          }
          case "creative": { boolean on = p[3].equals("on"); if (player instanceof ServerPlayerProbe.PM) ServerPlayerProbe.gameType((ServerPlayerProbe.PM) player, on ? ahk.c : ahk.b); else { player.bE.a = on; player.bE.d = on; } break; }
          case "invisible": player.d(p[3].equals("on")); break; // batch 41: Entity.setInvisible (flag 5 of the data watcher)
          case "sneak": player.b(p[3].equals("on")); break; // Entity.setSneaking (flag 1)
          case "adventure": ServerPlayerProbe.gameType((ServerPlayerProbe.PM) player, p[3].equals("on") ? ahk.d : ahk.b); break; // batch 39: "t creative 7 on|off" the probe player's PlayerCapabilities.disableDamage and isCreativeMode (the player has the index types.length)
          // batch 107 (spcopy107): "t dim off|on" takes the probe player out of (back into) World.playerEntities and sets his dimension to -1 (0): a placer who is in another WorldServer. "t dead k" EntityLivingBase.setHealth(0): a dead EntityPlayerMP that has not respawned yet (isEntityAlive false).
          case "dim": { Field hf = ahb.class.getDeclaredField("h"); hf.setAccessible(true); List pl = (List) hf.get(w); pl.remove(player); VillagerProbe.World.entities.remove(player); VillagerProbe.World.closePlayers = new ArrayList<yz>(); if (p[2].equals("on")) { pl.add(player); VillagerProbe.World.entities.add(player); VillagerProbe.World.closePlayers.add(player); } player.ap = p[2].equals("on") ? 0 : -1; break; }
          case "dead": ((sv) ents[Integer.parseInt(p[2])]).g(0f); break;
          case "zvillager": ((yq) ents[Integer.parseInt(p[2])]).j(true); break;
          // batch 98 (mobrec98): villager-only ops. day on|off (World.isDaytime), babyv k (EntityAgeable.setGrowingAge(-24000)), agev k n, trade k (EntityVillager.setCustomer(the probe player) then getRecipes: offers on first
          // access), untrade k (setCustomer(null)), buy k (useRecipe on the last offer: the trade that arms the restock timer), door x z meta (a wooden door placed mid-run).
          case "day": VillageLiveProbe.W.day = p[2].equals("on"); break;
          case "babyv": ((yv) ents[Integer.parseInt(p[2])]).c(-24000); break;
          case "agev": ((yv) ents[Integer.parseInt(p[2])]).c(Integer.parseInt(p[3])); break;
          case "trade": { yv v = (yv) ents[Integer.parseInt(p[2])]; v.a_(player); v.b(player); break; }
          case "untrade": ((yv) ents[Integer.parseInt(p[2])]).a_((yz) null); break;
          case "buy": { yv v = (yv) ents[Integer.parseInt(p[2])]; ago list = v.b(player); v.a((agn) list.get(list.size() - 1)); break; }
          case "rose": logs[Integer.parseInt(p[2])].armed = p[3].equals("on"); break; // batch 100: force EntityAILookAtVillager's roll on the k-th mob's Random
          case "door": VillageLiveProbe.door(Integer.parseInt(p[2]), 0, Integer.parseInt(p[3]), Integer.parseInt(p[4])); break;
          case "baby": ((yq) ents[Integer.parseInt(p[2])]).i(true); break; // batch 87: "t baby k" EntityZombie.setChild(true): data watcher 12, the baby speed boost modifier (+0.5, operation 1), the half-size box // batch 85: "t zvillager k" EntityZombie.setVillager(true)
          case "convert": MobMoveProbe.method(yq.class, "a", int.class).invoke(ents[Integer.parseInt(p[2])], Integer.parseInt(p[3])); break; // batch 85: "t convert k ticks" EntityZombie.startConversion (yq.a(int)): the timer, Weakness off, Strength on
          case "fire": ((sa) ents[Integer.parseInt(p[2])]).e(Integer.parseInt(p[3])); break; // batch 85: "t fire k seconds" Entity.setFire
          case "walk": vel[Integer.parseInt(p[2])] = new double[] {Double.parseDouble(p[3]), Double.parseDouble(p[4])}; break;
          case "move": at((sa) ents[Integer.parseInt(p[2])], Double.parseDouble(p[3]), p.length > 5 ? Double.parseDouble(p[5]) : 0, Double.parseDouble(p[4])); break; // batch 33: optional height
          case "rename": VillageLiveProbe.W.players.remove(pname(player)); if (player instanceof P) ((P) player).n = p[2]; else ((ServerPlayerProbe.PM) player).n = p[2]; VillageLiveProbe.W.players.put(p[2], player); break;
        }
      }
      for (int i = 0; i < ents.length; i++) if (vel[i][0] != 0 || vel[i][1] != 0) { sa e = (sa) ents[i]; at(e, e.s + vel[i][0], e.t, e.u + vel[i][1]); }
      if (t % 60 == 0) c.a(52, 0, 52);
      c.a();
      for (Log l : logs) l.log.clear();
      for (yq z : extraZombies) ((SeedRandom) MobMoveProbe.field(sa.class, "Z").get(z)).log.clear();
      for (wg ch : extraChickens) ((SeedRandom) MobMoveProbe.field(sa.class, "Z").get(ch)).log.clear();
      for (sv m : extraMobs) ((SeedRandom) MobMoveProbe.field(sa.class, "Z").get(m)).log.clear();
      // World.updateEntities walks loadedEntityList by index, so an arrow spawned by a skeleton joins the end and ticks in the same pass; a dead entity
      // (setDead) leaves the list right after its own update (extras records only: the batch 28-30 records kept corpses in the list).
      List<String> tickArrows = new ArrayList<>();
      List<sa> ticking = new ArrayList<>();
      for (int i = 0; i < n; i++) ticking.add((sa) ents[i]);
      ticking.addAll(arrowList); // arrows already in flight (or stuck) tick after every mob, in spawn order
      for (int i = 0; i < ticking.size(); i++) {
        sa e = ticking.get(i);
        if (e.m != null) { if (!e.m.K && e.m.l == e) continue; e.m.l = null; e.m = null; } // World.updateEntities: a rider updates with its mount (update), not on its own
        if (!e.K || !extras) {
          if (e.K) continue;
          VillagerProbe.World.entities.size();
          e.aa++;
          if (System.getenv("VF_EXTRA") != null && extraZombies.contains(e)) System.err.println("pre " + t + " " + e.s + "," + e.t + "," + e.u + " motion=" + e.v + "," + e.w + "," + e.x + " box=" + java.util.Arrays.toString(bx(e.C)) + " w=" + MobMoveProbe.field(sa.class, "M").getFloat(e));
          update(e); // World.updateEntityWithOptionalForce does ++ticksExisted before onUpdate (batch 36: and the equipment block, a rider's updateRidden and the rider's own update)
        }
        for (String op : script) { // batch 31: "t equipmid k idx item" swaps the held item right after entity k's update (EntityLiving.onLivingUpdate's pickup runs there natively)
          String[] p = op.split(" ");
          if (Integer.parseInt(p[0]) == t && p[1].equals("equipmid") && Integer.parseInt(p[2]) == i) held((sv) ents[Integer.parseInt(p[3])], p[4].equals("0") ? null : ArmorEnchantmentProbe.make(Integer.parseInt(p[4]), 0, ArmorEnchantmentProbe.ench()));
        }
        while (!VillagerProbe.World.spawned.isEmpty()) {
          Object sp = VillagerProbe.World.spawned.remove(0);
          if (sp instanceof zc) {
            zc arrow = (zc) sp;
            int shooter = -1;
            for (int k = 0; k < n; k++) if (ents[k] == arrow.c) shooter = k;
            shots.add("[" + t + "," + shooter + "," + num(arrow.s) + "," + num(arrow.t) + "," + num(arrow.u) + "," + num(arrow.v) + "," + num(arrow.w) + "," + num(arrow.x) + "," + num(arrow.y) + "," + num(arrow.z)
              + "," + num(arrow.e()) + "," + MobMoveProbe.field(zc.class, "aw").getInt(arrow) + "," + MobMoveProbe.field(sa.class, "e").getInt(arrow) + "," + ((SeedRandom) MobMoveProbe.field(sa.class, "Z").get(arrow)).seed + "]");
            arrowId.put(arrow, shots.size() - 1);
            arrowList.add(arrow);
            ticking.add(arrow);
            VillagerProbe.World.entities.add(arrow);
          } else if (sp instanceof wg && b36up(name)) {
            // Batch 36: a chicken built by a baby zombie's onSpawnWithEgg (a new chicken jockey), spawned and ticked like any mob. Its constructor's Math.random yaw is overwritten by setLocationAndAngles (the zombie's yaw).
            wg ch = (wg) sp;
            chickenRecs.add("[" + t + "," + num(ch.s) + "," + num(ch.t) + "," + num(ch.u) + "," + ((SeedRandom) MobMoveProbe.field(sa.class, "Z").get(ch)).seed + "," + num(ch.y) + "," + num(MobMoveProbe.field(sv.class, "aP").getFloat(ch)) + "," + (ch.bZ() ? 1 : 0) + "," + ch.bu + "]");
            extraChickens.add(ch); arrowList.add(ch); ticking.add(ch);
            if (!VillagerProbe.World.entities.contains(ch)) VillagerProbe.World.entities.add(ch);
          } else if ((sp instanceof yn || sp instanceof yl || sp instanceof yv) && b37up(name)) {
            // Batch 37: a spider built by a spawn op and the skeleton its onSpawnWithEgg seats on it (World.spawnEntityInWorld first, mountEntity after): both join the world list and tick in this pass; the skeleton updates with its mount.
            sv m = (sv) sp;
            for (String fn : new String[] {"aO", "aM", "aN", "aP"}) MobMoveProbe.set(m, fn, 0f); // batch 99: a born villager is zeroed here too: its constructor head yaw (random, 0 to 6.28 degrees) is snapped to the body by the look helper in the birth tick itself (10 degree step), so no record can see it
            for (int slot = 0; slot < 5; slot++) equipSync(m, slot);
            int mount = -1; if (((sa) m).m != null) for (int k = 0; k < extraMobs.size(); k++) if (extraMobs.get(k) == ((sa) m).m) mount = k;
            mobRecs.add("[" + t + "," + (sp instanceof yn ? 0 : sp instanceof yl ? 1 : 2) + "," + num(m.s) + "," + num(m.t) + "," + num(m.u) + "," + ((SeedRandom) MobMoveProbe.field(sa.class, "Z").get(m)).seed + "," + num(m.y) + "," + mount + "," + num(((ti) m.a(yj.d)).e()) + "," + num(m.aS()) + "]");
            extraMobs.add(m); arrowList.add(m); ticking.add(m);
            if (!VillagerProbe.World.entities.contains(m)) VillagerProbe.World.entities.add(m);
          } else if ((name.startsWith("b85-") || name.startsWith("b86-") || name.startsWith("b87-")) && !(sp instanceof yq)) {
            // batch 85: items and experience orbs the tick spawned (a corpse's drops), as [tick, class, x, y, z]
            sa o = (sa) sp; lootRecs.add("[" + t + "," + q(o.getClass().getSimpleName()) + "," + num(o.s) + "," + num(o.t) + "," + num(o.u) + "]");
          } else if (sp instanceof yq) {
            // Batch 32: a zombie spawned mid-pass (EntityZombie.onKillEntity's converted villager, or a Hard reinforcement) joins the world list and ticks in this
            // pass like any entity. A conversion stands exactly where a dead villager did; a reinforcement is built by attackEntityFrom on an integer corner.
            yq z = (yq) sp;
            boolean conv = false;
            for (int k = 0; k < n; k++) if (ents[k] instanceof yv && ((sv) ents[k]).aS() <= 0 && ((sa) ents[k]).s == z.s && ((sa) ents[k]).u == z.u) conv = true;
            if (conv) conversions.add("[" + t + "," + num(z.s) + "," + num(z.t) + "," + num(z.u) + "]");
            for (String fn : new String[] {"aO", "aM", "aN", "aP"}) MobMoveProbe.set(z, fn, 0f);
            for (int slot = 0; slot < 5; slot++) equipSync(z, slot); // batch 34: onSpawnWithEgg may have equipped it: EntityLivingBase.onUpdate's equipment block minus the packet the double cannot send
            zombieRecs.add("[" + t + "," + (conv ? 1 : 0) + "," + num(z.s) + "," + num(z.t) + "," + num(z.u) + "," + ((SeedRandom) MobMoveProbe.field(sa.class, "Z").get(z)).seed + "," + (z.bZ() ? 1 : 0) + "," + num(z.y) + "]"); // the last field is rotationYaw: EntityLivingBase's constructor rolls it with Math.random (0..2*pi degrees), which no Entity.rand seed reaches
            if (System.getenv("VF_EXTRA") != null) System.err.println("drain " + t + " at ticking index " + i + " of " + ticking.size());
            extraZombies.add(z);
            arrowList.add(z);
            ticking.add(z);
            if (!VillagerProbe.World.entities.contains(z)) VillagerProbe.World.entities.add(z);
          }
        }
        if (e instanceof zc) { // only an arrow whose state changed since the last row lists (a stuck arrow ticks on, unchanged)
          String as = "[" + arrowId.get(e) + "," + num(e.s) + "," + num(e.t) + "," + num(e.u) + "," + num(e.v) + "," + num(e.w) + "," + num(e.x) + "," + (e.K ? 1 : 0) + "]";
          if (!as.equals(lastArrow.put(e, as))) tickArrows.add(as);
        }
        if (e.K && extras) { VillagerProbe.World.entities.remove(e); arrowList.remove(e); if (!(e instanceof zc)) removed.add(e); ticking.remove(i--); }
      }
      if (System.getenv("VF_PATH") != null) { // development aid: the native path of mob VF_PATH after each tick
        try {
          sw m = (sw) ents[Integer.parseInt(System.getenv("VF_PATH"))]; Object nav = m.m(); Object path = null;
          for (Field f : nav.getClass().getDeclaredFields()) if (f.getType() == ayf.class) { f.setAccessible(true); path = f.get(nav); }
          StringBuilder pb = new StringBuilder();
          if (path != null) for (Field f : ayf.class.getDeclaredFields()) if (f.getType().isArray() && !f.getType().getComponentType().isPrimitive()) { f.setAccessible(true); for (Object pt : (Object[]) f.get(path)) pb.append(pt == null ? "null" : "(" + MobMoveProbe.field(pt.getClass(), "a").getInt(pt) + "," + MobMoveProbe.field(pt.getClass(), "b").getInt(pt) + "," + MobMoveProbe.field(pt.getClass(), "c").getInt(pt) + ")"); }
          System.err.println("path " + t + " " + pb);
        } catch (Exception ex) { System.err.println("path ?" + ex); }
      }
      if (System.getenv("VF_YAW") != null) { // development aid (batch 33): rotationYaw, motion, ground and liquid flags of mob VF_YAW after each tick
        sa m = (sa) ents[Integer.parseInt(System.getenv("VF_YAW"))];
        System.err.println("yaw " + t + " yaw=" + m.y + " head=" + MobMoveProbe.field(sv.class, "aP").getFloat(m) + " motion=" + m.v + "," + m.w + "," + m.x + " ground=" + m.D + " pos=" + m.s + "," + m.t + "," + m.u);
      }
      if (System.getenv("VF_EXTRA") != null && extraZombies.size() > Integer.parseInt(System.getenv("VF_EXTRA"))) { // development aid (batch 33): state of the first zombie built during the fight
        yq m = extraZombies.get(Integer.parseInt(System.getenv("VF_EXTRA")));
        System.err.println("extra " + t + " yaw=" + m.y + " motion=" + m.v + "," + m.w + "," + m.x + " ground=" + m.D + " collH=" + MobMoveProbe.field(sa.class, "E").getBoolean(m) + " pos=" + m.s + "," + m.t + "," + m.u);
      }
      if (System.getenv("VF_COL") != null) { // development aid: collision flags of mob VF_COL after each tick
        sa m = (sa) ents[Integer.parseInt(System.getenv("VF_COL"))];
        System.err.println("col " + t + " E=" + MobMoveProbe.field(sa.class, "E").getBoolean(m) + " F=" + MobMoveProbe.field(sa.class, "F").getBoolean(m) + " D=" + MobMoveProbe.field(sa.class, "D").getBoolean(m) + " vy=" + m.w + " y=" + m.t + " off=" + m.c(m.v, m.w + 0.6 - m.t + Double.parseDouble(System.getenv("VF_Y0") == null ? "0" : System.getenv("VF_Y0")), m.x) + " coll=" + ((List) VillageLiveProbe.world.a(m, m.C.c(m.v, m.w + 0.6 - m.t + Double.parseDouble(System.getenv("VF_Y0") == null ? "0" : System.getenv("VF_Y0")), m.x))).size() + " box=" + java.util.Arrays.toString(bx(m.C.c(m.v, m.w + 0.6 - m.t + Double.parseDouble(System.getenv("VF_Y0") == null ? "0" : System.getenv("VF_Y0")), m.x))) + " hit=" + (((List) VillageLiveProbe.world.a(m, m.C.c(m.v, m.w + 0.6 - m.t + Double.parseDouble(System.getenv("VF_Y0") == null ? "0" : System.getenv("VF_Y0")), m.x))).isEmpty() ? "" : java.util.Arrays.toString(bx((azt) ((List) VillageLiveProbe.world.a(m, m.C.c(m.v, m.w + 0.6 - m.t + Double.parseDouble(System.getenv("VF_Y0") == null ? "0" : System.getenv("VF_Y0")), m.x))).get(0)))) + " liq=" + VillageLiveProbe.world.d(m.C.c(m.v, m.w + 0.6 - m.t + Double.parseDouble(System.getenv("VF_Y0") == null ? "0" : System.getenv("VF_Y0")), m.x)));
      }
      if (System.getenv("VF_DOOR") != null) { int[] dc = VillagerProbe.World.cell(50, 0, 50); System.err.println("door " + t + " " + (dc == null ? -1 : dc[0] + ":" + dc[1])); } // development aid
      vz village = (vz) c.b().get(0);
      StringBuilder row = new StringBuilder("[[");
      for (int i = 0; i < ents.length; i++) {
        sa e = (sa) ents[i];
        if (i > 0) row.append(",");
        row.append("[").append(num(e.s)).append(",").append(num(e.t)).append(",").append(num(e.u)).append(",").append(num(((sv) e).aS()));
        if (i < ents.length - 1) {
          sv tg = ((sw) e).o(), rv = (sv) MobMoveProbe.field(sv.class, "i").get(e);
          Object tgo = b38up(name) && (e instanceof yn || e instanceof yh) ? ((td) e).bT() : tg; // batch 38: a legacy mob's target is EntityCreature.entityToAttack (getEntityToAttack), not the AI-task attack target
          row.append(",").append(index(ents, extraZombies, tgo)).append(",").append(index(ents, extraZombies, rv)).append(",[").append(draws(logs[i].log)).append("]");
          if (name.startsWith("b108-") || name.startsWith("b109-")) row.append(",").append(e.K ? 1 : 0); // batch 108: Entity.isDead (a creeper that exploded)
        } else if (name.startsWith("b108-") || name.startsWith("b109-")) row.append(",[").append(num(e.v)).append(",").append(num(e.w)).append(",").append(num(e.x)).append(",").append(MobMoveProbe.field(sa.class, "al").getBoolean(e) ? 1 : 0).append("]"); // batch 108: the player's motion and velocityChanged (a landed hit's knockback; nothing ticks the player)
        row.append("]");
      }
      row.append("],[");
      boolean first = true;
      for (Object o : (List) field(village, "k")) {
        int idx = index(ents, extraZombies, field(o, "a"));
        row.append(first ? "" : ",").append("[").append(idx).append(",").append(MobMoveProbe.field(o.getClass(), "b").getInt(o)).append("]");
        first = false;
      }
      row.append("],").append(village.a(pname(player)));
      if (extras) {
        row.append(",[").append(String.join(",", tickArrows)).append("],[");
        for (int k = 0; k < extraZombies.size(); k++) {
          yq z = extraZombies.get(k);
          row.append(k > 0 ? "," : "").append("[").append(num(z.s)).append(",").append(num(z.t)).append(",").append(num(z.u)).append(",").append(num(z.aS())).append(",")
            .append(index(ents, extraZombies, z.o())).append(",").append(index(ents, extraZombies, (sv) MobMoveProbe.field(sv.class, "i").get(z))).append(",[").append(draws(((SeedRandom) MobMoveProbe.field(sa.class, "Z").get(z)).log)).append("]]");
        }
        row.append("]");
        if (b37up(name)) { // the spiders and skeletons built during the fight (chickens first as in b36 rows)
          row.append(",[");
          for (int k = 0; k < extraChickens.size(); k++) { wg ch = extraChickens.get(k); row.append(k > 0 ? "," : "").append("[").append(num(ch.s)).append(",").append(num(ch.t)).append(",").append(num(ch.u)).append(",").append(num(ch.aS())).append(",").append(ch.bZ() ? 1 : 0).append(",[").append(draws(((SeedRandom) MobMoveProbe.field(sa.class, "Z").get(ch)).log)).append("]]"); }
          row.append("],[");
          boolean firstFlag = true;
          for (int k = 0; k < n; k++) if (ents[k] instanceof wg) { row.append(firstFlag ? "" : ",").append(((wg) ents[k]).bZ() ? 1 : 0); firstFlag = false; }
          row.append("],[");
          for (int k = 0; k < extraMobs.size(); k++) {
            sv m = extraMobs.get(k);
            row.append(k > 0 ? "," : "").append("[").append(num(m.s)).append(",").append(num(m.t)).append(",").append(num(m.u)).append(",").append(num(m.aS())).append(",")
              .append(index(ents, extraZombies, b38up(name) && m instanceof yn ? ((td) m).bT() : ((sw) m).o())).append(",").append(index(ents, extraZombies, (sv) MobMoveProbe.field(sv.class, "i").get(m))).append(",[").append(draws(((SeedRandom) MobMoveProbe.field(sa.class, "Z").get(m)).log)).append("]]");
          }
          row.append("]");
        } else if (b36up(name)) { // the chickens built during the fight
          row.append(",[");
          for (int k = 0; k < extraChickens.size(); k++) { wg ch = extraChickens.get(k); row.append(k > 0 ? "," : "").append("[").append(num(ch.s)).append(",").append(num(ch.t)).append(",").append(num(ch.u)).append(",").append(num(ch.aS())).append(",").append(ch.bZ() ? 1 : 0).append(",[").append(draws(((SeedRandom) MobMoveProbe.field(sa.class, "Z").get(ch)).log)).append("]]"); }
          row.append("],[");
          boolean firstFlag = true;
          for (int k = 0; k < n; k++) if (ents[k] instanceof wg) { row.append(firstFlag ? "" : ",").append(((wg) ents[k]).bZ() ? 1 : 0); firstFlag = false; } // IsChickenJockey of the chickens the record starts with
          row.append("]");
        }
      }
      if (b98up(name)) { // batch 98: the villagers' own state, the starting ones then the ones born during the run
        row.append(",[");
        boolean firstV = true;
        List<yv> vs = new ArrayList<>();
        for (int k = 0; k < n; k++) if (ents[k] instanceof yv) vs.add((yv) ents[k]);
        for (sv m : extraMobs) if (m instanceof yv) vs.add((yv) m);
        for (yv v : vs) {
          String st = villagerState(v);
          if (name.startsWith("b99-") || name.startsWith("b100-")) st = st.substring(0, st.length() - 1) + ",[" + num(v.y) + "," + num(v.aM) + "," + num(v.aO) + "," + num(v.z) + "]]"; // batch 99: rotationYaw, renderYawOffset, rotationYawHead, rotationPitch
          row.append(firstV ? "" : ",").append(st); firstV = false;
        }
        row.append("]");
      }
      if (name.startsWith("b100-")) { // batch 100: element 9, every iron golem as [holdRoseTick (wt.bs), attackTimer (wt.br)]
        row.append(",[");
        boolean firstG = true;
        for (int k = 0; k < n; k++) if (ents[k] instanceof wt) { wt g = (wt) ents[k]; row.append(firstG ? "" : ",").append("[").append(MobMoveProbe.field(wt.class, "bs").getInt(g)).append(",").append(MobMoveProbe.field(wt.class, "br").getInt(g)).append("]"); firstG = false; }
        row.append("]");
      }
      row.append("]");
      rows.add(row.toString());
      if (b38up(name)) { rw pe = player.b(rv.u); poison.add(pe == null ? 0 : pe.b()); } // batch 38: the player's Poison duration left (a cave spider's hit)
    }
    StringBuilder sc = new StringBuilder(), rs = new StringBuilder(), hs = new StringBuilder();
    for (String s : script) sc.append(sc.length() > 0 ? "," : "").append(q(s));
    for (String r : rows) rs.append(rs.length() > 0 ? "," : "").append(r);
    for (String h : hits) hs.append(hs.length() > 0 ? "," : "").append(h);
    System.out.println("{\"case\":\"fight\",\"name\":" + q(name) + ",\"seed\":" + seed + ",\"difficulty\":" + difficulty + ",\"ticks\":" + ticks + (extras ? ",\"types\":" + q(types) + ",\"shots\":[" + String.join(",", shots) + "],\"conversions\":[" + String.join(",", conversions) + "],\"zombies\":[" + String.join(",", zombieRecs) + "]" + ",\"bases\":" + bases + (blocks.length > 0 ? ",\"blocks\":" + java.util.Arrays.deepToString(blocks) : "") + (water ? ",\"water\":true" : "") + (light != 15 ? ",\"light\":" + light : "") + (reinforce > 0 ? ",\"reinforce\":" + reinforce : "") + (follow > 0 ? ",\"follow\":" + follow : "") + (local > 0 ? ",\"local\":" + local : "") + (cache ? ",\"chunkCache\":true" : "") + (b36up(name) ? ",\"egg\":" + eggTimer + ",\"spawns\":[" + String.join(",", spawnRecs) + "],\"chickens\":[" + String.join(",", chickenRecs) + "]" + (b37up(name) ? ",\"mobs\":[" + String.join(",", mobRecs) + "]" + (name.startsWith("b85-") || name.startsWith("b86-") || name.startsWith("b87-") ? ",\"loot\":[" + String.join(",", lootRecs) + "]" : "") : "") : "") + ((name.startsWith("b39-") || name.startsWith("b41-") || name.startsWith("b90-")) ? ",\"mathRandom\":" + SeedMath.json() : "") + (b38up(name) ? ",\"bright\":" + bright + ",\"patches\":" + java.util.Arrays.deepToString(patches) + ",\"poison\":" + poison : "") + (b35or36(name) ? ",\"searches\":" + searchJson() : "") + (unloadedChunks.length > 0 ? ",\"unloaded\":" + java.util.Arrays.deepToString(unloadedChunks) : "") : "") + ",\"pos\":" + java.util.Arrays.deepToString(pos) + ",\"script\":[" + sc + "],\"hits\":[" + hs + "],\"rows\":[" + rs + "]}");
  }

  public static void main(String[] args) throws Exception {
    aji.p();
    adb.l();
    VillagerProbe.World.pickEntities = true;
    MobMoveProbe.ProbeWorld.exact = true;
    VillagerProbe.World.realRays = true; // batch 30: real EntitySenses sight rays (the village3 double returned null: a villager saw a zombie through a closed door)
    sun.misc.Unsafe u = MobMoveProbe.unsafe();
    ArmorEnchantmentProbe.U = u;
    VillageLiveProbe.W w = (VillageLiveProbe.W) u.allocateInstance(VillageLiveProbe.W.class);
    VillageLiveProbe.world = w;
    MobMoveProbe.set(w, "s", new Random(2));
    MobMoveProbe.set(w, "C", new qi());
    for (Field f : ahb.class.getDeclaredFields())
      if (f.getType() == List.class && !java.lang.reflect.Modifier.isStatic(f.getModifiers())) { f.setAccessible(true); f.set(w, new ArrayList()); }
    MobMoveProbe.set(w, "t", u.allocateInstance(aqq.class));
    Object info = u.allocateInstance(ays.class);
    MobMoveProbe.set(info, "x", new agy());
    MobMoveProbe.set(w, "x", info);
    MobMoveProbe.set(w, "r", rd.values()[2]);
    for (Field f : ahb.class.getDeclaredFields()) if (f.getType() == bac.class && !java.lang.reflect.Modifier.isStatic(f.getModifiers())) { f.setAccessible(true); f.set(w, new bac()); } // the Scoreboard EntityPlayer.onKillEntity reads
    // villagers (52.5, 52.5) and (54.5, 52.5); zombies east; the golem west of the door; skeletons far north and south; the player south-east
    double[][] open = {{52.5, 52.5}, {54.5, 52.5}, {66.5, 51.5}, {70.5, 56.5}, {46.5, 51.5}, {52.5, 80.5}, {60.5, 25.5}, {62.5, 58.5}};
    for (int seed = 0; seed < 2; seed++) {
      // the moving player walks to the zombie and hits it twice; the villager flees; later hits the villager (-1) and the golem
      scenario("player-fights-zombie-" + seed, seed, 260, open, new String[] {"0 walk 7 -0.1 -0.05", "45 hit 2 7 5.0 player", "70 hit 2 7 5.0 player", "95 walk 7 0 0", "100 hit 0 7 1.0 player", "130 hit 4 7 1.0 player", "170 walk 7 0.1 0.1"});
      // two zombies and two shooters at once: arrows on both villagers, the golem picks between the aggressors as they move and expire
      scenario("zombies-and-shooters-" + seed, seed, 430, open, new String[] {"20 hit 0 5 2.0 arrow", "26 hit 1 6 2.0 arrow", "60 hit 0 6 2.0 arrow", "90 move 5 52.5 70.5", "120 hit 1 5 2.0 arrow", "200 move 6 58.5 40.5", "260 hit 0 2 1.0 mob"});
    }
    // batch 30: both zombies and a villager pair squeezed between them (villager flee from several zombies, the golem west of the door), then Peaceful (EntityMob.onUpdate setDead)
    double[][] pinch = {{52.5, 52.5}, {56.5, 54.5}, {61.5, 50.5}, {43.5, 55.5}, {46.5, 51.5}, {52.5, 80.5}, {60.5, 25.5}, {62.5, 58.5}};
    scenario("villagers-flee-two-zombies", 3, 300, pinch, new String[] {"150 hit 1 2 1.0 mob", "200 hit 0 3 1.0 mob"});
    difficulty = 0;
    scenario("peaceful", 4, 120, open, new String[] {"0 walk 7 -0.1 -0.05", "60 hit 0 7 1.0 player"}); // villager hit only: a removed mob is no longer in the world, so the port cannot take a hit that a probe script lands on its corpse
    difficulty = 2;
    // Batch 31 (names b31-*, rows end with the arrows, records list the shots and conversions).
    // three zombies and two villagers, with the golem and a skeleton, on Normal and on Hard (one zombie breaks doors; a killed villager converts on Hard, half the time on Normal)
    double[][] three = {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {46.5, 51.5}, {52.5, 80.5}, {62.5, 58.5}};
    for (int d = 2; d <= 3; d++) {
      difficulty = d;
      for (int seed = 0; seed < 2; seed++)
        scenario("b31-three-zombies-d" + d + "-" + seed, 10 + seed, 420, "VVzZZGK", three, new String[] {"0 walk 7 -0.08 -0.04", "60 walk 7 0 0", "80 hit 3 7 5.0 player", "120 hit 3 7 5.0 player", "150 hit 0 4 1.0 mob"});
    }
    // the golem is a world away (it never reaches the fight), so the zombies chase the villagers down: kills convert on Hard (always) and on Normal (nextBoolean on the killer's Random), a scripted lethal blow lands at 250
    double[][] alone = {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {10.5, 10.5}, {52.5, 80.5}, {62.5, 58.5}};
    for (int d = 2; d <= 3; d++) {
      difficulty = d;
      for (int seed = 0; seed < 3; seed++)
        scenario("b31-zombies-hunt-d" + d + "-" + seed, 50 + seed, 500, "VVzZZGK", alone, new String[] {"250 hit 1 3 30.0 mob"});
    }
    // bow skeletons (ArrowAttack, real arrows ticked in list order): three shooters facing the golem, two villagers and the player; Easy, Normal and Hard
    double[][] shooters = {{56.5, 53.5}, {58.5, 55.5}, {46.5, 51.5}, {64.5, 52.5}, {66.5, 56.5}, {62.5, 49.5}, {68.5, 54.5}};
    for (int d = 1; d <= 3; d++) {
      difficulty = d;
      scenario("b31-three-bows-d" + d, 20 + d, 360, "VVGBBB", shooters, new String[] {"30 hit 3 2 1.0 mob", "100 hit 4 2 1.0 mob", "200 hit 5 2 1.0 mob"});
    }
    // arrows through the villagers: the shooters (east) aim at the player (west) with the two villagers standing in the line of fire; the golem is far away
    double[][] line = {{58.5, 52.5}, {58.5, 54.5}, {10.5, 10.5}, {66.5, 52.5}, {66.5, 54.5}, {68.5, 53.5}, {52.5, 53.5}};
    for (int d = 1; d <= 3; d++) {
      difficulty = d;
      scenario("b31-arrows-through-villagers-d" + d, 60 + d, 300, "VVGBBB", line, new String[] {"150 hit 3 6 1.0 player"});
    }
    difficulty = 2;
    // Batch 32: arena variants (fill specs {x0,y0,z0,x1,y1,z1,id,meta}; the flat floor is y=-1, mobs stand at y=0). Zombies, villagers and the golem as in b31-three-zombies.
    double[][] arena = three;
    String[] fight = {"0 walk 7 -0.08 -0.04", "60 walk 7 0 0", "80 hit 3 7 5.0 player", "120 hit 3 7 5.0 player", "150 hit 0 4 1.0 mob"};
    String[] hunt = {"250 hit 1 3 30.0 mob"};
    // a one-block ledge (zombies and the golem jump it) and a two-block wall (they path around its ends); on Hard so that the villagers convert
    for (int d = 2; d <= 3; d++) {
      difficulty = d;
      blocks = new int[][] {{58, 0, 40, 59, 0, 70, 1, 0}};
      scenario("b32-step1-d" + d, 100 + d, 420, "VVzZZGK", arena, fight);
      scenario("b32-step1-hunt-d" + d, 110 + d, 500, "VVzZZGK", new double[][] {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {10.5, 10.5}, {52.5, 80.5}, {62.5, 58.5}}, hunt);
      blocks = new int[][] {{58, 0, 44, 59, 1, 60, 1, 0}};
      scenario("b32-step2-d" + d, 120 + d, 420, "VVzZZGK", arena, fight);
      scenario("b32-step2-hunt-d" + d, 130 + d, 500, "VVzZZGK", new double[][] {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {10.5, 10.5}, {52.5, 80.5}, {62.5, 58.5}}, hunt);
      blocks = new int[][] {{56, 0, 40, 57, 1, 70, 1, 0}, {58, 0, 40, 59, 0, 70, 1, 0}, {60, 0, 40, 61, 0, 70, 2, 0}}; // a stair of three levels: 1, 1/2, grass-height ledges
      scenario("b32-terrace-d" + d, 140 + d, 420, "VVzZZGK", arena, fight);
    }
    // a water pool (two deep) between the zombies and the villagers
    difficulty = 3; water = true;
    blocks = new int[][] {{56, -2, 44, 62, -1, 62, 9, 0}};
    scenario("b32-pool-d3", 150, 420, "VVzZZGK", arena, fight);
    scenario("b32-pool-hunt-d3", 151, 500, "VVzZZGK", new double[][] {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {10.5, 10.5}, {52.5, 80.5}, {62.5, 58.5}}, hunt);
    blocks = new int[][] {{56, -2, 44, 62, -1, 62, 9, 0}, {63, -2, 44, 63, -1, 62, 1, 0}};
    scenario("b32-pool-golem-d2", 152, 420, "VVzZZGK", arena, fight);
    water = false; blocks = new int[][] {};
    // closed doors: the villagers stand in a stone room with a wooden door; zombies (one breaks doors) outside
    int[][] house = {{49, 0, 49, 56, 2, 49, 4, 0}, {49, 0, 56, 56, 2, 56, 4, 0}, {49, 0, 50, 49, 2, 55, 4, 0}, {56, 0, 50, 56, 2, 55, 4, 0}, {49, 3, 49, 56, 3, 56, 4, 0}, {56, 0, 52, 56, 0, 52, 64, 0}, {56, 1, 52, 56, 1, 52, 64, 8}};
    for (int d = 2; d <= 3; d++) {
      difficulty = d;
      blocks = house;
      scenario("b32-closed-door-d" + d, 160 + d, 500, "VVzZZGK", new double[][] {{52.5, 52.5}, {54.5, 53.5}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {46.5, 40.5}, {52.5, 80.5}, {62.5, 58.5}}, hunt);
    }
    // an open door (meta 4) villagers walk through and close behind them
    blocks = new int[][] {{49, 0, 49, 56, 2, 49, 4, 0}, {49, 0, 56, 56, 2, 56, 4, 0}, {49, 0, 50, 49, 2, 55, 4, 0}, {56, 0, 50, 56, 2, 55, 4, 0}, {49, 3, 49, 56, 3, 56, 4, 0}, {56, 0, 52, 56, 0, 52, 64, 4}, {56, 1, 52, 56, 1, 52, 64, 8}};
    difficulty = 2;
    scenario("b32-open-door-d2", 170, 500, "VVzZGK", new double[][] {{52.5, 52.5}, {54.5, 53.5}, {70.5, 51.5}, {46.5, 40.5}, {52.5, 80.5}, {62.5, 58.5}, {62.5, 60.5}}, new String[] {});
    blocks = new int[][] {};
    // arrows hit blocks: a stone wall, a fence and a glass pane line between the shooters (east) and the player and villagers (west)
    difficulty = 3;
    int[][][] shields = {{{60, 0, 48, 60, 2, 60, 1, 0}}, {{60, 0, 48, 60, 1, 60, 85, 0}}, {{60, 0, 48, 60, 2, 60, 20, 0}}, {{60, 0, 48, 60, 0, 60, 44, 0}}};
    String[] shieldName = {"stone", "fence", "glass", "slab"};
    for (int k = 0; k < shields.length; k++) {
      blocks = shields[k];
      scenario("b32-arrows-" + shieldName[k], 180 + k, 300, "VVGBBB", new double[][] {{54.5, 52.5}, {54.5, 54.5}, {10.5, 10.5}, {66.5, 52.5}, {66.5, 54.5}, {68.5, 53.5}, {52.5, 53.5}}, new String[] {"150 hit 3 6 1.0 player"});
    }
    blocks = new int[][] {};
    // Hard reinforcements: a dark world and a reinforcement base of 1.0 (the base is otherwise nextDouble * 0.1): every hit on a zombie with a target can summon
    difficulty = 3; light = 0; reinforce = 1.0;
    scenario("b32-reinforce-d3", 190, 400, "VVzZZGK", arena, new String[] {"0 walk 7 -0.08 -0.04", "60 walk 7 0 0", "80 hit 3 7 1.0 player", "100 hit 3 7 1.0 player", "120 hit 2 7 1.0 player", "150 hit 0 4 1.0 mob"});
    scenario("b32-reinforce-hunt-d3", 191, 450, "VVzZZGK", new double[][] {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {10.5, 10.5}, {52.5, 80.5}, {62.5, 58.5}}, new String[] {"100 hit 2 5 1.0 mob", "200 hit 3 1 1.0 mob"});
    difficulty = 2; light = 15; reinforce = 0;
    // a moving player fights back at bow skeletons: walks to them, hits one, backs off (arrows reach the player and the villagers beside him)
    double[][] chase = {{58.5, 50.5}, {60.5, 50.5}, {46.5, 51.5}, {66.5, 52.5}, {70.5, 56.5}, {72.5, 50.5}, {62.5, 58.5}};
    scenario("b31-player-vs-bows", 30, 400, "VVGBBB", chase, new String[] {"0 walk 6 0.12 -0.1", "40 walk 6 0.1 0", "62 walk 6 0 0", "64 hit 3 6 4.0 player", "80 hit 3 6 4.0 player", "100 hit 3 6 4.0 player", "120 walk 6 -0.1 0.1", "180 walk 6 0 0", "200 hit 4 6 5.0 player", "260 hit 0 6 1.0 player"});
    // an equipment swap: a skeleton starts empty-handed (AttackOnCollide), takes a bow at tick 40 (script phase), loses it at 120; a second one swaps after another mob's update (tick 40, after entity 0) and mid-pass
    double[][] swap = {{52.5, 52.5}, {46.5, 51.5}, {60.5, 52.5}, {64.5, 54.5}, {62.5, 56.5}};
    scenario("b31-equip-swap", 40, 240, "VGKK", Arrays.copyOf(swap, 5), new String[] {"40 equip 2 261", "120 equip 2 0", "60 equipmid 0 3 261", "150 equipmid 3 3 0"});
    // a hit on a Peaceful-removed zombie: the mob left the world (setDead) at the end of tick 0, but its health is still 20, so the hit lands natively
    difficulty = 0;
    scenario("b31-peaceful-hit-removed", 41, 60, "VVZZGKK", open, new String[] {"5 hit 2 7 3.0 player", "6 hit 2 7 3.0 mob", "10 hit 5 7 30.0 player"});
    difficulty = 2;
    // Batch 33 (names b33-*): more terrain. The arena is b32's; `raised` puts the two villagers on a platform (third pos element = start height).
    double[][] raised = {{52.5, 52.5, 2}, {54.5, 52.5, 2}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {46.5, 51.5}, {52.5, 80.5}, {62.5, 58.5}};
    double[][] farGolem = {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {10.5, 10.5}, {52.5, 80.5}, {62.5, 58.5}};
    String[] fight33 = {"0 walk 7 -0.08 -0.04", "60 walk 7 0 0", "80 hit 3 7 5.0 player", "120 hit 3 7 5.0 player", "150 hit 0 4 1.0 mob"};
    String[] hunt33 = {"250 hit 1 3 30.0 mob"};
    // stairs: a ramp of ascending stairs (meta 1 rises towards -x) up to a 2-high platform, and the same with upside-down stairs (meta 5)
    for (int inv = 0; inv < 2; inv++) {
      int sm = inv == 0 ? 1 : 5;
      blocks = new int[][] {{51, 0, 40, 57, 1, 66, 1, 0}, {58, 0, 40, 58, 0, 66, 1, 0}, {59, 0, 40, 59, 0, 66, 53, sm}, {58, 1, 40, 58, 1, 66, 53, sm}};
      for (int d = 2; d <= 3; d++) { difficulty = d; scenario("b33-stairs-" + (inv == 0 ? "up" : "inverted") + "-d" + d, 200 + inv * 10 + d, 420, "VVzZZGK", raised, fight33); }
      difficulty = 3;
      scenario("b33-stairs-" + (inv == 0 ? "up" : "inverted") + "-hunt-d3", 205 + inv * 10, 500, "VVzZZGK", new double[][] {{52.5, 52.5, 2}, {54.5, 52.5, 2}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {10.5, 10.5}, {52.5, 80.5}, {62.5, 58.5}}, hunt33);
    }
    // stairs the other way: zombies on the platform (east), villagers and the golem below; descending stairs (meta 0 rises towards +x)
    blocks = new int[][] {{61, 0, 40, 70, 1, 66, 1, 0}, {60, 0, 40, 60, 0, 66, 1, 0}, {59, 0, 40, 59, 0, 66, 53, 0}, {60, 1, 40, 60, 1, 66, 53, 0}};
    difficulty = 3;
    scenario("b33-stairs-down-d3", 230, 420, "VVzZZGK", new double[][] {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5, 2}, {68.5, 55.5, 2}, {62.5, 47.5, 2}, {46.5, 51.5}, {52.5, 80.5}, {62.5, 58.5, 2}}, fight33);
    // ladders: a 3-high platform with a ladder column on its east face (zombies below climb it) and one on its west face (zombies on top come down it)
    blocks = new int[][] {{51, 0, 40, 57, 2, 66, 1, 0}, {58, 0, 40, 58, 2, 66, 65, 5}};
    scenario("b33-ladder-up-d3", 231, 420, "VVzZZGK", new double[][] {{52.5, 52.5, 3}, {54.5, 52.5, 3}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {46.5, 51.5}, {52.5, 80.5}, {62.5, 58.5}}, fight33);
    blocks = new int[][] {{61, 0, 40, 70, 2, 66, 1, 0}, {60, 0, 44, 60, 2, 58, 65, 4}};
    scenario("b33-ladder-down-d3", 232, 420, "VVzZZGK", new double[][] {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5, 3}, {68.5, 55.5, 3}, {62.5, 47.5, 3}, {46.5, 51.5}, {52.5, 80.5}, {62.5, 58.5, 3}}, fight33);
    // trapdoors across the zombies' way: closed (a 3/16 step), open (a thin wall), closed in the top half (a lid at head height)
    String[] trap = {"closed", "open", "top"}; int[] trapMeta = {0, 4, 8};
    for (int k = 0; k < 3; k++) {
      blocks = new int[][] {{58, 0, 40, 59, 0, 70, 96, trapMeta[k]}};
      scenario("b33-trapdoor-" + trap[k] + "-d3", 233 + k, 420, "VVzZZGK", arena, fight33);
    }
    // a fence line with a gate: closed (zombies go round) and open (they go through)
    for (int k = 0; k < 2; k++) {
      blocks = new int[][] {{58, 0, 44, 58, 1, 60, 85, 0}, {58, 0, 52, 58, 1, 52, 0, 0}, {58, 0, 52, 58, 0, 52, 107, k == 0 ? 1 : 5}};
      scenario("b33-gate-" + (k == 0 ? "closed" : "open") + "-d3", 236 + k, 420, "VVzZZGK", arena, fight33);
      scenario("b33-gate-" + (k == 0 ? "closed" : "open") + "-hunt-d3", 238 + k, 500, "VVzZZGK", farGolem, hunt33);
    }
    // lava: a pool between zombies and villagers (real liquid physics), mobs thrown in, and a hunt that has to go round it
    water = true;
    blocks = new int[][] {{56, -2, 44, 62, -1, 62, 11, 0}};
    scenario("b33-lava-pool-d3", 240, 420, "VVzZZGK", arena, fight33);
    scenario("b33-lava-hunt-d3", 241, 500, "VVzZZGK", farGolem, hunt33);
    scenario("b33-lava-fall-d3", 242, 420, "VVzZZGK", arena, new String[] {"30 move 2 59.5 52.5", "50 move 0 60.5 54.5", "80 move 3 58.5 50.5", "120 hit 3 7 5.0 player"});
    difficulty = 2;
    scenario("b33-lava-fall-d2", 243, 420, "VVzZZGK", arena, new String[] {"30 move 2 59.5 52.5", "50 move 0 60.5 54.5", "80 move 3 58.5 50.5", "120 hit 3 7 5.0 player"});
    difficulty = 3;
    water = false;
    // slippery, slowing and sticky floors: ice and packed ice (slipperiness 0.98), soul sand (0.875 box, slows), cobweb columns
    int[] floorId = {79, 174, 88};
    String[] floorName = {"ice", "packed-ice", "soul-sand"};
    for (int k = 0; k < 3; k++) {
      blocks = new int[][] {{52, -1, 40, 66, -1, 70, floorId[k], 0}};
      scenario("b33-" + floorName[k] + "-d3", 244 + k, 420, "VVzZZGK", arena, fight33);
      scenario("b33-" + floorName[k] + "-hunt-d3", 247 + k, 500, "VVzZZGK", farGolem, hunt33);
    }
    blocks = new int[][] {{58, 0, 40, 59, 1, 70, 30, 0}};
    scenario("b33-cobweb-d3", 250, 420, "VVzZZGK", arena, fight33);
    scenario("b33-cobweb-hunt-d3", 251, 500, "VVzZZGK", farGolem, hunt33);
    // Batch 33: Hard reinforcements in a lit world. EntityZombie.attackEntityFrom (yq.a) only places a reinforcement where getBlockLightValue < 10 (and the spot is solid, clear and its
    // chunks exist), so the same script as b32-reinforce-d3 at light 15 and 10 must summon nothing and at light 9 must summon like the dark world.
    blocks = new int[][] {}; difficulty = 3; reinforce = 1.0;
    for (int lv : new int[] {15, 10, 9}) { light = lv; scenario("b33-reinforce-light" + lv + "-d3", 260 + lv, 400, "VVzZZGK", arena, new String[] {"0 walk 7 -0.08 -0.04", "60 walk 7 0 0", "80 hit 3 7 1.0 player", "100 hit 3 7 1.0 player", "120 hit 2 7 1.0 player", "150 hit 0 4 1.0 mob"}); }
    difficulty = 2; light = 15; reinforce = 0;
    // Batch 34 (names b34-*): these records read blocks through the real ChunkCache over real Chunks (chunkCache field of the record), and the finding is that the path search is NOT bounded by the region the
    // native PathFinder is given (radius (int)(followRange + 16) for a path to an entity, +8 for a block, whole chunk columns, y 0..255, air outside): ayg's open/blocked test (static func_82565_a) reads
    // entity.worldObj, not the cache, which only serves the swimming start loop. The ring records below were built to catch a region bound; they show there is none (a wall beyond the region still seals).
    blocks = new int[][] {}; difficulty = 3; light = 15; reinforce = 0;
    // A ring of 2-high stone around the villagers (x 16..64, z 30..74) with the zombies (range 40) west of it at 36 blocks: a zombie at x 4.5 has chunk columns -4..3 east to x 63, so the east
    // wall (x 64) and the corners beyond it are outside the cache region; a region-bounded search would find the ring open there, the native one does not (the wall counts).
    double[][] ringPos = {{40.5, 52.5}, {42.5, 54.5}, {4.5, 52.5}, {4.5, 56.5}, {4.5, 48.5}, {10.5, 10.5}, {60.5, 120.5}, {8.5, 52.5}};
    blocks = new int[][] {{16, 0, 30, 64, 1, 30, 1, 0}, {16, 0, 74, 64, 1, 74, 1, 0}, {16, 0, 30, 16, 1, 74, 1, 0}, {64, 0, 30, 64, 1, 74, 1, 0}};
    scenario("b34-ring-east-d3", 300, 700, "VVzZZGK", ringPos, new String[] {"250 hit 1 3 30.0 mob"});
    // the same ring seen from the east: the golem (range 16, region radius 24) cannot get round the ring's west wall because the wall beyond its region still counts; the zombies at x 70 flood the ring
    scenario("b34-ring-sealed-d3", 301, 700, "VVzZZGK", new double[][] {{40.5, 52.5}, {42.5, 54.5}, {70.5, 52.5}, {70.5, 56.5}, {70.5, 48.5}, {10.5, 10.5}, {60.5, 120.5}, {72.5, 52.5}}, new String[] {});
    // a villager in a closed 3x3 stone cell (roof at y 3): zombies at 30 and 38 blocks (inside the range 40, search floods), at 44 (outside: the search starts and ends at once)
    blocks = new int[][] {{47, 0, 51, 51, 2, 55, 1, 0}, {48, 0, 52, 50, 2, 54, 0, 0}, {47, 3, 51, 51, 3, 55, 1, 0}};
    scenario("b34-sealed-cell-d3", 302, 600, "VVzZZGK", new double[][] {{49.5, 53.5}, {49.5, 53.5}, {19.5, 53.5}, {11.5, 53.5}, {5.5, 53.5}, {10.5, 10.5}, {60.5, 120.5}, {8.5, 60.5}}, new String[] {});
    scenario("b34-sealed-cell-d2", 303, 600, "VVzZZGK", new double[][] {{49.5, 53.5}, {49.5, 53.5}, {19.5, 53.5}, {11.5, 53.5}, {5.5, 53.5}, {10.5, 10.5}, {60.5, 120.5}, {8.5, 60.5}}, new String[] {});
    // a fight across the chunk borders x 48 and x 64 (and z 48): one-block and two-block terrain ON the border columns, Normal and Hard
    for (int d = 2; d <= 3; d++) {
      difficulty = d;
      blocks = new int[][] {{63, 0, 40, 64, 0, 70, 1, 0}, {47, 0, 44, 48, 1, 47, 1, 0}, {47, 0, 58, 48, 1, 62, 1, 0}};
      scenario("b34-chunk-border-d" + d, 310 + d, 460, "VVzZZGK", arena, fight);
      scenario("b34-chunk-border-hunt-d" + d, 320 + d, 520, "VVzZZGK", new double[][] {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {10.5, 10.5}, {52.5, 80.5}, {62.5, 58.5}}, hunt);
    }
    difficulty = 3;
    // Hard reinforcements (dark world, base 1.0 as b32-reinforce-d3): the same fight with every chunk loaded and with chunk columns x >= 80 not loaded (ChunkProviderServer.chunkExists false):
    // yq.a picks a site there, World.spawnEntityInWorld refuses the zombie and yq.a still charges both zombies and stops searching.
    blocks = new int[][] {}; light = 0; reinforce = 1.0;
    String[] reinfScript = {"0 walk 7 -0.08 -0.04", "60 walk 7 0 0", "80 hit 3 7 1.0 player", "100 hit 3 7 1.0 player", "120 hit 2 7 1.0 player", "140 hit 3 7 1.0 player", "160 hit 2 7 1.0 player", "180 hit 3 7 1.0 player", "200 hit 0 4 1.0 mob"};
    for (int sd = 0; sd < 3; sd++) {
      unloadedChunks = new int[][] {};
      scenario("b34-reinforce-loaded-" + sd, 330 + sd, 420, "VVzZZGK", arena, reinfScript);
      java.util.List<int[]> east = new ArrayList<>();
      for (int cx = 5; cx <= 9; cx++) for (int cz = -2; cz <= 6; cz++) east.add(new int[] {cx, cz});
      unloadedChunks = east.toArray(new int[0][]);
      scenario("b34-reinforce-unloaded-" + sd, 330 + sd, 420, "VVzZZGK", arena, reinfScript);
    }
    unloadedChunks = new int[][] {}; light = 15; reinforce = 0;
    // cobblestone walls (renderType 32) and nether fences (113): a 1.5-high line with a gap at z 52 (zombies and the golem path through it or hop; nothing climbs a wall block)
    for (int k = 0; k < 2; k++) {
      int id = k == 0 ? 139 : 113; String nm = k == 0 ? "wall" : "nether-fence";
      blocks = new int[][] {{58, 0, 44, 58, 1, 60, id, 0}, {58, 0, 52, 58, 1, 52, 0, 0}};
      scenario("b34-" + nm + "-gap-d3", 340 + k, 460, "VVzZZGK", arena, fight33);
      blocks = new int[][] {{58, 0, 40, 58, 1, 70, id, 0}};
      scenario("b34-" + nm + "-closed-d3", 342 + k, 460, "VVzZZGK", arena, fight33);
      scenario("b34-" + nm + "-hunt-d3", 344 + k, 520, "VVzZZGK", farGolem, hunt33);
    }
    // arrows into cobweb: bow skeletons east of a web screen shoot at the player and villagers west of it (as b32-arrows-*)
    blocks = new int[][] {{60, 0, 48, 60, 2, 60, 30, 0}};
    scenario("b34-arrows-cobweb-d3", 350, 300, "VVGBBB", new double[][] {{54.5, 52.5}, {54.5, 54.5}, {10.5, 10.5}, {66.5, 52.5}, {66.5, 54.5}, {68.5, 53.5}, {52.5, 53.5}}, new String[] {"150 hit 3 6 1.0 player"});
    // mobs thrown into the air above a web pad: they fall into cobweb (Entity.isInWeb slows the fall to 5 %, and the web blocks a walk) while the fight goes on
    blocks = new int[][] {{58, 0, 48, 62, 2, 56, 30, 0}};
    scenario("b34-web-fall-d3", 351, 460, "VVzZZGK", arena, new String[] {"20 move 2 60.5 52.5 12", "30 move 3 59.5 50.5 9", "40 move 0 61.5 54.5 7", "60 move 4 58.5 54.5 20", "80 hit 3 7 5.0 player", "120 hit 3 7 5.0 player"});
    blocks = new int[][] {{58, 0, 48, 62, 0, 56, 30, 0}};
    scenario("b34-web-fall-shallow-d3", 352, 460, "VVzZZGK", arena, new String[] {"20 move 2 60.5 52.5 9", "30 move 3 59.5 50.5 6", "40 move 0 61.5 54.5 5", "80 hit 3 7 5.0 player", "120 hit 3 7 5.0 player"});
    // Batch 35 (names b35-*): the same real-ChunkCache arenas, plus the path point count of every native search (record field `searches`: [tick, points the PathFinder created, 1 if it returned a path]).
    // Stacked storeys: four stone slabs (y 3, 7, 11 on x 20..80, z 20..86; the probe floor y -1 is storey 0) joined by one-block step ramps through holes in the slabs, so every storey is a large walkable
    // plane inside a zombie's range-40 sphere around a target on the top storey. Step ramps (4 steps of 1 block) go 0 to 1 at x 34, 1 to 2 at x 60 and 2 to 3 at x 34 (z 40/60/60).
    difficulty = 3; light = 15; reinforce = 0; unloadedChunks = new int[][] {};
    java.util.function.IntFunction<int[][]> storeysOf = n -> {
      java.util.List<int[]> st = new ArrayList<>();
      for (int k = 1; k < n; k++) st.add(new int[] {20, 4 * k - 1, 20, 80, 4 * k - 1, 86, 1, 0});
      int[][] rampAt = {{34, 40}, {60, 60}, {34, 60}};
      for (int k = 0; k + 1 < n; k++) { int[] rp = rampAt[k % 3]; int y0 = 4 * k; st.add(new int[] {rp[0], y0 + 3, rp[1], rp[0] + 2, y0 + 3, rp[1] + 1, 0, 0}); for (int i = 0; i < 4; i++) st.add(new int[] {rp[0] + i, y0, rp[1], rp[0] + i, y0 + i, rp[1] + 1, 1, 0}); }
      return st.toArray(new int[0][]);
    };
    int[][] storeys = storeysOf.apply(4), tower = storeysOf.apply(7);
    // a sealed 3x3 stone cell on storey 1 (interior x 48..50, z 52..54, y 4..6; the slab above is its roof)
    java.util.function.IntFunction<int[][]> cellAt = y -> new int[][] {{47, y, 51, 51, y + 2, 55, 1, 0}, {48, y, 52, 50, y + 2, 54, 0, 0}};
    java.util.function.Function<int[][][], int[][]> cat = parts -> { java.util.List<int[]> all = new ArrayList<>(); for (int[][] p : parts) for (int[] b : p) all.add(b); return all.toArray(new int[0][]); };
    double[][] cellPos = {{49.5, 53.5, 4}, {49.5, 53.5, 4}, {27.5, 53.5}, {24.5, 56.5, 8}, {30.5, 50.5}, {10.5, 10.5}, {60.5, 120.5}, {8.5, 150.5}};
    // (A zombie only picks a target within 4 blocks above or below it, so the villagers sit one storey up and the zombies on the storeys beside them.)
    blocks = cat.apply(new int[][][] {storeys, cellAt.apply(4)});
    scenario("b35-storeys-sealed-d3", 400, 500, "VVzZZGK", cellPos, new String[] {"250 hit 1 3 30.0 mob"});
    // the same cell with a doorway (x 47, z 53, y 4..5 open): the zombies find the way up the ramps
    blocks = cat.apply(new int[][][] {storeys, cellAt.apply(4), new int[][] {{47, 4, 53, 47, 5, 53, 0, 0}}});
    scenario("b35-storeys-open-d3", 401, 600, "VVzZZGK", cellPos, new String[] {"250 hit 1 3 30.0 mob"});
    // zombies on the first storey hunting a player on the ground (a long way down the ramp) while the villagers stand beside them
    double[][] down = {{45.5, 53.5, 4}, {45.5, 56.5, 4}, {50.5, 70.5, 4}, {40.5, 70.5, 4}, {70.5, 70.5, 4}, {10.5, 10.5}, {60.5, 120.5}, {30.5, 53.5}};
    blocks = storeys;
    scenario("b35-storeys-down-d3", 402, 600, "VVzZZGK", down, new String[] {"0 walk 7 0.05 0.02", "120 walk 7 0 0", "250 hit 1 3 30.0 mob"});
    scenario("b35-storeys-down-d2", 403, 600, "VVzZZGK", down, new String[] {"0 walk 7 0.05 0.02", "120 walk 7 0 0", "250 hit 1 3 30.0 mob"});
    // a seven-storey tower (the sphere of range 40 around a sealed villager on storey 3 holds seven walkable planes): the largest realistic flood
    double[][] towerPos = {{49.5, 53.5, 12}, {49.5, 53.5, 12}, {27.5, 53.5, 8}, {24.5, 56.5, 16}, {30.5, 50.5, 12}, {10.5, 10.5}, {60.5, 120.5}, {8.5, 150.5}};
    blocks = cat.apply(new int[][][] {tower, cellAt.apply(12)});
    scenario("b35-tower-sealed-d3", 404, 500, "VVzZZGK", towerPos, new String[] {"250 hit 1 3 30.0 mob"});
    // Zombie follow range. EntityZombie.onSpawnWithEgg adds a "Random zombie-spawn bonus" (operation 2, d0 = nextDouble * 1.5 * local difficulty, kept above 1) on top of the spawn bonus, so a Hard zombie in a well-played chunk has
    // followRange (40 + bonus) * (1 + d0): about 80 to 130, not 40 to 45. A zombie then searches a sphere of that radius around a sealed target: the record sets generic.followRange (field `follow`) on every zombie.
    blocks = new int[][] {{47, 0, 51, 51, 2, 55, 1, 0}, {48, 0, 52, 50, 2, 54, 0, 0}, {47, 3, 51, 51, 3, 55, 1, 0}};
    double[][] farSealed = {{49.5, 53.5}, {49.5, 53.5}, {49.5, 120.5}, {-30.5, 53.5}, {49.5, 190.5}, {10.5, 10.5}, {60.5, 120.5}, {8.5, 150.5}};
    for (double fr : new double[] {80, 100, 130}) {
      follow = fr;
      scenario("b35-follow" + (int) fr + "-sealed-d3", 410 + (int) fr, 300, "VVzZZGK", farSealed, new String[] {"150 hit 1 3 30.0 mob"});
    }
    follow = 0;
    blocks = new int[][] {};
    difficulty = 2;
    // Batch 36 (names b36-*): EntityZombie.onSpawnWithEgg's chicken jockeys. "t spawn x z y yaw" places a zombie, calls World.spawnEntityInWorld and then onSpawnWithEgg(null); the child roll (World.rand nextFloat < 0.05)
    // and the jockey rolls that follow are on World.rand, which VillageLiveProbe.newCollection seeds with the record's seed. The seeds below were found with the port's own draw order and are confirmed by the record
    // (`spawns`: [tick, spawned, child, 0 none / 1 nearby chicken / 2 new chicken, nearby chicken index, new chicken spawned, zombie Entity.rand seed]). Chickens (C) lay on the egg timer set by `egg`.
    difficulty = 3; light = 15; reinforce = 0; unloadedChunks = new int[][] {}; blocks = new int[][] {}; follow = 0;
    java.util.List<int[]> eastGone = new ArrayList<>();
    for (int cx = 5; cx <= 9; cx++) for (int cz = -2; cz <= 6; cz++) eastGone.add(new int[] {cx, cz});
    int[][] east = eastGone.toArray(new int[0][]);
    eggTimer = 90;
    double[][] nearChickens = {{52.5, 52.5}, {54.5, 52.5}, {66.5, 51.5}, {46.5, 51.5}, {52.5, 80.5}, {76.5, 61.5}, {73.5, 58.5}, {62.5, 58.5}}; // chickens 5 blocks from the spawn site (75.5, 60.5), one of them half a block above ground level of the other
    double[][] farChickens = {{52.5, 52.5}, {54.5, 52.5}, {66.5, 51.5}, {46.5, 51.5}, {52.5, 80.5}, {76.5, 70.5}, {70.5, 52.5}, {62.5, 58.5}};
    double[][] eastChickens = {{52.5, 52.5}, {54.5, 52.5}, {66.5, 51.5}, {46.5, 51.5}, {52.5, 80.5}, {91.5, 61.5}, {88.5, 58.5}, {62.5, 58.5}};
    String[] jockeyOps = {"3 spawn 75.5 60.5 0 90"}, eastOps = {"3 spawn 90.5 60.5 0 90"};
    scenario("b36-jockey-nearby-d3", 218, 300, "VVZGKCC", nearChickens, jockeyOps);
    scenario("b36-jockey-nearby-none-d3", 113, 300, "VVZGKCC", farChickens, jockeyOps);
    scenario("b36-jockey-new-d3", 668, 300, "VVZGKCC", farChickens, jockeyOps);
    unloadedChunks = east;
    scenario("b36-jockey-new-unloaded-d3", 668, 300, "VVZGKCC", eastChickens, eastOps);
    scenario("b36-jockey-nearby-unloaded-d3", 113, 300, "VVZGKCC", eastChickens, eastOps);
    unloadedChunks = new int[][] {};
    eggTimer = 6000; difficulty = 3;
    // Held-item swaps: EntityLivingBase.onUpdate compares each slot with the previous update's stack and moves the item's attribute modifiers (a sword's +4 damage and material bonus) in or out of the attribute map before
    // onLivingUpdate. "equip" (before the tick) takes effect in that mob's update of the same tick, "equipmid k i item" (after mob k's update, as a loot pickup does) in its next one.
    blocks = new int[][] {};
    String[] swords = {"0 walk 7 -0.08 -0.04", "60 walk 7 0 0", "20 equip 3 276", "70 equipmid 2 4 267", "80 hit 3 7 5.0 player", "120 hit 3 7 5.0 player", "130 equip 3 0", "135 equipmid 3 3 268", "150 hit 0 4 1.0 mob", "200 equip 4 0", "210 equip 4 272", "260 equipmid 4 2 276"};
    scenario("b36-sword-swap-d3", 4600, 360, "VVzZZGK", arena, swords);
    scenario("b36-sword-swap-d2", 4601, 360, "VVzZZGK", arena, swords);
    // a skeleton with a sword melees (AttackOnCollide 1.2) and swaps it for nothing and back mid-fight, hurting the player it reaches
    scenario("b36-sword-skeleton-d3", 4602, 320, "VVzZZGK", new double[][] {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {46.5, 51.5}, {58.5, 58.5}, {60.5, 60.5}}, new String[] {"0 equip 6 267", "60 equip 6 276", "120 equip 6 0", "160 equip 6 268", "220 equipmid 5 6 276"});
    difficulty = 3;
    // Gates and doors on slopes. The east half (x 58..80, z 40..70) is raised one block (stone at y 0, mobs stand at y 1), so every approach to the villagers is a one-block step.
    int[][] plateau = {{58, 0, 40, 80, 0, 70, 1, 0}};
    double[][] up = {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5, 1}, {68.5, 55.5, 1}, {62.5, 47.5, 1}, {46.5, 51.5}, {52.5, 80.5}, {62.5, 58.5, 1}};
    // a fence line standing on the plateau (x 62) with a gate at z 52: closed (go round, or hop the step), open
    for (int k = 0; k < 2; k++) {
      String g = k == 0 ? "closed" : "open";
      blocks = cat.apply(new int[][][] {plateau, new int[][] {{62, 1, 44, 62, 2, 60, 85, 0}, {62, 1, 52, 62, 2, 52, 0, 0}, {62, 1, 52, 62, 1, 52, 107, k == 0 ? 1 : 5}}});
      scenario("b36-slope-gate-" + g + "-d3", 4610 + k, 460, "VVzZZGK", up, fight33);
      scenario("b36-slope-gate-" + g + "-hunt-d3", 4612 + k, 520, "VVzZZGK", new double[][] {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5, 1}, {68.5, 55.5, 1}, {62.5, 47.5, 1}, {10.5, 10.5}, {52.5, 80.5}, {62.5, 58.5, 1}}, hunt33);
    }
    // a gate on the step itself (the fence line on the plateau's edge column x 58, the gate at z 52 on the plateau) and a gate one block below the plateau (ground level, x 56) with zombies coming off the step
    blocks = cat.apply(new int[][][] {plateau, new int[][] {{58, 1, 44, 58, 2, 60, 85, 0}, {58, 1, 52, 58, 2, 52, 0, 0}, {58, 1, 52, 58, 1, 52, 107, 5}}});
    scenario("b36-slope-gate-edge-d3", 4614, 460, "VVzZZGK", up, fight33);
    blocks = cat.apply(new int[][][] {plateau, new int[][] {{56, 0, 44, 56, 1, 60, 85, 0}, {56, 0, 52, 56, 1, 52, 0, 0}, {56, 0, 52, 56, 0, 52, 107, 1}}});
    scenario("b36-slope-gate-foot-d3", 4615, 460, "VVzZZGK", up, fight33);
    // the villagers' house on a raised base: x 47..58 stone at y 0, walls y 1..3 on x 49..56, z 49..56, the door at x 56 z 52 (y 1 and 2) one block above the ground outside; the zombies outside climb the step
    int[][] baseHouse = {{47, 0, 47, 58, 0, 58, 1, 0}, {49, 1, 49, 56, 3, 49, 4, 0}, {49, 1, 56, 56, 3, 56, 4, 0}, {49, 1, 50, 49, 3, 55, 4, 0}, {56, 1, 50, 56, 3, 55, 4, 0}, {49, 4, 49, 56, 4, 56, 4, 0}};
    double[][] inHouse = {{52.5, 52.5, 1}, {54.5, 53.5, 1}, {64.5, 51.5}, {68.5, 55.5}, {62.5, 47.5}, {46.5, 40.5}, {52.5, 80.5}, {62.5, 58.5}};
    for (int k = 0; k < 2; k++) {
      blocks = cat.apply(new int[][][] {baseHouse, new int[][] {{56, 1, 52, 56, 1, 52, 64, k == 0 ? 0 : 4}, {56, 2, 52, 56, 2, 52, 64, 8}}});
      scenario("b36-slope-door-" + (k == 0 ? "closed" : "open") + "-d3", 4616 + k, 500, "VVzZZGK", inHouse, hunt33);
    }
    // a ramp of three one-block steps up to the plateau door: the zombie that breaks doors (Hard) and the others
    blocks = cat.apply(new int[][][] {baseHouse, new int[][] {{56, 1, 52, 56, 1, 52, 64, 0}, {56, 2, 52, 56, 2, 52, 64, 8}, {57, 1, 52, 58, 1, 52, 1, 0}}});
    scenario("b36-slope-door-step-d3", 4618, 500, "VVzZZGK", new double[][] {{52.5, 52.5, 1}, {54.5, 53.5, 1}, {64.5, 52.5}, {68.5, 55.5}, {62.5, 47.5}, {46.5, 40.5}, {52.5, 80.5}, {62.5, 58.5}}, hunt33);
    // villagers fleeing across storeys (b35's slabs and ramps): zombies on the villagers' storey (1), below (0) and above (2); the golem is a long way off
    blocks = storeysOf.apply(3);
    double[][] flee = {{45.5, 53.5, 4}, {47.5, 56.5, 4}, {52.5, 53.5, 4}, {45.5, 62.5, 0}, {46.5, 50.5, 8}, {10.5, 10.5}, {60.5, 120.5}, {30.5, 53.5}};
    scenario("b36-flee-storeys-d3", 4620, 420, "VVzZZGK", flee, new String[] {"0 walk 7 0.05 0.02", "120 walk 7 0 0"});
    scenario("b36-flee-storeys-hit-d3", 4621, 420, "VVzZZGK", flee, new String[] {"0 walk 7 0.05 0.02", "120 walk 7 0 0", "150 hit 1 3 30.0 mob"});
    blocks = storeysOf.apply(3);
    scenario("b36-flee-ramp-d3", 4622, 500, "VVzZZGK", new double[][] {{33.5, 41.5, 4}, {35.5, 44.5, 4}, {36.5, 40.5, 4}, {30.5, 40.5, 0}, {37.5, 47.5, 8}, {10.5, 10.5}, {60.5, 120.5}, {30.5, 53.5}}, new String[] {"0 walk 7 0.05 0.02", "120 walk 7 0 0"});
    blocks = new int[][] {};
    // Batch 37 (names b37-*): see the scenarios below.
    difficulty = 3; blocks = new int[][] {}; eggTimer = 90;
    scenario("b37-chicken-wander-1406", 1406, 300, "VVZGKCC", nearChickens, new String[] {});
    scenario("b37-jockey-nearby-113-d3", 113, 300, "VVZGKCC", nearChickens, jockeyOps);
    // Chicken wander targets underground: the probe floor (y < 0) is stone, so every try has the same getBlockPathWeight (brightness - 0.5) and the first one wins, a target below the mob when its dy is negative; the partial path
    // goes to the reachable cell nearest the target. (The port replays this world with a stone floor: its first replay floor was the port's grass id 1, which made tries with a floor under them weigh 10.)
    for (int sd : new int[] {1401, 1402, 1408, 1413}) scenario("b37-chicken-wander-" + sd, sd, 300, "VVZGKCC", nearChickens, new String[] {});
    // the same two seeds over a grass patch (the weight of a try with grass below it is 10, so those tries win over stone ones)
    blocks = new int[][] {{58, -1, 48, 90, -1, 70, 2, 0}};
    for (int sd : new int[] {1402, 1413}) scenario("b37-chicken-wander-grass-" + sd, sd, 300, "VVZGKCC", nearChickens, new String[] {});
    blocks = new int[][] {};
    // Skeleton spider jockeys: "t spawnspider x z y yaw" (SpawnerAnimals' order). World.rand rolls the 1-in-100 jockey first; on Hard a roll below 0.1 * regional difficulty (record field `local`; 0 in the other records) gives the spider a potion effect.
    // Seeds were found with the port's draw order and are confirmed by the records (`mobs`: [tick, 0 spider / 1 skeleton, x, y, z, Entity.rand seed, yaw, mount's index among them, movement speed, health]).
    double[][] spiderArena = {{52.5, 52.5}, {54.5, 52.5}, {66.5, 51.5}, {36.5, 100.5}, {46.5, 51.5}, {52.5, 80.5}, {10.5, 10.5}, {62.5, 58.5}};
    double[][] spiderFarGolem = {{52.5, 52.5}, {54.5, 52.5}, {66.5, 51.5}, {10.5, 130.5}, {46.5, 51.5}, {52.5, 80.5}, {10.5, 10.5}, {62.5, 58.5}};
    String[] spiderOps = {"3 spawnspider 30.5 100.5 0 90"};
    // (the jockey and effect seeds were found with the port's replay of this world, whose World.rand has drawn before the spawn tick; the records confirm them)
    difficulty = 2;
    scenario("b37-spider-jockey-d2-47", 47, 80, "VVZGKKK", spiderFarGolem, spiderOps);
    difficulty = 3; local = 1.5;
    scenario("b37-spider-jockey-speed-2231", 2231, 80, "VVZGKKK", spiderFarGolem, spiderOps);
    scenario("b37-spider-jockey-regen-1713", 1713, 80, "VVZGKKK", spiderFarGolem, spiderOps);
    scenario("b37-spider-jockey-invisible-972", 972, 80, "VVZGKKK", spiderFarGolem, spiderOps);
    scenario("b37-spider-jockey-strength-1003", 1003, 80, "VVZGKKK", spiderFarGolem, spiderOps);
    scenario("b37-spider-effect-nojockey-4", 4, 80, "VVZGKKK", spiderFarGolem, spiderOps);
    // the golem inside its village walks to a spider at the village edge (its target selector takes any IMob inside its home area) and hits it: the spider's motion, health and the skeleton riding it follow
    double[][] spiderVillage = {{52.5, 52.5}, {54.5, 52.5}, {66.5, 51.5}, {47.5, 46.5}, {46.5, 51.5}, {52.5, 80.5}, {10.5, 10.5}, {66.5, 70.5}};
    scenario("b37-spider-jockey-golem-1713", 1713, 80, "VVZGKKK", spiderVillage, new String[] {"3 spawnspider 40.5 46.5 0 90", "30 hitmob 1 2.0 player", "50 hitmob 1 1.0 player"});
    local = 0; difficulty = 2;
    // Batch 38 (names b38-*): the legacy EntityCreature AI of the spider (S), cave spider (T) and zombie pigman (P) built bare and ticked from the start. A legacy mob's row target (element 4) is
    // EntityCreature.entityToAttack. `bright` is the light level World.getLightBrightness answers (the real table, the spider's night test is brightness < 0.5), `patches` dark or lit columns; the record also
    // lists the player's Poison duration per tick (`poison`). The player (the last entity) is never ticked; its hits are scripted.
    difficulty = 2; blocks = new int[][] {}; eggTimer = 6000;
    double[][] farPlayer = {{60.5, 60.5}, {10.5, 10.5}};
    bright = 15;
    for (int sd : new int[] {3801, 3802}) scenario("b38-spider-wander-day-" + sd, sd, 480, "S", farPlayer, new String[] {});
    bright = 3;
    for (int sd : new int[] {3803, 3804}) scenario("b38-spider-wander-night-" + sd, sd, 480, "S", farPlayer, new String[] {});
    // getBlockPathWeight is 0.5 - brightness: in the dark columns a wander try weighs 0.5 - 0.05, in the lit ones 0.5 - 0.62, so the first dark try wins (and by day a dark column beats the lit ground)
    bright = 13; patches = new int[][] {{54, 54, 62, 62, 3}};
    scenario("b38-spider-wander-dark-patch-3805", 3805, 480, "S", new double[][] {{58.5, 58.5}, {10.5, 10.5}}, new String[] {});
    bright = 15; patches = new int[][] {{66, 54, 74, 66, 2}};
    scenario("b38-spider-wander-day-dark-patch-3806", 3806, 480, "S", new double[][] {{60.5, 60.5}, {10.5, 10.5}}, new String[] {});
    // a spider that sees the player in the dark hunts it (findPlayerToAttack, path to it, leaps at 2 to 6 blocks one tick in ten, melee within 2): the player stands still, then walks
    bright = 3; patches = new int[][] {};
    scenario("b38-spider-hunt-night-3811", 3811, 400, "S", new double[][] {{60.5, 60.5}, {70.5, 64.5}}, new String[] {"150 walk 1 -0.06 -0.04", "260 walk 1 0 0"});
    scenario("b38-spider-hunt-night-3812", 3812, 400, "S", new double[][] {{60.5, 60.5}, {66.5, 70.5}}, new String[] {"100 walk 1 0.05 -0.05", "220 walk 1 0 0"});
    // the same player in daylight is ignored; a hit makes it the target and each attack then rolls the one-in-a-hundred forget (brightness > 0.5)
    bright = 15;
    scenario("b38-spider-day-ignores-3813", 3813, 200, "S", new double[][] {{60.5, 60.5}, {64.5, 62.5}}, new String[] {});
    scenario("b38-spider-day-hit-forgets-3814", 3814, 500, "S", new double[][] {{60.5, 60.5}, {65.5, 62.5}}, new String[] {"10 hit 0 1 1.0 player"});
    // hit at night from far outside the 16 block range: it hunts the player anyway (entityToAttack), searching with range 16
    bright = 3;
    scenario("b38-spider-hit-far-night-3815", 3815, 400, "S", new double[][] {{60.5, 60.5}, {84.5, 60.5}}, new String[] {"20 hit 0 1 1.0 player"});
    scenario("b38-spider-hit-near-night-3816", 3816, 400, "S", new double[][] {{60.5, 60.5}, {72.5, 66.5}}, new String[] {"20 hit 0 1 2.0 player", "120 hit 0 1 2.0 player"});
    // the player stays out of the dark spider's 16 blocks and a second spider's: two spiders, one sees it, one is hit
    scenario("b38-spiders-two-night-3817", 3817, 400, "SS", new double[][] {{60.5, 60.5}, {64.5, 74.5}, {78.5, 66.5}}, new String[] {"30 hit 1 2 1.0 player"});
    // a spider on one side of a long wall: the partial path leads it into the wall and it climbs
    blocks = new int[][] {{66, 0, 20, 66, 4, 100, 1, 0}};
    scenario("b38-spider-wall-night-3818", 3818, 300, "S", new double[][] {{72.5, 60.5}, {58.5, 60.5}}, new String[] {});
    blocks = new int[][] {};
    // a golem hits the spider (a mob damage source): it turns on the golem; and the golem inside its village walks to the spider itself
    scenario("b38-spider-golem-hit-night-3821", 3821, 300, "VVSGKK", new double[][] {{52.5, 52.5}, {54.5, 52.5}, {58.5, 46.5}, {62.5, 46.5}, {10.5, 130.5}, {52.5, 80.5}, {10.5, 10.5}}, new String[] {"20 hit 2 3 1.0 mob"});
    scenario("b38-spider-golem-village-3822", 3822, 300, "VVSGKK", new double[][] {{52.5, 52.5}, {54.5, 52.5}, {45.5, 44.5}, {47.5, 46.5}, {10.5, 130.5}, {52.5, 80.5}, {10.5, 10.5}}, new String[] {});
    // cave spider: poison for 7 s (Normal) or 15 s (Hard) on each hit, none on Easy
    for (int d = 1; d <= 3; d++) {
      difficulty = d;
      scenario("b38-cave-spider-night-d" + d, 3830 + d, 300, "T", new double[][] {{60.5, 60.5}, {68.5, 64.5}}, new String[] {"120 walk 1 -0.05 -0.03", "200 walk 1 0 0"});
    }
    difficulty = 2;
    bright = 15;
    scenario("b38-cave-spider-day-hit-3834", 3834, 300, "T", new double[][] {{60.5, 60.5}, {64.5, 62.5}}, new String[] {"10 hit 0 1 1.0 player"});
    // zombie pigmen: a player's hit angers the one hit and every pigman within 32 blocks (its target is the player at once, with the boost), the far one stays calm until it is hit itself
    bright = 15;
    double[][] herd = {{60.5, 60.5}, {64.5, 58.5}, {98.5, 60.5}, {66.5, 66.5}};
    scenario("b38-pigman-idle-3841", 3841, 400, "PPP", new double[][] {{60.5, 60.5}, {64.5, 58.5}, {98.5, 60.5}, {10.5, 10.5}}, new String[] {});
    scenario("b38-pigman-anger-group-3842", 3842, 450, "PPP", herd, new String[] {"10 hit 0 3 1.0 player", "150 walk 3 0.05 0.03", "220 walk 3 0 0", "260 hit 2 3 1.0 player"});
    difficulty = 3;
    scenario("b38-pigman-anger-group-d3-3843", 3843, 450, "PPP", herd, new String[] {"10 hit 0 3 1.0 player", "150 walk 3 0.05 0.03", "220 walk 3 0 0", "260 hit 2 3 1.0 player"});
    difficulty = 1;
    scenario("b38-pigman-anger-group-d1-3844", 3844, 300, "PPP", herd, new String[] {"10 hit 0 3 1.0 player"});
    // The spider jockeys of batch 37 past tick 80: the same spawn script and seeds (the jockey and potion rolls), 450 ticks, the spider on its legacy AI. By day it wanders and keeps the skeleton on its back;
    // at night (bright 3) it spawns 12 blocks from the player and hunts; a player hit by day makes it hunt too (EntityMob.attackEntityFrom).
    blocks = new int[][] {};
    difficulty = 2; bright = 15; local = 0;
    scenario("b38-spider-jockey-day-d2-47", 47, 450, "VVZGKKK", spiderFarGolem, spiderOps);
    // (night-47 and night-2231 were recorded and dropped: the skeleton's arrow hit its own mount point blank, and Entity.knockBack then draws its direction from Math.random, which no record can replay)
    bright = 3;
    difficulty = 3; local = 1.5;
    scenario("b38-spider-jockey-night-regen-1713", 1713, 450, "VVZGKKK", spiderFarGolem, new String[] {"3 spawnspider 64.5 70.5 0 90", "200 walk 7 -0.05 -0.05", "300 walk 7 0 0"});
    bright = 15;
    scenario("b38-spider-jockey-day-hit-strength-1003", 1003, 450, "VVZGKKK", spiderFarGolem, new String[] {"3 spawnspider 64.5 70.5 0 90", "100 hitmob 0 1.0 player"});
    local = 0; difficulty = 2;
    difficulty = 2; bright = 15; patches = new int[][] {};
    eggTimer = 6000; difficulty = 2;
    difficulty = 2;
    // Batch 39 (names b39-*): the player is in World.playerEntities (the real getClosestVulnerablePlayerToEntity), the creative op, the Math.random log.
    difficulty = 2; local = 0; eggTimer = 6000; bright = 3; patches = new int[][] {}; blocks = new int[][] {};
    // wall climbing: the spider's path ends at the foot of the structure, it collides horizontally there (EntitySpider.onUpdate sets isBesideClimbableBlock to isCollidedHorizontally) and climbs at 0.2
    double[][] west = {{58.5, 60.5}, {66.5, 64.5}};
    int[][] ring3 = {{64, 0, 62, 68, 2, 62, 1, 0}, {64, 0, 66, 68, 2, 66, 1, 0}, {64, 0, 63, 64, 2, 65, 1, 0}, {68, 0, 63, 68, 2, 65, 1, 0}};
    int[][] ring5 = {{64, 0, 62, 68, 4, 62, 1, 0}, {64, 0, 66, 68, 4, 66, 1, 0}, {64, 0, 63, 64, 4, 65, 1, 0}, {68, 0, 63, 68, 4, 65, 1, 0}};
    // a closed ring of stone three blocks high around the player: no gap, no roof (the spider climbs over and drops in; one seed does not move at all), a five high one the spider cannot path to, and a roofed one
    blocks = ring3;
    scenario("b39-spider-ring-3-night-3904", 3904, 300, "S", west, new String[] {});
    scenario("b39-spider-ring-3-east-night-3905", 3905, 300, "S", new double[][] {{74.5, 66.5}, {66.5, 64.5}}, new String[] {});
    scenario("b39-spider-ring-3-night-3906", 3906, 300, "S", west, new String[] {});
    scenario("b39-cave-spider-ring-3-night-3904", 3904, 300, "T", west, new String[] {});
    scenario("b39-cave-spider-ring-3-night-3906", 3906, 300, "T", west, new String[] {});
    blocks = ring5;
    scenario("b39-spider-ring-5-night-3907", 3907, 300, "S", new double[][] {{60.5, 64.5}, {66.5, 64.5}}, new String[] {});
    blocks = new int[][] {{64, 0, 62, 68, 2, 62, 1, 0}, {64, 0, 66, 68, 2, 66, 1, 0}, {64, 0, 63, 64, 2, 65, 1, 0}, {68, 0, 63, 68, 2, 65, 1, 0}, {64, 3, 62, 68, 3, 66, 1, 0}};
    scenario("b39-spider-roofed-night-4003", 4003, 300, "S", west, new String[] {});
    scenario("b39-spider-roofed-night-4001", 4001, 300, "S", west, new String[] {});
    // the player on top of a stone pillar (four and six blocks) or a seven by seven plateau three blocks high: the path ends short of the wall and the spider mostly stays at its foot
    blocks = new int[][] {{66, 0, 64, 66, 3, 64, 1, 0}};
    scenario("b39-spider-pillar-4-night-3901", 3901, 300, "S", new double[][] {{56.5, 70.5}, {66.5, 64.5, 4}}, new String[] {});
    blocks = new int[][] {{66, 0, 64, 66, 5, 64, 1, 0}};
    scenario("b39-spider-pillar-6-night-3903", 3903, 300, "S", new double[][] {{60.5, 60.5}, {66.5, 64.5, 6}}, new String[] {});
    blocks = new int[][] {{66, 0, 64, 66, 4, 64, 1, 0}};
    scenario("b39-cave-spider-pillar-5-night-3901", 3901, 300, "T", new double[][] {{62.5, 62.5}, {66.5, 64.5, 5}}, new String[] {});
    blocks = new int[][] {{63, 0, 61, 69, 2, 67, 1, 0}};
    scenario("b39-spider-plateau-night-4011", 4011, 300, "S", new double[][] {{56.5, 64.5}, {66.5, 64.5, 3}}, new String[] {});
    scenario("b39-cave-spider-plateau-night-4015", 4015, 300, "T", new double[][] {{58.5, 64.5}, {66.5, 64.5, 3}}, new String[] {});
    // a spider killed mid-fight: by one lethal player hit, by three small ones, a cave spider, then the iron golem inside its village, and a jockey spider whose rider falls
    blocks = new int[][] {};
    scenario("b39-spider-killed-player-3911", 3911, 200, "S", new double[][] {{60.5, 60.5}, {64.5, 62.5}}, new String[] {"40 hit 0 1 20.0 player"});
    scenario("b39-spider-killed-player-3912", 3912, 300, "S", new double[][] {{60.5, 60.5}, {70.5, 64.5}}, new String[] {"60 hit 0 1 6.0 player", "90 hit 0 1 6.0 player", "120 hit 0 1 6.0 player"});
    scenario("b39-cave-spider-killed-player-3913", 3913, 200, "T", new double[][] {{60.5, 60.5}, {64.5, 62.5}}, new String[] {"40 hit 0 1 20.0 player"});
    scenario("b39-spider-killed-golem-3921", 3921, 400, "VVSGKK", new double[][] {{52.5, 52.5}, {54.5, 52.5}, {56.5, 44.5}, {62.5, 46.5}, {10.5, 130.5}, {52.5, 80.5}, {10.5, 10.5}}, new String[] {"20 hit 2 3 1.0 mob"});
    scenario("b39-spider-killed-golem-3922", 3922, 400, "VVSGKK", new double[][] {{52.5, 52.5}, {54.5, 52.5}, {45.5, 44.5}, {47.5, 46.5}, {10.5, 130.5}, {52.5, 80.5}, {10.5, 10.5}}, new String[] {"20 hit 2 3 1.0 mob"});
    bright = 15;
    scenario("b39-spider-jockey-killed-day-47", 47, 300, "VVZGKKK", spiderFarGolem, new String[] {"3 spawnspider 64.5 70.5 0 90", "120 hitmob 0 40.0 player"});
    bright = 3;
    scenario("b39-spider-jockey-killed-night-47", 47, 300, "VVZGKKK", spiderFarGolem, new String[] {"3 spawnspider 64.5 70.5 0 90", "200 walk 7 -0.05 -0.05", "260 hitmob 0 40.0 player"});
    // The creative target-clearing rule (td.bq: entityToAttack instanceof EntityPlayerMP && ItemInWorldManager.isCreative()) is bytecode-read only: the probe player extends EntityPlayer, so disableDamage alone never clears the target. Draft records with disableDamage set kept the hunt going; they were dropped because the port models the EntityPlayerMP case.
    // night spider jockeys with the Math.random draws of the arrow hitting its own mount recorded (batch 38 dropped these two)
    difficulty = 2; local = 0; bright = 3;
    scenario("b39-spider-jockey-night-47", 47, 450, "VVZGKKK", spiderFarGolem, new String[] {"3 spawnspider 64.5 70.5 0 90", "200 walk 7 -0.05 -0.05", "300 walk 7 0 0"});
    scenario("b39-spider-jockey-night-2231", 2231, 450, "VVZGKKK", spiderFarGolem, new String[] {"3 spawnspider 64.5 70.5 0 90", "200 walk 7 -0.05 -0.05", "300 walk 7 0 0"});
    bright = 15; difficulty = 2; local = 0;
    // Batch 41 (names b41-*): the player is a real EntityPlayerMP (ServerPlayerProbe) with ItemInWorldManager, so td.bq's creative test and EntityAITarget run as natively.
    difficulty = 2; local = 0; eggTimer = 6000; bright = 3; patches = new int[][] {}; blocks = new int[][] {};
    // creative (ItemInWorldManager.isCreative: PlayerCapabilities.disableDamage): mid-hunt, from the first tick, and back to survival
    scenario("b41-zombie-creative-3000", 3000, 220, "Z", new double[][] {{60.5, 60.5}, {70.5, 64.5}}, new String[] {"60 creative 1 on", "140 creative 1 off"});
    scenario("b41-zombie-creative-start-3001", 3001, 120, "Z", new double[][] {{60.5, 60.5}, {70.5, 64.5}}, new String[] {"0 creative 1 on"});
    scenario("b41-zombie-adventure-3002", 3002, 160, "Z", new double[][] {{60.5, 60.5}, {70.5, 64.5}}, new String[] {"10 adventure 1 on"});
    scenario("b41-skeleton-creative-3003", 3003, 200, "K", new double[][] {{60.5, 60.5}, {70.5, 64.5}}, new String[] {"60 creative 1 on", "140 creative 1 off"});
    scenario("b41-skeleton-bow-creative-3004", 3004, 260, "B", new double[][] {{50.5, 60.5}, {66.5, 64.5}}, new String[] {"90 creative 1 on", "170 creative 1 off"});
    scenario("b41-spider-creative-3005", 3005, 240, "S", new double[][] {{60.5, 60.5}, {70.5, 64.5}}, new String[] {"60 creative 1 on", "140 creative 1 off"});
    scenario("b41-cave-spider-creative-3006", 3006, 240, "T", new double[][] {{60.5, 60.5}, {70.5, 64.5}}, new String[] {"60 creative 1 on", "140 creative 1 off"});
    scenario("b41-spider-creative-start-3007", 3007, 120, "S", new double[][] {{60.5, 60.5}, {66.5, 64.5}}, new String[] {"0 creative 1 on"});
    // invisible (data watcher flag 5): the legacy mobs' World.getClosestVulnerablePlayerToEntity scales the range by 0.7 * max(0.1, armour visibility): a spider sees an invisible player only about a block away; the task-based zombie does not scale
    scenario("b41-spider-invisible-3010", 3010, 200, "S", new double[][] {{60.5, 60.5}, {68.5, 64.5}}, new String[] {"0 invisible 1 on", "100 move 0 67.5 64.5", "130 invisible 1 off"});
    scenario("b41-zombie-invisible-3011", 3011, 200, "Z", new double[][] {{50.5, 60.5}, {70.5, 64.5}}, new String[] {"0 invisible 1 on", "110 invisible 1 off"});
    scenario("b41-zombie-sneak-3012", 3012, 200, "Z", new double[][] {{30.5, 60.5}, {70.5, 64.5}}, new String[] {"0 sneak 1 on", "100 sneak 1 off"});
    scenario("b41-skeleton-invisible-3013", 3013, 200, "K", new double[][] {{54.5, 60.5}, {70.5, 64.5}}, new String[] {"0 invisible 1 on", "110 invisible 1 off"});
    scenario("b41-spider-sneak-3014", 3014, 200, "S", new double[][] {{54.5, 60.5}, {70.5, 64.5}}, new String[] {"0 sneak 1 on", "100 sneak 1 off"});
    // range: a zombie follows to 40 blocks, the legacy mobs look 16 blocks, a silverfish-like 8 (not here)
    scenario("b41-zombie-range-far-3020", 3020, 200, "Z", new double[][] {{20.5, 60.5}, {64.5, 64.5}}, new String[] {"100 move 1 52.5 64.5"});
    scenario("b41-spider-range-far-3021", 3021, 200, "S", new double[][] {{40.5, 60.5}, {64.5, 64.5}}, new String[] {"100 move 1 52.5 64.5"});
    scenario("b41-skeleton-range-far-3022", 3022, 200, "K", new double[][] {{20.5, 60.5}, {64.5, 64.5}}, new String[] {"100 move 1 52.5 64.5"});
    // spider and a player on a pillar (batch 41): one, two and three blocks high, a wider top, and a pillar the player stands next to the edge of; does the spider reach him?
    blocks = new int[][] {{66, 0, 64, 66, 0, 64, 1, 0}};
    scenario("b41-spider-pillar-1-night-3101", 3101, 300, "S", new double[][] {{58.5, 64.5}, {66.5, 64.5, 1}}, new String[] {});
    blocks = new int[][] {{66, 0, 64, 66, 1, 64, 1, 0}};
    scenario("b41-spider-pillar-2-night-3102", 3102, 300, "S", new double[][] {{58.5, 64.5}, {66.5, 64.5, 2}}, new String[] {});
    blocks = new int[][] {{66, 0, 64, 66, 2, 64, 1, 0}};
    scenario("b41-spider-pillar-3-night-3103", 3103, 400, "S", new double[][] {{58.5, 64.5}, {66.5, 64.5, 3}}, new String[] {});
    scenario("b41-cave-spider-pillar-3-night-3104", 3104, 400, "T", new double[][] {{58.5, 64.5}, {66.5, 64.5, 3}}, new String[] {});
    blocks = new int[][] {{65, 0, 63, 67, 2, 65, 1, 0}};
    scenario("b41-spider-pillar-3x3-night-3105", 3105, 400, "S", new double[][] {{58.5, 64.5}, {66.5, 64.5, 3}}, new String[] {});
    blocks = new int[][] {{66, 0, 64, 66, 3, 64, 1, 0}, {66, 0, 65, 66, 3, 65, 1, 0}};
    scenario("b41-spider-pillar-4-wide-night-3106", 3106, 400, "S", new double[][] {{58.5, 64.5}, {66.5, 64.5, 4}}, new String[] {});
    blocks = new int[][] {};
    // 15 small player hits on a villager reach reputation -15: the golem then targets the player; killing the golem costs another 5; a second name takes over the reputation key
    scenario("player-turns-aggressive", 0, 700, open, new String[] {"10 hit 0 7 0.1 player", "31 hit 0 7 0.1 player", "52 hit 0 7 0.1 player", "73 hit 0 7 0.1 player", "94 hit 0 7 0.1 player", "115 hit 0 7 0.1 player", "136 hit 0 7 0.1 player", "157 hit 0 7 0.1 player",
      "178 hit 0 7 0.1 player", "199 hit 0 7 0.1 player", "220 hit 0 7 0.1 player", "241 hit 0 7 0.1 player", "262 hit 0 7 0.1 player", "283 hit 0 7 0.1 player", "304 hit 0 7 0.1 player", "330 move 7 50.5 56.5", "500 hit 4 7 300.0 player", "600 rename alt", "610 hit 1 7 0.1 player"});
    // Batch 85 (names b85-*): a zombie villager whose conversion timer ends (EntityZombie.convertToVillager, yq.cd) while it hunts two villagers. "0 zvillager 1" and "0 convert 1 N": the timer counts one per
    // update (the world double has no iron bars or beds, boost 1), so the conversion runs in the zombie's update of tick N - 1: the new villager joins the list at once, the zombie is set dead, and the rest of that
    // update (AI, attack, push, steps) goes on. The new villager (mobs kind 2) ticks in the same pass; `loot` lists the items and orbs the ticks spawned.
    difficulty = 2; blocks = new int[][] {};
    double[][] convArena = {{52.5, 52.5}, {55.5, 52.5}, {58.5, 52.5}, {10.5, 130.5}, {62.5, 58.5}};
    double[][] convClose = {{52.5, 52.5}, {53.5, 52.5}, {58.5, 52.5}, {10.5, 130.5}, {62.5, 58.5}};
    for (int sd : new int[] {8501, 8502, 8503}) for (int timer : new int[] {1, 12, 30}) scenario("b85-convert-s" + sd + "-t" + timer, sd, 70, "VZVG", sd == 8503 ? convClose : convArena, new String[] {"0 zvillager 1", "0 convert 1 " + timer});
    difficulty = 3;
    scenario("b85-convert-hard-8504-t20", 8504, 70, "VZVG", convClose, new String[] {"0 zvillager 1", "0 convert 1 20"});
    difficulty = 2;
    // the zombie is killed by the player k ticks before (or on) the tick its timer ends (timer 30: tick 29): its corpse still counts the timer down and converts on its own update
    for (int k : new int[] {0, 1, 3, 10, 19, 20, 24}) scenario("b85-convert-dead-k" + k + "-8510", 8510, 70, "VZVG", convArena, new String[] {"0 zvillager 1", "0 convert 1 30", (29 - k) + " hit 1 4 100.0 player"});
    scenario("b85-convert-dead-k0-hit-8511", 8511, 70, "VZVG", convClose, new String[] {"0 zvillager 1", "0 convert 1 30", "29 hit 1 4 100.0 player"});
    // killed with no player hit (recentlyHit 0): no experience; a blow by a villager-less source: the golem is far, so use the zombie's own fire-less death via a mob hit by the other villager
    scenario("b85-convert-dead-mob-8512", 8512, 70, "VZVG", convClose, new String[] {"0 zvillager 1", "0 convert 1 30", "29 hit 1 0 100.0 mob"});
    // killed by its own fire in the update that converts it: hit for 20.75 at tick 5 (health about 0.8 after the zombie armour), set alight at tick 29; the first fire tick (fire 20, 20 % 20 == 0) deals 1 once the hurt window is over
    scenario("b85-convert-fire-8520", 8520, 70, "VZVG", convArena, new String[] {"0 zvillager 1", "0 convert 1 30", "5 hit 1 4 20.75 player", "29 fire 1 1"});
    scenario("b85-convert-fire-nohit-8521", 8521, 70, "VZVG", convClose, new String[] {"0 zvillager 1", "0 convert 1 30", "5 hit 1 0 20.75 mob", "29 fire 1 1"});
    // ... and a tick before the timer ends: the zombie dies of fire at tick 28 and converts as a corpse at tick 29
    scenario("b85-convert-fire-early-8522", 8522, 70, "VZVG", convArena, new String[] {"0 zvillager 1", "0 convert 1 30", "5 hit 1 4 20.75 player", "28 fire 1 1"});
    // Batch 86 mobrec86 (names b86-*, the b85 layout): a villager killed by a zombie, the native EntityZombie.onKillEntity path (yq.a(sv)): on Hard always, on Normal unless the killer's
    // nextBoolean is true, a new EntityZombie takes the villager's place (copyLocationAndAnglesFrom, World.removeEntity of the villager, onSpawnWithEgg, setVillager, setChild
    // for a baby, spawnEntityInWorld, aux SFX 1016); Easy never converts. "kill": a scripted 17.0 blow by the zombie leaves the villager on 3 health, the zombie's own
    // AttackOnCollide hit kills it (both stand in a 2x1 cell walled two high with stone, so the villager cannot flee: EntityAIAvoidEntity finds no target); "blow": a
    // scripted lethal hit by the zombie (causeMobDamage) kills it outright in the open (the same onDeath -> onKillEntity call).
    water = false; light = 15; bright = 15; patches = new int[][] {};
    int[][] pen = {{51, 0, 51, 54, 1, 51, 1, 0}, {51, 0, 53, 54, 1, 53, 1, 0}, {51, 0, 52, 51, 1, 52, 1, 0}, {54, 0, 52, 54, 1, 52, 1, 0}};
    double[][] penPos = {{52.5, 52.5}, {53.5, 52.5}, {10.5, 130.5}}, killPos = {{52.5, 52.5}, {54.5, 52.5}, {10.5, 130.5}};
    for (int d = 1; d <= 3; d++) {
      difficulty = d;
      for (int sd : d == 2 ? new int[] {8601, 8602, 8603, 8604} : new int[] {8601, 8602}) {
        blocks = pen;
        scenario("b86-kill-d" + d + "-" + sd, sd, 50, "VZ", penPos, new String[] {"1 hit 0 1 17.0 mob"});
      }
      blocks = new int[][] {};
      scenario("b86-blow-d" + d + "-8610", 8610, 40, "VZ", killPos, new String[] {"5 hit 0 1 100.0 mob"});
    }
    blocks = new int[][] {};
    // Batch 86 mobrec86: a zombie pigman fight (EntityPigZombie yh, the legacy EntityCreature AI of the b38 records): the player's hit at tick 5 angers it (becomeAngryAt), it runs
    // at the player and strikes (EntityMob.attackEntity, attackTime 20, held still 4 blocks off), and the player's lethal hit at tick 50 kills it: the recentlyHit drops
    // (EntityPigZombie.dropFewItems: rotten flesh and gold nuggets, nextInt(2 + looting) each; dropRareDrop) and the deathTime 20 orbs (experienceValue 5) are `loot`.
    bright = 15;
    double[][] pigPos = {{60.5, 60.5}, {64.5, 60.5}};
    for (int sd : new int[] {8620, 8621, 8622}) scenario("b86-pigman-d2-" + sd, sd, 80, "P", pigPos, new String[] {"5 hit 0 1 1.0 player", "50 hit 0 1 100.0 player"});
    difficulty = 3;
    scenario("b86-pigman-d3-8623", 8623, 80, "P", pigPos, new String[] {"5 hit 0 1 1.0 player", "50 hit 0 1 100.0 player"});
    difficulty = 2;
    difficulty = 2;
    // Batch 87 mobrec87 (names b87-*, the b86 layout). Note: the b86-pigman-d2-* records above ran on Hard (difficulty was still 3 from the conversion loop); their
    // `difficulty` field says so. b87-pigman-normal-* is the Normal record.
    // Zombie pigmen: on Easy and Normal (angered at tick 5, strikes the held player, killed at tick 50); a group of three (the player's hit on pigman 0 angers every
    // EntityPigZombie within the 32-block box (yh.a(ro, float): becomeAngryAt), the far one at x 98.5 stays calm until its own hit; the player kills them one by one);
    // and a pigman killed by an iron golem (EntityAINearestAttackableTarget IMob selector; the golem's hit is causeMobDamage, so EntityMob.attackEntityFrom sets the
    // pigman's entityToAttack to the golem but becomeAngryAt is not called; no recentlyHit: dropFewItems(false), no orbs).
    blocks = new int[][] {}; bright = 15;
    double[][] pigPos87 = {{60.5, 60.5}, {64.5, 60.5}};
    difficulty = 1;
    for (int sd : new int[] {8701, 8702}) scenario("b87-pigman-easy-" + sd, sd, 80, "P", pigPos87, new String[] {"5 hit 0 1 1.0 player", "50 hit 0 1 100.0 player"});
    difficulty = 2;
    scenario("b87-pigman-normal-8703", 8703, 80, "P", pigPos87, new String[] {"5 hit 0 1 1.0 player", "50 hit 0 1 100.0 player"});
    double[][] herd87 = {{60.5, 60.5}, {62.5, 57.5}, {98.5, 60.5}, {64.5, 60.5}};
    for (int sd : new int[] {8710, 8711}) scenario("b87-pigman-group-" + sd, sd, 130, "PPP", herd87, new String[] {"5 hit 0 3 1.0 player", "50 hit 0 3 100.0 player", "60 hit 1 3 100.0 player", "70 hit 2 3 1.0 player", "120 hit 2 3 100.0 player"});
    difficulty = 1;
    scenario("b87-pigman-group-easy-8712", 8712, 100, "PPP", herd87, new String[] {"5 hit 0 3 1.0 player", "60 hit 0 3 100.0 player", "70 hit 1 3 100.0 player"});
    difficulty = 2;
    double[][] golemPos87 = {{60.5, 60.5}, {63.5, 60.5}, {10.5, 130.5}};
    for (int sd : new int[] {8720, 8721, 8722}) scenario("b87-pigman-golem-" + sd, sd, 60, "PG", golemPos87, new String[] {});
    // A villager killed by a baby zombie ("0 baby 1": EntityZombie.setChild) and by a zombie villager ("0 zvillager 1"), the b86 kill set-up: both in the walled 2x1
    // cell, a scripted 17.0 blow by the zombie at tick 1, then its own AttackOnCollide hit kills; EntityZombie.onKillEntity (yq.a(sv)) converts on Hard always, on
    // Normal unless the killer's nextBoolean; Easy never. The new zombie is an adult zombie villager whatever the killer is (the villager is an adult).
    int[][] pen87 = {{51, 0, 51, 54, 1, 51, 1, 0}, {51, 0, 53, 54, 1, 53, 1, 0}, {51, 0, 52, 51, 1, 52, 1, 0}, {54, 0, 52, 54, 1, 52, 1, 0}};
    double[][] penPos87 = {{52.5, 52.5}, {53.5, 52.5}, {10.5, 130.5}};
    for (String kind : new String[] {"baby", "zvillager"}) for (int d = 1; d <= 3; d++) {
      difficulty = d;
      for (int sd : d == 2 ? new int[] {8731, 8732, 8733} : new int[] {8731}) {
        blocks = pen87;
        scenario("b87-" + (kind.equals("baby") ? "babykill" : "zvkill") + "-d" + d + "-" + sd, sd, 30, "VZ", penPos87, new String[] {"0 " + kind + " 1", "1 hit 0 1 17.0 mob"});
      }
    }
    blocks = new int[][] {};
    difficulty = 2;
    // Batch 90 mobrec90 (names b90-*, the b39 layout: plain probe player in World.playerEntities, night, Normal): a skeleton spider jockey (EntitySpider.onSpawnWithEgg, the 1-in-100 roll on World.rand;
    // the seeds are found by trying and confirmed by the record's `mobs`) climbing a wall. The spider spawns west of a stone ring three blocks high around the player, collides with it
    // (isBesideClimbableBlock = isCollidedHorizontally) and climbs at 0.2 with the skeleton riding it (updateRiderPosition each tick), over the ring or against a pillar and a plateau.
    local = 0; eggTimer = 6000; bright = 3; patches = new int[][] {};
    double[][] jockeyArena = {{52.5, 52.5}, {54.5, 52.5}, {10.5, 130.5}, {66.5, 64.5}};
    int[][] ring3j = {{64, 0, 62, 68, 2, 62, 1, 0}, {64, 0, 66, 68, 2, 66, 1, 0}, {64, 0, 63, 64, 2, 65, 1, 0}, {68, 0, 63, 68, 2, 65, 1, 0}};
    blocks = ring3j;
    for (int sd : new int[] {47, 2231, 1713, 972, 1003}) scenario("b90-jockey-ring-3-" + sd, sd, 400, "VVG", jockeyArena, new String[] {"3 spawnspider 58.5 60.5 0 90"});
    blocks = new int[][] {};
    difficulty = 2;
    // Batch 98 mobrec98 (names b98-*, the b90 layout plus a row element 8: every villager's state, see villagerState). Villager-only runs in the village of the arena: a door at (50, 0, 50), a roof over x 40 to 49
    // (the inside of the village), the probe player a plain double far away unless the record talks to a villager. Day and night are switched by the `day` op (the arena starts at night).
    local = 0; eggTimer = 6000; bright = 15; patches = new int[][] {};
    double[][] pair98 = {{58.5, 52.5}, {60.5, 56.5}, {30.5, 30.5}};
    double[][] trio98 = {{58.5, 52.5}, {60.5, 56.5}, {55.5, 60.5}, {30.5, 30.5}};
    for (int sd : new int[] {9801, 9802, 9803}) scenario("b98-night-indoors-" + sd, sd, 500, "VV", pair98, new String[] {});
    for (int sd : new int[] {9804, 9805}) scenario("b98-day-wander-" + sd, sd, 500, "VVV", trio98, new String[] {"0 day on"});
    for (int sd : new int[] {9806, 9807}) scenario("b98-dusk-" + sd, sd, 700, "VV", pair98, new String[] {"0 day on", "250 day off"});
    double[][] doorSide98 = {{52.5, 51.5}, {51.5, 49.5}, {30.5, 30.5}};
    for (int sd : new int[] {9808, 9809}) scenario("b98-door-walk-" + sd, sd, 400, "VV", doorSide98, new String[] {"0 day on"});
    // zombies: a night chase98 (the AvoidEntity task, then MoveIndoors) and a day chase98
    double[][] chase98 = {{52.5, 52.5}, {54.5, 52.5}, {64.5, 51.5}, {30.5, 30.5}};
    scenario("b98-flee-night-9810", 9810, 300, "VVZ", chase98, new String[] {});
    scenario("b98-flee-day-9811", 9811, 300, "VVZ", chase98, new String[] {"0 day on"});
    // breeding: a village of 12 doors (x 50, z 50 + 3 i), two adults, then two adults and a third; the births, the 300-tick run, the 6000-tick parent age
    java.util.ArrayList<int[]> doors1298 = new java.util.ArrayList<>();
    for (int i = 1; i < 12; i++) { doors1298.add(new int[] {50, 0, 50 + 3 * i, 50, 0, 50 + 3 * i, 64, 0}); doors1298.add(new int[] {50, 1, 50 + 3 * i, 50, 1, 50 + 3 * i, 64, 8}); }
    blocks = doors1298.toArray(new int[0][]);
    for (int sd : new int[] {9812, 9813, 9814, 9815, 9816, 9817}) scenario("b98-breed-" + sd, sd, 1800, "VV", pair98, new String[] {"0 day on"});
    scenario("b98-breed-birth-9902", 9902, 2400, "VV", pair98, new String[] {"0 day on"});
    for (int sd : new int[] {9818, 9819}) scenario("b98-breed-three-" + sd, sd, 1800, "VVV", trio98, new String[] {"0 day on"});
    for (int sd : new int[] {9820, 9821}) scenario("b98-child-play-" + sd, sd, 700, "VVV", trio98, new String[] {"0 day on", "0 babyv 2"});
    for (int sd : new int[] {9822}) scenario("b98-child-night-" + sd, sd, 500, "VVV", trio98, new String[] {"0 babyv 2"});
    blocks = new int[][] {};
    // trading: the customer stands still and looks at the player (EntityAITradePlayer, EntityAILookAtTradePlayer), released when the player walks away or the screen closes; then a trade, the 40-tick timer,
    // the restock (max uses, one more offer, Regeneration) and the +1 reputation of the remembered buyer
    double[][] talk98 = {{52.5, 54.5}, {49.5, 54.5}};
    for (int sd : new int[] {9830, 9831}) scenario("b98-trade-look-" + sd, sd, 260, "V", talk98, new String[] {"0 day on", "5 trade 0", "100 untrade 0"});
    scenario("b98-trade-walk-away-9832", 9832, 260, "V", talk98, new String[] {"0 day on", "5 trade 0", "60 walk 1 0.2 0"});
    for (int sd : new int[] {9833, 9834, 9835}) scenario("b98-trade-restock-" + sd, sd, 300, "V", talk98, new String[] {"0 day on", "5 trade 0", "10 buy 0", "15 untrade 0"});
    scenario("b98-trade-restock-open-9836", 9836, 300, "V", talk98, new String[] {"0 day on", "5 trade 0", "10 buy 0", "60 untrade 0"}); // closed after the timer would have run: it waits for the screen
    scenario("b98-trade-night-9837", 9837, 300, "VV", new double[][] {{52.5, 54.5}, {56.5, 56.5}, {49.5, 54.5}}, new String[] {"5 trade 0", "10 buy 0", "40 untrade 0"});
    scenario("b98-trade-child-9838", 9838, 120, "V", talk98, new String[] {"0 babyv 0", "5 trade 0"}); // a trade call on a child (the port's interact refuses it; setCustomer itself does not)
    difficulty = 2;
    // Batch 99 mobrec99 (names b99-*, the b98 layout plus the yaws at the end of each villager's state): villager births in the 12-door village, with the child's head yaw.
    run99();
    difficulty = 2;
    // Batch 100 mobrec100 (names b100-*, the b99 layout plus row element 9: every iron golem's [holdRoseTick, attackTimer]).
    run100();
    difficulty = 2;
  }

  // Batch 100: the rose offering. `rose 2 on` arms the golem's Entity.rand so that EntityAILookAtVillager's nextInt(8000) answers 0 (the draw still happens); the op `rose 2 off` disarms it again.
  static void run100() throws Exception {
    local = 0; eggTimer = 6000; bright = 15; patches = new int[][] {};
    blocks = new int[][] {};
    double[][] near = {{58.5, 52.5}, {60.5, 56.5}, {58.5, 55.5}, {30.5, 30.5}};
    double[][] far = {{58.5, 52.5}, {70.5, 56.5}, {58.5, 55.5}, {30.5, 30.5}};
    for (int sd : new int[] {10001, 10002, 10003}) scenario("b100-rose-child-" + sd, sd, 800, "VVG", near, new String[] {"0 day on", "0 babyv 1", "0 rose 2 on", "9 rose 2 off"});
    for (int sd : new int[] {10004, 10005}) scenario("b100-rose-adults-" + sd, sd, 560, "VVG", near, new String[] {"0 day on", "0 rose 2 on", "9 rose 2 off"});
    scenario("b100-rose-dusk-10006", 10006, 800, "VVG", near, new String[] {"0 day on", "0 babyv 1", "0 rose 2 on", "9 rose 2 off", "60 day off"});
    scenario("b100-rose-far-10007", 10007, 700, "VVG", far, new String[] {"0 day on", "0 babyv 1", "0 rose 2 on", "9 rose 2 off"});
    scenario("b100-rose-night-10008", 10008, 300, "VVG", near, new String[] {"0 babyv 1", "0 rose 2 on", "9 rose 2 off"}); // night: the roll is never drawn
  }

  // Batch 99: births in a village of `doors` doors (door x 50, z 50 + 3 i). Spec "seed:doors:villagers:ticks" (default 2 villagers); B99_SPECS (comma list, development aid) replaces the default specs.
  static void run99() throws Exception {
    local = 0; eggTimer = 6000; bright = 15; patches = new int[][] {};
    double[][] pair = {{58.5, 52.5}, {60.5, 56.5}, {30.5, 30.5}};
    double[][] trio = {{58.5, 52.5}, {60.5, 56.5}, {55.5, 60.5}, {30.5, 30.5}};
    String env = System.getenv("B99_SPECS");
    if (env == null) env = "10072:9:2:800,10321:9:2:720,10130:12:2:1040,10424:12:2:1000,10076:12:2:1560,10130:5:2:1040,10456:12:3:890,10194:12:3:1260";
    for (String t : env.split(",")) {
      String[] a = t.split(":");
      int sd = Integer.parseInt(a[0]), doors = Integer.parseInt(a[1]), vil = Integer.parseInt(a[2]), ticks = Integer.parseInt(a[3]);
      java.util.ArrayList<int[]> list = new java.util.ArrayList<>();
      for (int i = 1; i < doors; i++) { list.add(new int[] {50, 0, 50 + 3 * i, 50, 0, 50 + 3 * i, 64, 0}); list.add(new int[] {50, 1, 50 + 3 * i, 50, 1, 50 + 3 * i, 64, 8}); }
      blocks = list.toArray(new int[0][]);
      scenario("b99-birth-d" + doors + "v" + vil + "-" + sd, sd, ticks, vil == 3 ? "VVV" : "VV", vil == 3 ? trio : pair, new String[] {"0 day on"});
    }
    blocks = new int[][] {};
    // Batch 107 spcopy107 (names b107-*, the b39 layout: plain probe player in World.playerEntities, night, Normal): the revenge target of a zombie hit by a player who stands in the same world at several
    // distances, who is in another dimension (`dim off`: not in World.playerEntities, dimension -1; his coordinates are those of the Nether and still enter every distance and path check), or who is dead
    // (`dead 1`), the placer of primed TNT as far as EntityLivingBase.attackEntityFrom is concerned (the damage source's entity is the player). One zombie at (52.5, 52.5), the player the entity after it.
    difficulty = 2;
    double[][] spc = {{52.5, 52.5}, {0, 0}};
    for (double d : new double[] {8, 20, 35, 39, 41, 45, 60}) {
      double[][] pp = {{52.5, 52.5}, {52.5 + d, 52.5}};
      scenario("b107-same-" + (int) d, 1070 + (int) d, 160, "Z", pp, new String[] {"5 hit 0 1 1.0 player"});
      scenario("b107-otherdim-" + (int) d, 1170 + (int) d, 160, "Z", pp, new String[] {"0 dim off", "5 hit 0 1 1.0 player"});
      scenario("b107-dead-same-" + (int) d, 1270 + (int) d, 160, "Z", pp, new String[] {"0 dead 1", "5 hit 0 1 1.0 player"});
      scenario("b107-dead-otherdim-" + (int) d, 1370 + (int) d, 160, "Z", pp, new String[] {"0 dim off", "0 dead 1", "5 hit 0 1 1.0 player"});
    }
    // the placer moves after the hit: out of range (the target is dropped?), then back; the zombie walks toward his coordinates in between
    double[][] pw = {{52.5, 52.5}, {72.5, 52.5}};
    scenario("b107-otherdim-walk-away", 1470, 260, "Z", pw, new String[] {"0 dim off", "5 hit 0 1 1.0 player", "20 move 1 112.5 52.5", "120 move 1 62.5 52.5"});
    scenario("b107-otherdim-walk-side", 1471, 260, "Z", pw, new String[] {"0 dim off", "5 hit 0 1 1.0 player", "20 move 1 72.5 92.5", "60 move 1 32.5 52.5"});
    // the placer is in the world only from tick 40 (comes back through a portal) while the zombie still has the revenge target (100 ticks)
    scenario("b107-otherdim-return", 1472, 260, "Z", pw, new String[] {"0 dim off", "5 hit 0 1 1.0 player", "40 dim on"});
    blocks = new int[][] {};
    // Batch 108 spcopy108 (names b108-*, the b107 layout): what a mob does when its target is a player who is in another WorldServer (`dim off`) and stands at its coordinates. The target is
    // the revenge target (a hit by the player) as in b107. Z = zombie, K = skeleton with a bow, X = creeper. The player is the entity after them, 1000 health.
    difficulty = 2;
    for (double d : new double[] {3, 8}) {
      double[][] pp = {{52.5, 52.5}, {52.5 + d, 52.5}};
      scenario("b108-zombie-otherdim-" + (int) d, 1080 + (int) d, 200, "Z", pp, new String[] {"0 dim off", "5 hit 0 1 1.0 player"});
      scenario("b108-zombie-same-" + (int) d, 1180 + (int) d, 200, "Z", pp, new String[] {"5 hit 0 1 1.0 player"});
    }
    double[][] pk = {{52.5, 52.5}, {58.5, 52.5}};
    scenario("b108-skeleton-otherdim", 1280, 200, "B", pk, new String[] {"0 dim off", "5 hit 0 1 1.0 player"});
    scenario("b108-skeleton-same", 1281, 200, "B", pk, new String[] {"5 hit 0 1 1.0 player"});
    double[][] pc = {{52.5, 52.5}, {54.5, 52.5}};
    scenario("b108-creeper-otherdim", 1380, 120, "X", pc, new String[] {"0 dim off", "5 hit 0 1 1.0 player"});
    scenario("b108-creeper-same", 1381, 120, "X", pc, new String[] {"5 hit 0 1 1.0 player"});
    // Batch 109 spcopy109 (names b109-*, the b108 layout): the legacy EntityCreature mobs (S spider, T cave spider, P zombie pigman) whose entityToAttack is a player in another WorldServer (`dim off`), or a dead
    // one (`dead 1`), after the player's hit (EntityMob.attackEntityFrom / EntityPigZombie.attackEntityFrom store the damage source's entity). The player stands `d` blocks east, 1000 health.
    difficulty = 2;
    for (String kind : new String[] {"S", "T", "P"}) {
      for (double d : new double[] {3, 8, 20, 60}) {
        double[][] pp = {{52.5, 52.5}, {52.5 + d, 52.5}};
        scenario("b109-" + kind + "-otherdim-" + (int) d, 1090 + (int) d, 200, kind, pp, new String[] {"0 dim off", "5 hit 0 1 1.0 player"});
      }
      double[][] ps = {{52.5, 52.5}, {60.5, 52.5}};
      scenario("b109-" + kind + "-same-8", 1190, 200, kind, ps, new String[] {"5 hit 0 1 1.0 player"});
      scenario("b109-" + kind + "-dead-otherdim-8", 1290, 200, kind, ps, new String[] {"0 dim off", "0 dead 1", "5 hit 0 1 1.0 player"});
      scenario("b109-" + kind + "-otherdim-return", 1390, 200, kind, ps, new String[] {"0 dim off", "5 hit 0 1 1.0 player", "60 dim on"});
    }
    blocks = new int[][] {};
  }
}
