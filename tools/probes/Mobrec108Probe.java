import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.lang.reflect.Field;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;

// Batch 108 mobrec108 evidence on the unchanged 1.7.10 classes (EquipmentProbe's world double, no class is patched or shipped).
//  netherJockey: EntitySpider.onSpawnWithEgg (yn.a(sy)) in the Nether (WorldProviderHell, aqp) with a seeded World.rand: the 1-in-100 skeleton rider
//    takes yl.a(sy)'s Nether roll (nextInt(5) > 0: wither skeleton). The rider's own Entity.rand is recovered by running its LCG backwards, as InterchangeProbe does for the
//    overworld. The record carries the spider's seeds (`worldSeed` for World.rand, `spiderSeed` for the spider's Entity.rand), the rider's `seed`, its type, gear, drop chances,
//    loot, attack and health attributes, its place, whether it is mounted on the spider, and the next draws of all three streams.
//  overworldCheck: the same with hell false and the world seed recorded, so the port's whole spider path can be replayed from the seeds.
public class Mobrec108Probe {
  static class Counting extends Random {
    int n;
    Counting(long seed) { super(seed); }
    protected int next(int bits) { n++; return super.next(bits); }
  }
  static final long MULT = 0x5DEECE66DL, MASK = (1L << 48) - 1;
  static long inverseMult() { long x = 1; for (int i = 0; i < 6; i++) x = x * (2 - MULT * x) & MASK; return x; } // modular inverse of MULT mod 2^48
  static sun.misc.Unsafe u;
  static long state(Random r) throws Exception {
    Field f = Random.class.getDeclaredField("seed");
    return ((AtomicLong) u.getObject(r, u.objectFieldOffset(f))).get();
  }
  static String hex(dh tag) throws Exception {
    ByteArrayOutputStream bytes = new ByteArrayOutputStream();
    du.a(tag, (java.io.DataOutput) new DataOutputStream(bytes));
    StringBuilder s = new StringBuilder();
    for (byte b : bytes.toByteArray()) s.append(String.format("%02x", b & 0xff));
    return s.toString();
  }
  static String num(double v) { return Double.toString(v); }
  static EquipmentProbe.World w;

  public static void main(String[] args) throws Exception {
    aji.p(); adb.l();
    u = MobMoveProbe.unsafe();
    EquipmentProbe.u = u;
    w = (EquipmentProbe.World) u.allocateInstance(EquipmentProbe.World.class);
    EquipmentProbe.w = w;
    DifficultyProbe.w = w;
    MobMoveProbe.set(w, "s", new Random(2));
    MobMoveProbe.set(w, "C", new qi());
    for (Field f : ahb.class.getDeclaredFields())
      if (f.getType() == List.class && !java.lang.reflect.Modifier.isStatic(f.getModifiers())) { f.setAccessible(true); f.set(w, new ArrayList()); }
    ays info = (ays) u.allocateInstance(ays.class);
    MobMoveProbe.field(ays.class, "g").setLong(info, 1);
    MobMoveProbe.field(ays.class, "x").set(info, new agy());
    MobMoveProbe.field(ahb.class, "x").set(w, info);
    MobMoveProbe.field(ahb.class, "A").set(w, new wc(w));
    DifficultyProbe.World.chunk = (apx) u.allocateInstance(apx.class);
    th reinforcements = DifficultyProbe.reinforcement();

    // ---- spider jockeys: Nether and overworld, whole path from the seeds ----
    long inv = inverseMult();
    for (boolean hell : new boolean[] { true, false })
    for (int d : new int[] { 1, 2, 3 }) {
      int found = 0;
      for (int seed = 0; seed < 20000 && found < (hell ? 70 : 20); seed++) {
        DifficultyProbe.setDifficulty(d);
        EquipmentProbe.environment(1, 3600000, 6, 1, hell);
        long worldSeed = seed * 2654435761L + 11;
        MobMoveProbe.set(w, "s", new Random(worldSeed));
        yn spider = new yn(w);
        EquipmentProbe.place(spider, 3.5, 64.0, 7.5); spider.y = 90;
        MobMoveProbe.set(spider, "Z", new Random(seed + 1000));
        ChickenProbe.World.spawned.clear();
        spider.a((sy) null);
        yl sk = null;
        for (Object o : ChickenProbe.World.spawned) if (o instanceof yl) sk = (yl) o;
        if (sk == null) continue;
        String gear = EquipmentProbe.slots(sk), chances = EquipmentProbe.chances(sk);
        int wither = sk.cb();
        boolean loot = sk.bJ();
        int worldNext = w.s.nextInt(), spiderNext = EquipmentProbe.rand(spider).nextInt();
        long fin = state(EquipmentProbe.rand(sk));
        float local = w.b(3.5, 64.0, 7.5);
        long cur = fin;
        boolean ok = false;
        for (int n = 1; n <= 400 && !ok; n++) {
          cur = ((cur - 0xBL) * inv) & MASK;
          long seedArg = cur ^ MULT;
          Counting c = new Counting(seedArg);
          yl sk2 = new yl(w);
          MobMoveProbe.set(sk2, "Z", c);
          EquipmentProbe.place(sk2, 3.5, 64.0, 7.5);
          MobMoveProbe.set(w, "s", new Random(1));
          ChickenProbe.World.spawned.clear();
          sk2.a((sy) null);
          if (c.n == n && state(c) == fin && EquipmentProbe.slots(sk2).equals(gear)) {
            ok = true;
            System.out.println("{\"case\":\"jockey\",\"hell\":" + hell + ",\"difficulty\":" + d + ",\"seed\":" + seedArg + ",\"worldSeed\":" + worldSeed + ",\"spiderSeed\":" + (seed + 1000) + ",\"draws\":" + n + ",\"local\":" + num(local)
              + ",\"equipment\":" + gear + ",\"dropChances\":" + chances + ",\"wither\":" + wither + ",\"loot\":" + loot
              + ",\"attack\":" + num(sk.a(yj.e).e()) + ",\"health\":" + num(sk.aS()) + ",\"maxHealth\":" + num(sk.a(yj.a).e()) + ",\"followRange\":" + num(sk.a(yj.b).e())
              + ",\"riding\":" + (sk.m == spider) + ",\"ridden\":" + (spider.l == sk) + ",\"x\":" + num(sk.s) + ",\"y\":" + num(sk.t) + ",\"z\":" + num(sk.u) + ",\"spiderY\":" + num(spider.t)
              + ",\"spiderNext\":" + spiderNext + ",\"riderNext\":" + c.nextInt() + ",\"worldNext\":" + worldNext + "}");
            found++;
          }
        }
        if (!ok) System.out.println("{\"case\":\"jockeyUnrecovered\",\"hell\":" + hell + ",\"difficulty\":" + d + ",\"worldSeed\":" + worldSeed + "}");
      }
    }
  }
}
