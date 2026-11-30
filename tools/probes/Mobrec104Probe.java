import java.lang.reflect.Field;
import java.util.*;

// Batch 104 (mobrec104): the real EntityPlayerMP victim hit by a mob (EntityLivingBase.attackEntityFrom with causeMobDamage), by a real EntityPlayerMP attacker (EntityPlayer.
// attackTargetEntityWithCurrentItem, yz.r) and by its own landing (EntityPlayerMP.handleFalling mw.b(DZ) -> EntityLivingBase.fall sv.b(F) -> attackEntityFrom(fall)), in a scripted
// order. Ops (space separated): `T` the tick (--field_147101_bU, --hurtResistantTime, then sv.C as PlayerDamageProbe.tick), `mob:<amount>`, `fall:<distance>`, `pvp:<weaponId>`.
// One JSON line per scenario: after every op the victim's health, hurtResistantTime, hurtTime, lastDamage and the health lost by that op.
public class Mobrec104Probe {
  static String num(float v) { return Float.toString(v); }
  static void run(String name, String ops, int material, float health) throws Exception {
    Map<String, Object> setup = PlayerDamageProbe.setup();
    sv victim = PlayerDamageProbe.prepare("player", 65.5, 5.0, 64.5, setup);
    PlayerDamageProbe.fd(mw.class, "b").set(victim, PlayerDamageProbe.u.allocateInstance(MobResistProbe.PvpServer.class));
    if (material >= 0) ArmorSourceProbe.wear(victim, material, -1, 0);
    if (health > 0) victim.g(health);
    yq zombie = new yq(PlayerDamageProbe.w); PlayerDamageProbe.pos(zombie, 67.5, 5.0, 64.5);
    PlayerDamageProbe.playerClass = PvpAttackProbe.Attacker.class;
    yz attacker = (yz) PlayerDamageProbe.make("player");
    PlayerDamageProbe.playerClass = PlayerDamageProbe.Player.class;
    PlayerDamageProbe.pos(attacker, 64.5, 5.0, 64.5);
    PlayerDamageProbe.fd(sa.class, "y").setFloat(attacker, -90f);
    PlayerDamageProbe.fd(sa.class, "D").setBoolean(attacker, true);
    yx inv = (yx) PlayerDamageProbe.fd(yz.class, "bm").get(attacker);
    ((Random) ArmorEnchantmentProbe.helperRandom()).setSeed(104_000L);
    Field fall = PlayerDamageProbe.fd(sa.class, "R");
    StringBuilder out = new StringBuilder();
    boolean dead = false;
    for (String op : ops.split(" ")) {
      if (dead) break;
      String[] s = op.split(":");
      float before = victim.aS(); String extra = "";
      PlayerDamageProbe.World.events.clear();
      switch (s[0]) {
        case "T": PlayerDamageProbe.tick(victim); break;
        case "mob": extra = ",\"accepted\":" + victim.a(ro.a(zombie), Float.parseFloat(s[1])); break;
        case "fall": fall.setFloat(victim, Float.parseFloat(s[1])); ((mw) victim).b(-0.0784, true); break;
        case "pvp": {
          int id = Integer.parseInt(s[1]);
          add held = id == 0 ? null : ArmorEnchantmentProbe.make(id, 0, ArmorEnchantmentProbe.ench(new int[0]));
          if (inv.a[0] != null) attacker.bc().a(inv.a[0].D());
          inv.a[0] = held; inv.c = 0;
          if (held != null) attacker.bc().b(held.D());
          attacker.r(victim);
          break;
        }
        default: throw new IllegalArgumentException(op);
      }
      out.append(out.length() == 0 ? "" : ",").append("{\"op\":\"").append(op).append("\",\"lost\":").append(num(before - victim.aS())).append(extra).append(",").append(PlayerDamageProbe.state(victim)).append("}");
      if (victim.aS() <= 0) dead = true;
    }
    System.out.println("{\"case\":\"" + name + "\",\"ops\":\"" + ops + "\",\"material\":" + material + ",\"startHealth\":" + num(health > 0 ? health : 20f) + ",\"rows\":[" + out + "]}");
  }
  static String ts(int k) { return "T ".repeat(k).trim(); }
  static String join(String a, int k, String b) { return k == 0 ? a + " " + b : a + " " + ts(k) + " " + b; }
  public static void main(String[] args) throws Exception {
    PlayerDamageProbe.init();
    int n = 0;
    // a landing on the tick of a mob hit, either order (the fall damage is ceil(distance - 3))
    for (String mob : new String[] { "2", "4", "7" }) for (String fall : new String[] { "4.5", "6", "8", "13" }) {
      run("land-mob-" + mob + "-" + fall, "mob:" + mob + " fall:" + fall + " T T", -1, 0);
      run("mob-land-" + mob + "-" + fall, "fall:" + fall + " mob:" + mob + " T T", -1, 0);
    }
    // a landing k ticks after / before a mob hit
    for (int k : new int[] { 1, 2, 5, 9, 10, 11, 12, 19, 20, 21 }) {
      run("mob-then-fall-" + k, join("mob:3", k, "fall:7"), -1, 0);
      run("fall-then-mob-" + k, join("fall:7", k, "mob:3"), -1, 0);
      run("mob-then-fall-weak-" + k, join("mob:5", k, "fall:5"), -1, 0);
      run("fall-then-mob-weak-" + k, join("fall:5", k, "mob:2"), -1, 0);
    }
    // PvP hits against the countdown, from every age of the window
    int[][] weapons = { { 268, 276 }, { 276, 268 }, { 276, 276 }, { 0, 267 }, { 267, 0 } };
    for (int[] w : weapons) for (int k : new int[] { 0, 1, 2, 5, 9, 10, 11, 12, 19, 20, 21 }) {
      run("pvp-pvp-" + w[0] + "-" + w[1] + "-" + k, join("pvp:" + w[0], k, "pvp:" + w[1]), -1, 0);
    }
    for (int k : new int[] { 0, 1, 5, 9, 10, 11, 19, 20, 21 }) {
      run("mob-then-pvp-" + k, join("mob:2", k, "pvp:276"), -1, 0);
      run("mob-then-pvp-weak-" + k, join("mob:6", k, "pvp:268"), -1, 0);
      run("pvp-then-mob-" + k, join("pvp:268", k, "mob:7"), -1, 0);
      run("pvp-then-mob-weak-" + k, join("pvp:276", k, "mob:3"), -1, 0);
      run("pvp-then-fall-" + k, join("pvp:268", k, "fall:9"), -1, 0);
      run("fall-then-pvp-" + k, join("fall:6", k, "pvp:276"), -1, 0);
    }
    // the three together in one tick, then the window counting out
    for (String order : new String[] { "mob:3 fall:8 pvp:276", "mob:3 pvp:268 fall:8", "fall:8 mob:3 pvp:276", "fall:8 pvp:268 mob:3", "pvp:268 mob:3 fall:8", "pvp:276 fall:8 mob:3" })
      run("triple-" + order.replace(' ', '_').replace(':', '-'), order + " T T T T T T T T T T T T", -1, 0);
    // armour and a lethal chain
    run("armor-land-mob", "fall:8 mob:5 T T", 1, 0);
    run("armor-mob-pvp", "mob:2 T T T pvp:276 T T", 1, 0);
    run("lethal-land-then-mob", "fall:8 mob:9 T mob:3", -1, 7f);
    run("lethal-pvp-then-fall", "pvp:276 T T fall:13 T pvp:276", -1, 12f);
  }
}
