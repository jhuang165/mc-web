import java.lang.reflect.Field;
import java.util.*;

// Batch 108 credit108 (extends Credit107Probe): when does sv.aX() (EntityLivingBase.func_94060_bK, the credit EntityLivingBase.onDeath hands addToPlayerScore) still name the player, in the victim's OWN update.
// A real zombie (yq) victim whose onDeath is replaced by a recorder (it records aX() on entry, which is the first thing sv.a(ro) does, and skips the scoreboard the world double lacks).
// A real EntityPlayerMP double ("alex", PlayerDamageProbe.Player) hits it at tick H. The victim is ticked as World.updateEntityWithOptionalForce does: ++ticksExisted (sa.aa), then sv.C (onEntityUpdate: the fire
// damage of sa.C comes first, then the attackingPlayer countdown and the revenge-target clearing at its end), then rn.g() when ticksExisted % 20 == 0 (sv.h). The kill is a REAL burn: the fire counter set to 20 one tick before,
// so sa.C's own `fire % 20 == 0` calls attackEntityFrom(onFire, 1) on a 1-health zombie inside the victim's update.
//   kind "timing": hit at the end of tick H (after the victim's update) or at the start (before it); the burn kills at tick H+k. Records aX, aR, the revenge target and best (rn.c).
//   kind "respawn": the player hits, is killed (health 0), is replaced by a NEW EntityPlayerMP object of the same profile (a respawn), and the zombie burns to death inside 100 ticks.
// Batch 108 addition, kind "fall": the victim dies of FALL damage (attackEntityFrom(DamageSource.fall, 5) with Entity.fallDistance sa.R = 10) at hit + k, at the place native code applies it:
//   mob victim: moveEntity inside onLivingUpdate (sv.e), which sv.h runs AFTER sa.h (sv.C with its attackingPlayer countdown) and rn.g: so the fall comes after the tick's countdown;
//   player victim, server: NetHandlerPlayServer.processPlayer -> handleFalling -> updateFallState, in the network phase AFTER the whole world update of that tick (same counter state);
//   player victim, single player: moveEntity inside sv.e of the same update (same counter state again).
// Records aX() (the credited player / fighter), the death-message key (rn.b) and its arguments.
public class Credit108Probe {
  public static class Zom extends yq {
    String credit = "none"; int diedAt = -1; String aXId = null;
    Zom(ahb w) { super(w); }
    String key = "none";
    public void a(ro s) { sv x = aX(); credit = x == null ? "null" : id(x); diedAt = aa; key = msg(aW().b()); }
  }
  // A player victim: the death message is recorded as its translation KEY (the world double has no language file), and aX() at the moment onDeath starts.
  public static class P108 extends PlayerDamageProbe.Player {
    static String key; static String fighter; static int diedAt = -1;
    public void a(ro s) { fj m = aW().b(); key = msg(m); sv x = aX(); fighter = x == null ? "null" : id(x); diedAt = aa; }
  }
  static String msg(fj m) { fr c = (fr) m; StringBuilder s = new StringBuilder(c.i()); for (Object o : c.j()) s.append("|").append(o instanceof fj ? ((fj) o).c() : String.valueOf(o)); return s.toString(); }
  static final Map<sv, String> ids = new IdentityHashMap<>();
  static String id(sv e) { return ids.getOrDefault(e, "unknown"); }
  static sv player(String name, long uuid) throws Exception {
    sv a = PlayerDamageProbe.make("player");
    CombatTrackerProbe.u.putObject(a, CombatTrackerProbe.u.objectFieldOffset(PlayerDamageProbe.fd(yz.class, "i")), new com.mojang.authlib.GameProfile(new UUID(0, uuid), name));
    PlayerDamageProbe.pos(a, 66.5, 5.0, 64.5);
    MobMoveProbe.set(a, "b", CombatTrackerProbe.u.allocateInstance(CombatTrackerProbe.PvpFake.class));
    ids.put(a, name + "#" + ids.size());
    return a;
  }
  static Field aa, aR, rev, aS, fire;
  static void tick(Zom z) throws Exception {
    aa.setInt(z, aa.getInt(z) + 1);
    z.C();
    if (aa.getInt(z) % 20 == 0) z.aW().g();
  }
  static String rec(Zom z) throws Exception {
    sv best = z.aW().c();
    return "\"aX\":" + q(z.credit) + ",\"diedAt\":" + z.diedAt + ",\"aR\":" + q(ref(aR.get(z))) + ",\"revenge\":" + q(ref(rev.get(z))) + ",\"best\":" + q(best == null ? "null" : id(best)) + ",\"recentlyHit\":" + aS.getInt(z);
  }
  static String ref(Object o) { return o == null ? "null" : id((sv) o); }
  static String q(String s) { return s == null ? "null" : "\"" + s + "\""; }
  static Zom zombie() throws Exception {
    PlayerDamageProbe.World.cells.clear();
    Zom z = new Zom(PlayerDamageProbe.w);
    PlayerDamageProbe.pos(z, 64.5, 5.0, 64.5);
    MobMoveProbe.set(z, "Z", new Random(7));
    aa.setInt(z, 0);
    return z;
  }
  static void timing(int hitTick, boolean hitAfterUpdate, int k) throws Exception {
    Zom z = zombie(); sv alex = player("Alex", 2);
    int kill = hitTick + k; boolean done = false;
    for (int t = 1; t <= kill + 1 && !done; t++) {
      if (!hitAfterUpdate && t == hitTick) { z.a(ro.a((yz) alex), 3f); z.g(1f); }
      if (t == kill) fire.setInt(z, 20); // sa.e (fire ticks) = 20: sa.C burns this very update (fire % 20 == 0)
      PlayerDamageProbe.World.cells.clear();
      tick(z);
      if (hitAfterUpdate && t == hitTick) { z.a(ro.a((yz) alex), 3f); z.g(1f); }
      if (z.diedAt >= 0) done = true;
    }
    System.out.println("{\"case\":\"timing\",\"hitTick\":" + hitTick + ",\"hit\":\"" + (hitAfterUpdate ? "after" : "before") + "\",\"k\":" + k + ",\"died\":" + done + "," + rec(z) + "}");
  }
  static final int[] KS = { 1, 10, 50, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104 };
  static Field R;
  static void fallMob(boolean hitAfterUpdate, int k) throws Exception {
    Zom z = zombie(); sv alex = player("Alex", 2);
    int hit = 5, kill = hit + k; boolean done = false;
    for (int t = 1; t <= kill + 1 && !done; t++) {
      if (!hitAfterUpdate && t == hit) { z.a(ro.a((yz) alex), 3f); z.g(1f); }
      PlayerDamageProbe.World.cells.clear();
      tick(z);
      if (t == kill) { PlayerDamageProbe.fd(sa.class, "ad").setInt(z, 0); R.setFloat(z, 10f); z.a(ro.h, 5f); R.setFloat(z, 0f); }
      if (hitAfterUpdate && t == hit) { z.a(ro.a((yz) alex), 3f); z.g(1f); }
      if (z.diedAt >= 0) done = true;
    }
    System.out.println("{\"case\":\"fallMob\",\"hit\":\"" + (hitAfterUpdate ? "after" : "before") + "\",\"k\":" + k + ",\"died\":" + done + ",\"key\":" + q(z.key) + "," + rec(z) + "}");
  }
  static void fallPlayer(int k, boolean hitterIsPlayer) throws Exception {
    PlayerDamageProbe.playerClass = P108.class;
    P108.key = null; P108.fighter = null; P108.diedAt = -1;
    sv bob = player("Bob", 3); sv z = hitterIsPlayer ? player("Alex", 2) : CombatTrackerProbe.attacker("zombie"); if (!hitterIsPlayer) ids.put(z, "zombie");
    PlayerDamageProbe.World.cells.clear();
    Field hr = PlayerDamageProbe.fd(sa.class, "ad");
    int H = 5, kill = H + k;
    for (int t = 1; t <= kill + 1 && P108.diedAt < 0; t++) {
      if (hr.getInt(bob) > 0) hr.setInt(bob, hr.getInt(bob) - 1);
      aa.setInt(bob, aa.getInt(bob) + 1);
      bob.C();
      if (aa.getInt(bob) % 20 == 0) bob.aW().g();
      if (t == kill) { hr.setInt(bob, 0); R.setFloat(bob, 10f); bob.a(ro.h, 5f); R.setFloat(bob, 0f); }
      if (t == H) { bob.a(hitterIsPlayer ? ro.a((yz) z) : ro.a(z), 3f); bob.g(1f); }
    }
    System.out.println("{\"case\":\"fallPlayer\",\"hitter\":\"" + (hitterIsPlayer ? "player" : "zombie") + "\",\"k\":" + k + ",\"key\":" + q(P108.key) + ",\"fighter\":" + q(P108.fighter) + ",\"diedAt\":" + P108.diedAt + "}");
    PlayerDamageProbe.playerClass = PlayerDamageProbe.Player.class;
  }
  public static void main(String[] a) throws Exception {
    PlayerDamageProbe.init();
    CombatTrackerProbe.u = PlayerDamageProbe.u;
    aa = PlayerDamageProbe.fd(sa.class, "aa"); aR = PlayerDamageProbe.fd(sv.class, "aR"); rev = PlayerDamageProbe.fd(sv.class, "i"); aS = PlayerDamageProbe.fd(sv.class, "aS"); fire = PlayerDamageProbe.fd(sa.class, "e"); R = PlayerDamageProbe.fd(sa.class, "R");
    for (boolean after : new boolean[] { true, false }) for (int k : KS) fallMob(after, k);
    for (boolean pl : new boolean[] { false, true }) for (int k : KS) fallPlayer(k, pl);
    scoreValues(a.length > 0 ? a[0] : "classes.txt");
  }
  // EntityLivingBase.scoreValue (sv.ba): every concrete sv subclass of the jar with a (World) constructor is built on the world double and its field read. Names that could not be built are listed.
  static void scoreValues(String list) throws Exception {
    Field ba = PlayerDamageProbe.fd(sv.class, "ba");
    int built = 0; List<String> failed = new ArrayList<>(); Map<Integer, List<String>> byValue = new TreeMap<>();
    for (String n : new String(java.nio.file.Files.readAllBytes(java.nio.file.Paths.get(list))).split("\\s+")) {
      if (n.isEmpty()) continue;
      Class<?> c; try { c = Class.forName(n, false, Credit108Probe.class.getClassLoader()); } catch (Throwable t) { continue; }
      if (!sv.class.isAssignableFrom(c) || java.lang.reflect.Modifier.isAbstract(c.getModifiers()) || c == mw.class || c.getName().startsWith("Credit") || c.getName().contains("Probe")) continue;
      try { sv e = (sv) c.getConstructor(ahb.class).newInstance(PlayerDamageProbe.w); byValue.computeIfAbsent(ba.getInt(e), x -> new ArrayList<>()).add(n); built++; } catch (Throwable t) { failed.add(n); }
    }
    StringBuilder out = new StringBuilder("{\"case\":\"scoreValue\",\"built\":" + built + ",\"failed\":" + PlayerDamageProbe.strings(failed) + ",\"byValue\":{");
    boolean first = true; for (Map.Entry<Integer, List<String>> en : byValue.entrySet()) { out.append(first ? "" : ",").append("\"").append(en.getKey()).append("\":").append(PlayerDamageProbe.strings(en.getValue())); first = false; }
    System.out.println(out.append("}}"));
  }
}
