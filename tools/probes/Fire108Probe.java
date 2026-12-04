import java.lang.reflect.Method;
import java.util.List;
import java.util.Random;

// b108 fire108: BlockFire's humidity branch from the unchanged 1.7.10 classes (reuses FireProbe's World stub).
//   biomes  every non-null BiomeGenBase slot: rainfall (field ap) and isHighHumidity (ahu.f), the
//           test World.isBlockHighHumidity (ahb.z) runs: getBiomeGenForCoords(x, z).f().
//   world   ahb.z on the stub world for each slot (the stub's a(x, z) is ahu.d(biome)).
//   ticks   BlockFire.updateTick (alb.a(ahb, x, y, z, Random)) on a fixed wood fixture with a fixed Random seed, per
//           biome slot, age 0 and 3: setBlock/setBlockToAir/setMeta/schedule calls and the Random after the call.
//   catch   BlockFire.tryCatchFire (private alb.a(ahb, x, y, z, int chance, Random, int age)) over 400 rolls on planks
//           with chance 300 (dry) and 250 (humid, 300 - 50): how many cells burn.
public class Fire108Probe {
  public static void main(String[] args) throws Exception {
    java.lang.reflect.Field uf = sun.misc.Unsafe.class.getDeclaredField("theUnsafe");
    uf.setAccessible(true);
    FireProbe.unsafe = (sun.misc.Unsafe) uf.get(null);
    aji.p();
    alb.e();
    alb fire = (alb) aji.e(51);
    StringBuilder out = new StringBuilder("{\"biomes\":[");
    boolean first = true;
    for (int id = 0; id < 256; id++) {
      ahu b = ahu.d(id);
      if (b == null || (id != 0 && b == ahu.d(0))) continue;
      FireProbe.W w = FireProbe.world(new Random(1), id, true, 2, false);
      boolean viaWorld = w.z(4, 4, 4);
      out.append(first ? "" : ",").append("{\"id\":").append(id).append(",\"rainfall\":").append(FireProbe.get(b, "ap"))
        .append(",\"humid\":").append(b.f()).append(",\"worldHumid\":").append(viaWorld).append("}");
      first = false;
    }
    out.append("],\"ticks\":[");
    first = true;
    for (int id = 0; id < 256; id++) {
      ahu b = ahu.d(id);
      if (b == null || (id != 0 && b == ahu.d(0))) continue;
      for (int age : new int[] {0, 3}) for (int seed = 1; seed <= 6; seed++) {
        Random rand = new Random(seed * 31L + age);
        FireProbe.W w = FireProbe.world(rand, id, true, 2, false);
        int[][] cells = {{4, 3, 4, 5}, {5, 3, 4, 5}, {3, 3, 4, 5}, {4, 3, 5, 5}, {4, 3, 3, 5}, {5, 4, 4, 5}, {3, 4, 4, 18}, {4, 4, 5, 35}, {4, 4, 3, 5}, {4, 5, 4, 5}, {5, 5, 4, 18}, {3, 5, 4, 5}, {4, 5, 5, 35}, {4, 5, 3, 5}};
        for (int[] c : cells) w.put(c[0], c[1], c[2], c[3], 0);
        w.put(4, 4, 4, 51, age);
        w.ops.clear();
        fire.a(w, 4, 4, 4, rand);
        out.append(first ? "" : ",").append("{\"biome\":").append(id).append(",\"age\":").append(age).append(",\"seed\":").append(seed)
          .append(",\"ops\":").append(FireProbe.strs(w.ops)).append(",\"next\":").append(rand.nextInt(1000000)).append("}");
        first = false;
      }
    }
    out.append("],\"catch\":[");
    Method m = alb.class.getDeclaredMethod("a", ahb.class, int.class, int.class, int.class, int.class, Random.class, int.class);
    m.setAccessible(true);
    first = true;
    for (int chance : new int[] {300, 250}) for (int age : new int[] {0, 8}) {
      Random rand = new Random(77);
      int burnt = 0, fires = 0;
      for (int i = 0; i < 400; i++) {
        FireProbe.W w = FireProbe.world(rand, 1, true, 2, false);
        w.put(5, 4, 4, 5, 0);
        w.ops.clear();
        m.invoke(fire, w, 5, 4, 4, chance, rand, age);
        if (!w.ops.isEmpty()) { burnt++; if (w.ops.get(0).startsWith("s,")) fires++; }
      }
      out.append(first ? "" : ",").append("{\"chance\":").append(chance).append(",\"age\":").append(age).append(",\"burnt\":").append(burnt).append(",\"fires\":").append(fires).append(",\"rolls\":400}");
      first = false;
    }
    out.append("]}");
    System.out.println(out);
  }
}
