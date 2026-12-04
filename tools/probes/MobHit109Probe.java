import java.lang.reflect.Field;
import java.util.*;

// Batch 109 spcopy109: what a mob's melee hit (EntityMob.attackEntityAsMob, yg.n(sa)) does to a player besides the health: the armour wear, the fire a burning zombie (and the pigman, which
// inherits EntityZombie.attackEntityAsMob) sets, the Wither of a wither skeleton and the Poison of a cave spider, by difficulty. The real EntityPlayerMP (PlayerDamageProbe double, Entity.rand is a
// seeded Random per record) stands next to the mob in the PlayerDamageProbe world; the mob's own Entity.rand (field Z) is seeded per record, so the zombie's 0.3 x difficulty fire roll is reproducible.
// One JSON line per record: kind, difficulty, armour, seed, burning (the mob is on fire), the hit's return value, the health lost, the four armour pieces' damage afterwards (boots first), the player's
// fire counter (Entity.fire, field e, ticks) and each active effect as [id, duration, amplifier].
public class MobHit109Probe {
  // EntityPlayerMP.func_70670_a (addPotionEffect's S1D packet) sends through playerNetServerHandler: a stub that drops the packet.
  public static class Net extends nh { Net() { super(null, null, null); } public void a(ft packet) { } }
  static String num(float v) { return Float.toString(v); }
  static Random seeded(long s) { return new Random(s); }
  static sv mob(String kind) throws Exception {
    ahb w = PlayerDamageProbe.w;
    switch (kind) {
      case "zombie": return new yq(w);
      case "pigman": return new yh(w);
      case "skeleton": return new yl(w);
      case "wither": { yl k = new yl(w); k.a(1); return k; }
      case "spider": return new yn(w);
      case "cave_spider": return new xy(w);
      default: throw new IllegalArgumentException(kind);
    }
  }
  static void run(String kind, int difficulty, int material, boolean burning, long seed) throws Exception {
    Map<String, Object> setup = PlayerDamageProbe.setup();
    MobMoveProbe.field(ahb.class, "r").set(PlayerDamageProbe.w, rd.values()[difficulty]);
    sv e = PlayerDamageProbe.prepare("player", 64.5, 5.0, 64.5, setup);
    if (material >= 0) ArmorSourceProbe.wear(e, material, -1, 0);
    MobMoveProbe.set(e, "a", PlayerDamageProbe.u.allocateInstance(Net.class));
    sv m = mob(kind);
    PlayerDamageProbe.pos(m, 65.5, 5.0, 64.5);
    MobMoveProbe.set(m, "Z", seeded(seed * 2654435761L + 11)); // sequential Random seeds give near-equal first floats
    if (burning) MobMoveProbe.field(sa.class, "e").setInt(m, 100);
    float before = e.aS();
    boolean hit = ((yg) m).n(e);
    StringBuilder fx = new StringBuilder("[");
    Map<Integer, rw> eff = (Map<Integer, rw>) PlayerDamageProbe.fd(sv.class, "f").get(e);
    boolean first = true;
    for (Map.Entry<Integer, rw> en : new TreeMap<>(eff).entrySet()) { rw r = en.getValue(); fx.append(first ? "" : ",").append("[").append(r.a()).append(",").append(r.b()).append(",").append(r.c()).append("]"); first = false; }
    fx.append("]");
    System.out.println("{\"kind\":\"" + kind + "\",\"difficulty\":" + difficulty + ",\"armor\":" + material + ",\"burning\":" + burning + ",\"seed\":" + seed + ",\"hit\":" + hit
      + ",\"lost\":" + num(before - e.aS()) + ",\"wear\":[" + ArmorSourceProbe.armor(e) + "],\"fire\":" + MobMoveProbe.field(sa.class, "e").getInt(e) + ",\"effects\":" + fx + "}");
  }
  public static void main(String[] args) throws Exception {
    PlayerDamageProbe.init();
    for (int d = 1; d <= 3; d++) {
      for (String kind : new String[] { "zombie", "pigman", "skeleton", "wither", "spider", "cave_spider" }) {
        for (int material : new int[] { -1, 0, 1 }) {
          for (boolean burning : new boolean[] { false, true }) {
            if (burning && !kind.equals("zombie") && !kind.equals("pigman")) continue;
            int seeds = kind.equals("zombie") || kind.equals("pigman") ? 24 : 1;
            for (long seed = 0; seed < seeds; seed++) run(kind, d, material, burning, seed);
          }
        }
      }
    }
  }
}
