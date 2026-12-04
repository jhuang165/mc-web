import java.util.*;

// b109 support109: native records for blocks that pop inside an Explosion, with the order of the World.rand draws logged. Same PistonProbe World harness as Support108Probe
// (real setBlock / neighbour notification, EntityItem spawns recorded). The World's Random (ahb.s) is replaced by a subclass that logs every next(bits) call as "bits:value",
// so a record shows the draw ORDER (float = 24 bits, nextInt(n) = 31 bits, nextInt() = 32 bits), not only the state after the run.
// Record: {name, kind, cells: ["x,y,z:id:meta"], drops: [[tick,x,y,z,item,count,damage]], draws: "bits:value,...", rng: next World.rand int after the run}.
// Item 1: popped crops (59, 141, 142) and tall grass (31). Item 2: vine (106), cocoa (127), flower pot (140), farmland (60) under a solid block.
public class Support109Probe {
  static final int X = 10, Z = 8;
  static class LogRandom extends Random {
    final StringBuilder log = new StringBuilder();
    LogRandom(long seed) { super(seed); }
    protected int next(int bits) { int v = super.next(bits); if (log != null) log.append(log.length() > 0 ? "," : "").append(bits).append(':').append(v); return v; }
  }
  static String q(String s) { return "\"" + s + "\""; }
  static PistonProbe.W floor(long seed) throws Exception {
    PistonProbe.W w = PistonProbe.world(seed);
    java.lang.reflect.Field sf = ahb.class.getDeclaredField("s"); sf.setAccessible(true); sf.set(w, new LogRandom(seed));
    for (int x = 0; x <= 22; x++) for (int z = 0; z <= 16; z++) { w.raw(x, 62, z, aji.e(1), 0); w.raw(x, 63, z, aji.e(1), 0); w.raw(x, 64, z, aji.e(1), 0); }
    return w;
  }
  static void run(PistonProbe.W w, int ticks) {
    for (int t = 1; t <= ticks; t++) { w.tick = t; w.time++; w.tickUpdates(); w.sendQueuedBlockEvents(); w.h(); }
  }
  static String out(String name, String kind, PistonProbe.W w) {
    StringBuilder c = new StringBuilder();
    for (int x = 6; x <= 14; x++) for (int y = 64; y <= 69; y++) for (int z = 6; z <= 11; z++) {
      int id = aji.b(w.a(x, y, z));
      if (id == 0 || (id == 1 && y == 64)) continue;
      c.append(c.length() > 0 ? "," : "").append(q(x + "," + y + "," + z + ":" + id + ":" + w.e(x, y, z)));
    }
    String draws = ((LogRandom) w.s).log.toString(); // before the closing nextInt() below
    return "{\"name\":" + q(name) + ",\"kind\":" + q(kind) + ",\"cells\":[" + c + "],\"drops\":[" + String.join(",", w.drops) + "],\"draws\":" + q(draws) + ",\"rng\":" + w.s.nextInt() + "}";
  }
  static void explode(PistonProbe.W w, List<int[]> cells) {
    agw ex = new agw(w, null, X + 0.5, 70, Z + 0.5, 4.0f);
    List<agt> list = new ArrayList<>();
    for (int[] p : cells) list.add(new agt(p[0], p[1], p[2]));
    ex.h = list; ex.b = true;
    w.add("X");
    ((LogRandom) w.s).log.setLength(0);
    ex.a(false);
    run(w, 2);
  }
  interface Build { PistonProbe.W make(long seed) throws Exception; }
  // lists: names of cells from `cells` joined by ","; every list over seeds 1..n
  static void lists(String kind, Build mk, Map<String, int[]> cells, String[] lists, int n) throws Exception {
    for (String l : lists) for (long seed = 1; seed <= n; seed++) {
      PistonProbe.W w = mk.make(seed);
      List<int[]> cs = new ArrayList<>();
      for (String p : l.split(",")) cs.add(cells.get(p));
      explode(w, cs);
      System.out.println(out("explosion " + l + " seed " + seed, kind, w));
    }
  }
  static Map<String, int[]> cellMap(Object... kv) { Map<String, int[]> m = new LinkedHashMap<>(); for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], (int[]) kv[i + 1]); return m; }
  public static void main(String[] args) throws Exception {
    java.lang.reflect.Field uf = sun.misc.Unsafe.class.getDeclaredField("theUnsafe"); uf.setAccessible(true); PistonProbe.unsafe = (sun.misc.Unsafe) uf.get(null);
    aji.p(); adb.l();
    String sel = args.length > 0 ? args[0] : "all";
    int[] plant = {X, 65, Z}, soil = {X, 64, Z};
    String[] sp = {"s", "s,p", "p,s"};
    if (sel.equals("all") || sel.equals("crops")) {
      // item 1: the soil goes first (the crop pops in the cascade), then the crop's own turn (air, no roll) or the crop first (1/size)
      int[][] crops = {{59, 7}, {59, 0}, {141, 7}, {142, 7}, {141, 3}, {31, 1}, {31, 2}};
      for (int[] c : crops) {
        final int id = c[0], meta = c[1];
        Build mk = sd -> { PistonProbe.W w = floor(sd); w.raw(X, 64, Z, aji.e(id == 31 ? 2 : 60), id == 31 ? 0 : 7); w.raw(X, 65, Z, aji.e(id), meta); return w; };
        lists("crop" + id + "m" + meta, mk, cellMap("s", soil, "p", plant), sp, id == 142 ? 120 : 32);
      }
    }
    if (sel.equals("all") || sel.equals("vines")) {
      // vine meta bits: 1 = +z wall, 2 = -x wall, 4 = -z wall, 8 = +x wall
      int[] wallS = {X, 65, Z + 1}, wallW = {X - 1, 65, Z}, up = {X, 66, Z};
      Build one = sd -> { PistonProbe.W w = floor(sd); w.raw(wallS[0], wallS[1], wallS[2], aji.e(1), 0); w.raw(X, 65, Z, aji.e(106), 1); return w; };
      lists("vine1", one, cellMap("s", wallS, "p", plant), sp, 4);
      Build two = sd -> { PistonProbe.W w = floor(sd); w.raw(wallS[0], wallS[1], wallS[2], aji.e(1), 0); w.raw(wallW[0], wallW[1], wallW[2], aji.e(1), 0); w.raw(X, 65, Z, aji.e(106), 3); return w; };
      lists("vine3", two, cellMap("s", wallS, "w", wallW, "p", plant), new String[] {"s", "w", "s,w", "w,s", "w,p", "p,w"}, 4);
      // a vine under a solid block keeps its meta 0 form; with its wall gone the face bit is cleared and the block above holds it
      Build roof = sd -> { PistonProbe.W w = floor(sd); w.raw(wallS[0], wallS[1], wallS[2], aji.e(1), 0); w.raw(up[0], up[1], up[2], aji.e(1), 0); w.raw(X, 65, Z, aji.e(106), 1); return w; };
      lists("vineroof", roof, cellMap("s", wallS, "u", up, "p", plant), new String[] {"s", "u", "u,s", "s,u"}, 4);
      // a chain: the upper vine loses its wall and pops; the lower one is held by its own wall, or by the upper one's face bit
      Build chain = sd -> { PistonProbe.W w = floor(sd); int[] w2 = {X, 66, Z + 1}; w.raw(wallS[0], wallS[1], wallS[2], aji.e(1), 0); w.raw(w2[0], w2[1], w2[2], aji.e(1), 0); w.raw(X, 65, Z, aji.e(106), 1); w.raw(X, 66, Z, aji.e(106), 1); return w; };
      lists("vinechain", chain, cellMap("lo", wallS, "hi", new int[] {X, 66, Z + 1}), new String[] {"hi", "lo", "hi,lo", "lo,hi"}, 4);
      Build below = sd -> { PistonProbe.W w = floor(sd); int[] w2 = {X, 66, Z + 1}; w.raw(w2[0], w2[1], w2[2], aji.e(1), 0); w.raw(X, 66, Z, aji.e(106), 1); w.raw(X, 65, Z, aji.e(106), 1); return w; };
      lists("vinehang", below, cellMap("hi", new int[] {X, 66, Z + 1}), new String[] {"hi"}, 4);
    }
    if (sel.equals("all") || sel.equals("cocoa")) {
      int[] log = {X, 65, Z + 1};
      for (int meta : new int[] {0, 4, 8}) {
        final int fm = meta;
        Build mk = sd -> { PistonProbe.W w = floor(sd); w.raw(log[0], log[1], log[2], aji.e(17), 3); w.raw(X, 65, Z, aji.e(127), fm); return w; };
        lists("cocoa" + meta, mk, cellMap("s", log, "p", plant), sp, 8);
      }
    }
    if (sel.equals("all") || sel.equals("pots")) {
      for (int held : new int[] {0, 38}) {
        final int fh = held;
        Build mk = sd -> { PistonProbe.W w = floor(sd); w.raw(X, 65, Z, aji.e(140), 0); if (fh != 0) { apf te = new apf(); te.a(adb.d(fh), 0); w.a(X, 65, Z, te); } return w; };
        lists("pot" + held, mk, cellMap("s", soil, "p", plant), sp, 8);
      }
    }
    if (sel.equals("all") || sel.equals("sapling")) {
      // item 3: the sapling pops in the cascade (4 draws: chance roll, three positions) between the soil's own draws and the next list cell's roll
      int[] o1 = {X + 3, 64, Z}, o2 = {X + 3, 63, Z};
      Build mk = sd -> { PistonProbe.W w = floor(sd); w.raw(X, 64, Z, aji.e(3), 0); w.raw(X, 65, Z, aji.e(6), 0); return w; };
      lists("sapling", mk, cellMap("s", soil, "p", plant, "o", o1, "q", o2), new String[] {"s", "s,o", "s,o,q", "o,s", "o,s,q", "p,s,o"}, 24);
    }
    if (sel.equals("all") || sel.equals("farmland")) {
      // farmland with a solid block above (as a /setblock or a piston could leave it) and a neighbour removed
      Build mk = sd -> { PistonProbe.W w = floor(sd); w.raw(X, 64, Z, aji.e(60), 7); w.raw(X, 65, Z, aji.e(1), 0); w.raw(X + 1, 64, Z, aji.e(1), 0); return w; };
      lists("farmsolid", mk, cellMap("n", new int[] {X + 1, 64, Z}, "a", new int[] {X, 65, Z}), new String[] {"n", "a"}, 2);
      // plain farmland beside a removed block stays farmland
      Build plain = sd -> { PistonProbe.W w = floor(sd); w.raw(X, 64, Z, aji.e(60), 7); w.raw(X + 1, 64, Z, aji.e(1), 0); return w; };
      lists("farmplain", plain, cellMap("n", new int[] {X + 1, 64, Z}), new String[] {"n"}, 2);
    }
  }
}
