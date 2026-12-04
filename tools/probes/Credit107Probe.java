import java.lang.reflect.Field;
import java.util.*;

// Batch 107 credit107: when does sv.aX() (EntityLivingBase.func_94060_bK, the credit EntityLivingBase.onDeath hands addToPlayerScore) still name the player, in the victim's OWN update.
// A real zombie (yq) victim whose onDeath is replaced by a recorder (it records aX() on entry, which is the first thing sv.a(ro) does, and skips the scoreboard the world double lacks).
// A real EntityPlayerMP double ("alex", PlayerDamageProbe.Player) hits it at tick H. The victim is ticked as World.updateEntityWithOptionalForce does: ++ticksExisted (sa.aa), then sv.C (onEntityUpdate: the fire
// damage of sa.C comes first, then the attackingPlayer countdown and the revenge-target clearing at its end), then rn.g() when ticksExisted % 20 == 0 (sv.h). The kill is a REAL burn: the fire counter set to 20 one tick before,
// so sa.C's own `fire % 20 == 0` calls attackEntityFrom(onFire, 1) on a 1-health zombie inside the victim's update.
//   kind "timing": hit at the end of tick H (after the victim's update) or at the start (before it); the burn kills at tick H+k. Records aX, aR, the revenge target and best (rn.c).
//   kind "respawn": the player hits, is killed (health 0), is replaced by a NEW EntityPlayerMP object of the same profile (a respawn), and the zombie burns to death inside 100 ticks.
public class Credit107Probe {
  public static class Zom extends yq {
    String credit = "none"; int diedAt = -1; String aXId = null;
    Zom(ahb w) { super(w); }
    public void a(ro s) { sv x = aX(); credit = x == null ? "null" : id(x); diedAt = aa; }
  }
  // A player victim: the death message is recorded as its translation KEY (the world double has no language file), and aX() at the moment onDeath starts.
  public static class P107 extends PlayerDamageProbe.Player {
    static String key; static String fighter; static int diedAt = -1;
    public void a(ro s) { fr c = (fr) aW().b(); key = c.i(); sv x = aX(); fighter = x == null ? "null" : id(x); diedAt = aa; }
  }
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
  public static void main(String[] a) throws Exception {
    PlayerDamageProbe.init();
    CombatTrackerProbe.u = PlayerDamageProbe.u;
    aa = PlayerDamageProbe.fd(sa.class, "aa"); aR = PlayerDamageProbe.fd(sv.class, "aR"); rev = PlayerDamageProbe.fd(sv.class, "i"); aS = PlayerDamageProbe.fd(sv.class, "aS"); fire = PlayerDamageProbe.fd(sa.class, "e");
    for (boolean after : new boolean[] { true, false })
      for (int k = 96; k <= 104; k++) timing(5, after, k);
    respawnCases();
    for (int k = 97; k <= 103; k++) playerVictim(k, false);
  }
  // A zombie hits the player at tick H (after the player's update); the player's health is left at 1; the fire counter is set so the player burns to death in his own update at H+k. The player's update is
  // mw.h (--hurtResistantTime) then sa.C (the fire, then the attackingPlayer / revenge clearing at the end of sv.C), then rn.g() at ticksExisted % 20 (sv.h).
  static void playerVictim(int k, boolean zombieFirst) throws Exception {
    PlayerDamageProbe.playerClass = P107.class;
    P107.key = null; P107.fighter = null; P107.diedAt = -1;
    sv bob = player("Bob", 3); sv z = CombatTrackerProbe.attacker("zombie"); ids.put(z, "zombie");
    PlayerDamageProbe.World.cells.clear();
    Field hr = PlayerDamageProbe.fd(sa.class, "ad");
    int H = 5, kill = H + k;
    for (int t = 1; t <= kill + 1 && P107.diedAt < 0; t++) {
      if (t == kill) fire.setInt(bob, 20);
      if (hr.getInt(bob) > 0) hr.setInt(bob, hr.getInt(bob) - 1);
      aa.setInt(bob, aa.getInt(bob) + 1);
      bob.C();
      if (aa.getInt(bob) % 20 == 0) bob.aW().g();
      if (t == H) { bob.a(ro.a(z), 3f); bob.g(1f); }
    }
    System.out.println("{\"case\":\"playerVictim\",\"k\":" + k + ",\"key\":" + q(P107.key) + ",\"fighter\":" + q(P107.fighter) + ",\"diedAt\":" + P107.diedAt + "}");
    PlayerDamageProbe.playerClass = PlayerDamageProbe.Player.class;
  }
  static void respawnCases() throws Exception {
    for (int k : new int[] { 10, 99, 100, 101, 102 }) for (boolean respawn : new boolean[] { false, true }) {
      Zom z = zombie(); sv alex = player("Alex", 2), neo = null;
      int hit = 5, kill = hit + k; boolean dead = false;
      for (int t = 1; t <= kill + 1; t++) {
        if (t == kill) fire.setInt(z, 20);
        PlayerDamageProbe.World.cells.clear();
        tick(z);
        if (t == hit) { z.a(ro.a((yz) alex), 3f); z.g(1f); }
        if (t == hit + 1) { alex.g(0f); } // /kill-like: the player is dead
        if (t == hit + 3 && respawn) neo = player("Alex", 2); // a respawn: a NEW object of the same profile
        if (z.diedAt >= 0) break;
      }
      System.out.println("{\"case\":\"respawn\",\"k\":" + k + ",\"respawned\":" + respawn + ",\"oldPlayerDead\":" + (alex.aS() <= 0) + ",\"oldPlayerAlive\":" + alex.Z() + ",\"newIsCredited\":" + (neo != null && id(neo).equals(z.credit)) + "," + rec(z) + "}");
    }
  }
}
