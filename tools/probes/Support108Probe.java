import java.util.*;

// b108 support108: native records for (1) doors (64 wooden, 71 iron) and beds (26) losing a half by a cause other than a player break, and (2) blocks that need support
// (flower, tall grass, sapling, torch, redstone wire, crops, snow layer, cactus, sugar cane, lever, button, carpet, pressure plate) inside an Explosion, over a chosen affected list.
// Same PistonProbe World harness as DoublePlantProbe (real setBlock / neighbour notification, scheduled ticks, block events; spawnEntityInWorld records the EntityItem).
// Record: {name, kind, cells: ["x,y,z:id:meta"], drops: [[tick,x,y,z,item,count,damage]], rng: the next World.rand int after the run, log}.
public class Support108Probe {
  static final int X = 10, Z = 8;
  static String q(String s) { return "\"" + s + "\""; }
  static PistonProbe.W floor(long seed) throws Exception {
    PistonProbe.W w = PistonProbe.world(seed);
    for (int x = 0; x <= 22; x++) for (int z = 0; z <= 16; z++) { w.raw(x, 62, z, aji.e(1), 0); w.raw(x, 63, z, aji.e(1), 0); w.raw(x, 64, z, aji.e(1), 0); }
    return w;
  }
  static PistonProbe.W door(long seed, int id) throws Exception {
    PistonProbe.W w = floor(seed);
    w.raw(X, 65, Z, aji.e(id), 0); w.raw(X, 66, Z, aji.e(id), 8);
    return w;
  }
  static PistonProbe.W bed(long seed) throws Exception {
    PistonProbe.W w = floor(seed);
    w.raw(X, 65, Z, aji.e(26), 0); w.raw(X, 65, Z + 1, aji.e(26), 8);
    return w;
  }
  static void run(PistonProbe.W w, int ticks) {
    for (int t = 1; t <= ticks; t++) { w.tick = t; w.time++; w.tickUpdates(); w.sendQueuedBlockEvents(); w.h(); }
  }
  static String out(String name, String kind, PistonProbe.W w) {
    StringBuilder c = new StringBuilder();
    for (int x = 6; x <= 14; x++) for (int y = 64; y <= 68; y++) for (int z = 6; z <= 11; z++) {
      int id = aji.b(w.a(x, y, z));
      if (id == 0 || (id == 1 && y == 64)) continue;
      c.append(c.length() > 0 ? "," : "").append(q(x + "," + y + "," + z + ":" + id + ":" + w.e(x, y, z)));
    }
    return "{\"name\":" + q(name) + ",\"kind\":" + q(kind) + ",\"cells\":[" + c + "],\"drops\":[" + String.join(",", w.drops) + "],\"rng\":" + w.s.nextInt() + ",\"log\":" + q(w.log.toString()) + "}";
  }
  static void explode(PistonProbe.W w, List<int[]> cells) {
    agw ex = new agw(w, null, X + 0.5, 70, Z + 0.5, 4.0f);
    List<agt> list = new ArrayList<>();
    for (int[] p : cells) list.add(new agt(p[0], p[1], p[2]));
    ex.h = list; ex.b = true;
    w.add("X");
    ex.a(false);
    run(w, 2);
  }
  // causes shared by door and bed cases; cells[] are the interesting cells in "a" / "b" order
  static void causes(String kind, java.util.function.LongFunction<PistonProbe.W> mk, int[] a, int[] b, int[] under) throws Exception {
    PistonProbe.W w;
    w = mk.apply(1); w.d(a[0], a[1], a[2], ajn.a, 0, 3); run(w, 3); System.out.println(out("setBlock air a", kind, w));
    w = mk.apply(1); w.d(b[0], b[1], b[2], ajn.a, 0, 3); run(w, 3); System.out.println(out("setBlock air b", kind, w));
    if (under != null) { w = mk.apply(1); w.d(under[0], under[1], under[2], ajn.a, 0, 3); run(w, 3); System.out.println(out("under air", kind, w)); }
    String[] lists = {"a", "b", "a,b", "b,a"};
    for (String l : lists) for (long seed = 1; seed <= 8; seed++) {
      w = mk.apply(seed);
      List<int[]> cs = new ArrayList<>();
      for (String p : l.split(",")) cs.add(p.equals("a") ? a : b);
      explode(w, cs);
      System.out.println(out("explosion " + l + " seed " + seed, kind, w));
    }
    // explosion over the under block only (door)
    if (under != null) for (long seed = 1; seed <= 4; seed++) { w = mk.apply(seed); explode(w, Arrays.asList(under)); System.out.println(out("explosion under seed " + seed, kind, w)); }
  }
  static void pistons(String kind, java.util.function.LongFunction<PistonProbe.W> mk, int[] ys, int zOff) throws Exception {
    PistonProbe.W w;
    // piston west of the cell facing east, powered by a redstone block placed after it; for z offset cells the piston sits at the same z
    for (int[] c : new int[][] {{ys[0], zOff == 0 ? 0 : 0}, {ys[1], zOff}}) {
      w = mk.apply(1); w.raw(X - 1, c[0], Z + c[1], aji.e(33), 5); w.d(X - 1, c[0], Z + c[1] - 1, aji.e(152), 0, 3); run(w, 8);
      System.out.println(out("piston push y" + c[0] + " dz" + c[1], kind, w));
      w = mk.apply(1); w.raw(X - 2, c[0], Z + c[1], aji.e(29), 13); w.raw(X - 1, c[0], Z + c[1], aji.e(34), 13); w.e(X - 2, c[0], Z + c[1], aji.e(1)); run(w, 8);
      System.out.println(out("sticky retract y" + c[0] + " dz" + c[1], kind, w));
    }
    // piston below pushing up (door: the piston under the lower half is the support; piston pushing the under block sideways)
  }
  static void water(String kind, java.util.function.LongFunction<PistonProbe.W> mk, int[][] src) throws Exception {
    for (int[] s : src) {
      PistonProbe.W w = mk.apply(1); w.d(s[0], s[1], s[2], aji.e(8), 0, 3); run(w, 12);
      System.out.println(out("water at " + (s[0] - X) + "," + s[1] + "," + (s[2] - Z), kind, w));
    }
  }
  static void supported(String kind, int id, int meta, int[] support, long baselineOnly) throws Exception {
    // support = cell of the supporting block (stone placed there; for floor-supported blocks it is (X,64,Z), the floor)
    java.util.function.LongFunction<PistonProbe.W> mk = sd -> { try {
      PistonProbe.W w = floor(sd);
      if (support[1] > 64) w.raw(support[0], support[1], support[2], aji.e(1), 0);
      w.raw(X, 65, Z, aji.e(id), meta);
      if (id == 83) { w.raw(X + 1, 64, Z, aji.e(8), 0); w.raw(X, 64, Z, aji.e(12), 0); } // sugar cane on sand beside water
      if (id == 59 || id == 60) w.raw(X, 64, Z, aji.e(60), 7);
      return w; } catch (Exception e) { throw new RuntimeException(e); } };
    PistonProbe.W w = mk.apply(1); run(w, 3); System.out.println(out("baseline", kind, w));
    int[] plant = {X, 65, Z};
    String[] lists = {"s", "p", "s,p", "p,s"};
    for (String l : lists) for (long seed = 1; seed <= 8; seed++) {
      w = mk.apply(seed);
      List<int[]> cs = new ArrayList<>();
      for (String p : l.split(",")) cs.add(p.equals("s") ? support : plant);
      explode(w, cs);
      System.out.println(out("explosion " + l + " seed " + seed, kind, w));
    }
  }
  public static void main(String[] args) throws Exception {
    java.lang.reflect.Field uf = sun.misc.Unsafe.class.getDeclaredField("theUnsafe"); uf.setAccessible(true); PistonProbe.unsafe = (sun.misc.Unsafe) uf.get(null);
    aji.p(); adb.l();
    String sel = args.length > 0 ? args[0] : "all";
    if (sel.equals("all") || sel.equals("doors")) for (int id : new int[] {64, 71}) {
      final int fid = id;
      causes("door" + id, sd -> { try { return door(sd, fid); } catch (Exception e) { throw new RuntimeException(e); } }, new int[] {X, 66, Z}, new int[] {X, 65, Z}, new int[] {X, 64, Z});
      pistons("door" + id, sd -> { try { return door(sd, fid); } catch (Exception e) { throw new RuntimeException(e); } }, new int[] {65, 66}, 0);
      water("door" + id, sd -> { try { return door(sd, fid); } catch (Exception e) { throw new RuntimeException(e); } }, new int[][] {{X + 1, 65, Z}, {X + 1, 66, Z}, {X, 67, Z}});
      // door whose under block is pushed away sideways
      PistonProbe.W w = door(1, id); w.raw(X - 1, 64, Z, aji.e(33), 5); w.raw(X + 1, 64, Z, ajn.a, 0); w.d(X - 1, 64, Z - 1, aji.e(152), 0, 3); run(w, 8);
      System.out.println(out("piston push under", "door" + id, w));
    }
    if (sel.equals("all") || sel.equals("beds")) {
      causes("bed", sd -> { try { return bed(sd); } catch (Exception e) { throw new RuntimeException(e); } }, new int[] {X, 65, Z}, new int[] {X, 65, Z + 1}, new int[] {X, 64, Z});
      // piston pushing along x into the foot (z 8) and into the head (z 9)
      pistons("bed", sd -> { try { return bed(sd); } catch (Exception e) { throw new RuntimeException(e); } }, new int[] {65, 65}, 1);
      water("bed", sd -> { try { return bed(sd); } catch (Exception e) { throw new RuntimeException(e); } }, new int[][] {{X + 1, 65, Z}, {X + 1, 65, Z + 1}, {X, 66, Z}});
    }
    if (sel.equals("all") || sel.equals("plants")) {
      int[] floor = {X, 64, Z};
      supported("flower", 38, 0, floor, 0);
      supported("dandelion", 37, 0, floor, 0);
      supported("tallgrass", 31, 1, floor, 0);
      supported("deadbush", 32, 0, floor, 0);
      supported("sapling", 6, 0, floor, 0);
      supported("torch", 50, 5, floor, 0);
      supported("wire", 55, 0, floor, 0);
      supported("wheat7", 59, 7, floor, 0);
      supported("wheat0", 59, 0, floor, 0);
      supported("carrot7", 141, 7, floor, 0);
      supported("potato7", 142, 7, floor, 0);
      supported("snow", 78, 0, floor, 0);
      supported("cactus", 81, 0, floor, 0);
      supported("reeds", 83, 0, floor, 0);
      supported("lever", 69, 5, floor, 0);
      supported("button", 77, 1, new int[] {X - 1, 65, Z}, 0);
      supported("carpet", 171, 0, floor, 0);
      supported("plate", 70, 0, floor, 0);
      supported("mushroom", 39, 0, floor, 0);
      supported("lilypad", 111, 0, floor, 0);
    }
  }
}
