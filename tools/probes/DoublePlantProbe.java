import java.util.*;

// b107 support107: native records of what happens to a BlockDoublePlant (ako, id 175) pair when a half is lost by a cause other than a player break. The real
// classes run in PistonProbe's World harness (native setBlock / notifications, scheduled ticks, block events, tile entities; spawnEntityInWorld records the EntityItem).
// Causes: setBlock to air on either half (as a command / another block would), the soil below set to air or replaced with a non-soil block, an explosion's destroy step
// (agw.a(true), the real doExplosionB: dropBlockAsItemWithChance + onBlockExploded) over a chosen affected list (top only, bottom only, both orders), a piston pushing into
// either half and pushing the soil away sideways, a sticky piston retracting with the plant in front of its head, flowing water entering either half (BlockDynamicLiquid).
// Record: {name, type, cells: ["x,y,z:id:meta"], drops: [[tick,x,y,z,item,count,damage]], log}. Pair at x=10, soil y=64, bottom y=65, top y=66, z=8.
public class DoublePlantProbe {
  static final int X = 10, Z = 8;
  static String q(String s) { return "\"" + s + "\""; }
  static PistonProbe.W base(long seed, int type) throws Exception {
    PistonProbe.W w = PistonProbe.world(seed);
    for (int x = 0; x <= 22; x++) for (int z = 0; z <= 16; z++) { w.raw(x, 63, z, aji.e(1), 0); w.raw(x, 64, z, aji.e(1), 0); }
    w.raw(X, 64, Z, aji.e(2), 0);
    w.raw(X, 65, Z, aji.e(175), type);
    w.raw(X, 66, Z, aji.e(175), 8);
    return w;
  }
  static void run(PistonProbe.W w, int ticks) {
    for (int t = 1; t <= ticks; t++) { w.tick = t; w.time++; w.tickUpdates(); w.sendQueuedBlockEvents(); w.h(); }
  }
  static String out(String name, int type, PistonProbe.W w) {
    StringBuilder c = new StringBuilder();
    for (int x = 6; x <= 14; x++) for (int y = 64; y <= 68; y++) for (int z = 6; z <= 10; z++) {
      int id = aji.b(w.a(x, y, z));
      if (id == 0 || (id == 1 && y == 64 && !(x == X && z == Z))) continue;
      c.append(c.length() > 0 ? "," : "").append(q(x + "," + y + "," + z + ":" + id + ":" + w.e(x, y, z)));
    }
    return "{\"name\":" + q(name) + ",\"type\":" + type + ",\"cells\":[" + c + "],\"drops\":[" + String.join(",", w.drops) + "],\"log\":" + q(w.log.toString()) + "}";
  }
  public static void main(String[] args) throws Exception {
    java.lang.reflect.Field uf = sun.misc.Unsafe.class.getDeclaredField("theUnsafe"); uf.setAccessible(true); PistonProbe.unsafe = (sun.misc.Unsafe) uf.get(null);
    aji.p(); adb.l();
    for (int type = 0; type < 6; type++) {
      PistonProbe.W w;
      // setBlock to air (flags 3), top then bottom
      w = base(1, type); w.d(X, 66, Z, ajn.a, 0, 3); run(w, 3); System.out.println(out("setBlock air top", type, w));
      w = base(1, type); w.d(X, 65, Z, ajn.a, 0, 3); run(w, 3); System.out.println(out("setBlock air bottom", type, w));
      // the soil below: air, stone, sand
      for (int soil : new int[] {0, 1, 12}) {
        w = base(1, type); w.d(X, 64, Z, aji.e(soil), 0, 3); run(w, 3); System.out.println(out("soil " + soil, type, w));
      }
      // explosion destroy step over a chosen affected list (size 4, seeds 1..8)
      String[] lists = {"top", "bottom", "bottom,top", "top,bottom"};
      for (String l : lists) for (long seed = 1; seed <= 8; seed++) {
        w = base(seed, type);
        agw ex = new agw(w, null, X + 0.5, 70, Z + 0.5, 4.0f);
        List<agt> list = new ArrayList<>();
        for (String p : l.split(",")) list.add(new agt(X, p.equals("top") ? 66 : 65, Z));
        ex.h = list; ex.b = true;
        w.add("X");
        ex.a(false); // World.newExplosion calls doExplosionB(false): no client particle draws on World.rand
        run(w, 2);
        System.out.println(out("explosion " + l + " seed " + seed, type, w));
      }
      // piston pushing into the half (piston west of the cell, facing east, powered by a redstone block placed after it)
      for (int py : new int[] {65, 66}) {
        w = base(1, type); w.raw(X - 1, py, Z, aji.e(33), 5); w.d(X - 1, py, Z - 1, aji.e(152), 0, 3); run(w, 8);
        System.out.println(out("piston push y" + py, type, w));
      }
      // piston pushing the soil sideways (soil piston at y64 facing east; the cell east of the soil is free)
      w = base(1, type); w.raw(X - 1, 64, Z, aji.e(33), 5); w.raw(X + 1, 64, Z, ajn.a, 0); w.d(X - 1, 64, Z - 1, aji.e(152), 0, 3); run(w, 8);
      System.out.println(out("piston push soil", type, w));
      // sticky piston retract with the half in front of the head
      for (int py : new int[] {65, 66}) {
        w = base(1, type); w.raw(X - 2, py, Z, aji.e(29), 13); w.raw(X - 1, py, Z, aji.e(34), 13); w.e(X - 2, py, Z, aji.e(1)); run(w, 8);
        System.out.println(out("sticky retract y" + py, type, w));
      }
      // flowing water source beside / above the halves
      int[][] src = {{X + 1, 65, Z}, {X + 1, 66, Z}, {X, 67, Z}};
      for (int[] s : src) {
        w = base(1, type); w.d(s[0], s[1], s[2], aji.e(8), 0, 3); run(w, 12);
        System.out.println(out("water at " + (s[0] - X) + "," + s[1] + "," + (s[2] - Z), type, w));
      }
    }
  }
}
