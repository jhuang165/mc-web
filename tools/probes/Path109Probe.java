import java.lang.reflect.Field;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

// b109 path109: (A) EntityAIBreakDoor (tz) on the unchanged 1.7.10 classes with the real World.setBlockToAir path (the door's upper half goes, BlockDoor.onNeighborBlockChange
// removes the lower half and drops the door item through Block.dropBlockAsItem): per tick the break counter, the crack stages (World.destroyBlockInWorldPartially), the aux
// events with their data (1010, 1012, 2001), the door cells, the item entities spawned, and the float fields tz/uc keep (g, h: the door-centre offsets at start, f: stopped).
// (B) a zombie (yq) walks towards an untouched villager target past fences, gates, cobblestone walls, over soul sand, and at a ladder, in the VillageLiveProbe night world:
// per tick position, onGround, collidedHorizontally, motion, navigator path length and index, and every distinct path the navigator held.
public class Path109Probe {
  static String num(double v) { return Double.toString(v); }
  static Object field(Object o, String n) throws Exception { return MobMoveProbe.field(o.getClass(), n).get(o); }
  static void at(sa e, double x, double y, double z) throws Exception { MobMoveProbe.method(sa.class, "b", double.class, double.class, double.class).invoke(e, x, y, z); }

  public static class W9 extends VillageLiveProbe.W {
    static List<String> cracks = new ArrayList<>();
    static List<String> auxData = new ArrayList<>();
    public boolean d(int x, int y, int z, aji block, int meta, int flags) {
      aji old = a(x, y, z);
      if (block == ajn.a) VillagerProbe.World.cells.remove(VillagerProbe.key(x, y, z));
      else VillagerProbe.World.cells.put(VillagerProbe.key(x, y, z), new int[] {aji.b(block), meta});
      if ((flags & 1) != 0) c(x, y, z, old);
      return true;
    }
    public boolean f(int x, int y, int z) { return d(x, y, z, ajn.a, 0, 3); }
    public void d(int id, int x, int y, int z, int stage) { cracks.add(id + "|" + x + "," + y + "," + z + "|" + stage); }
    public void a(yz player, int event, int x, int y, int z, int data) { VillagerProbe.World.aux.add(event + "|" + x + "," + y + "," + z); auxData.add(event + "|" + data); }
  }

  static W9 newWorld() throws Exception {
    sun.misc.Unsafe u = MobMoveProbe.unsafe();
    W9 w = (W9) u.allocateInstance(W9.class);
    VillageLiveProbe.world = w;
    MobMoveProbe.set(w, "s", new Random(2));
    MobMoveProbe.set(w, "C", new qi());
    for (Field f : ahb.class.getDeclaredFields())
      if (f.getType() == List.class && !java.lang.reflect.Modifier.isStatic(f.getModifiers())) { f.setAccessible(true); f.set(w, new ArrayList()); }
    MobMoveProbe.set(w, "t", u.allocateInstance(aqq.class));
    Object info = u.allocateInstance(ays.class);
    MobMoveProbe.set(info, "x", new agy());
    MobMoveProbe.set(w, "x", info);
    MobMoveProbe.set(w, "A", new wc(w));
    return w;
  }

  static String items() throws Exception {
    StringBuilder s = new StringBuilder();
    for (Object o : VillagerProbe.World.spawned) {
      if (!(o instanceof xk)) continue;
      xk e = (xk) o;
      add st = e.f();
      s.append(s.length() > 0 ? "," : "").append("[").append(adb.b(st.b())).append(",").append(st.b).append(",").append(num(e.s)).append(",").append(num(e.t)).append(",").append(num(e.u)).append(",")
        .append(num(e.v)).append(",").append(num(e.w)).append(",").append(num(e.x)).append(",").append(e.b).append("]");
    }
    return s.toString();
  }

  public static void main(String[] args) throws Exception {
    aji.p();
    adb.l();
    W9 w = newWorld();
    Field diff = MobMoveProbe.field(ahb.class, "r");
    doors(w, diff);
    walks(w, diff);
  }

  static void doors(W9 w, Field diff) throws Exception {
    // difficulty 2 (Normal) and 3 (Hard), door facing 0 and 1, three start offsets: the zombie of ZombieDoorWalkProbe, a door in a stone wall at x 60.
    for (int difficulty = 2; difficulty <= 3; difficulty++) for (int variant = 0; variant < 3; variant++) for (long seed = 0; seed < 1; seed++) {
      diff.set(w, rd.values()[difficulty]);
      VillagerProbe.reset(); VillageLiveProbe.W.roofs.clear(); VillageLiveProbe.W.events.clear(); VillageLiveProbe.W.day = false; VillageLiveProbe.W.rain = false;
      W9.cracks.clear(); W9.auxData.clear();
      MobMoveProbe.set(w, "s", new Random(2));
      wc c = new wc(w);
      MobMoveProbe.set(w, "A", c);
      for (int z = -60; z <= 160; z++) for (int y = 0; y <= 2; y++) VillageLiveProbe.put(60, y, z, 1, 0);
      VillageLiveProbe.rmdoor(60, 0, 50);
      VillageLiveProbe.door(60, 0, 50, variant == 1 ? 1 : 0);
      VillageLiveProbe.W.roofs.add(new int[] {61, 40, 75, 60});
      yv target = VillagerProbe.villager(w, 0, 88.5, 50.5, 7);
      for (int t = 0; t < 5; t++) { if (t % 60 == 0) c.a(62, 0, 50); c.a(); }
      yq z = new yq(w);
      double[][] starts = {{54.5, 50.5}, {55.5, 47.5}, {57.5, 53.5}};
      double[] sp = starts[variant];
      at(z, sp[0], 0, sp[1]);
      MobMoveProbe.set(z, "Z", new Random(seed));
      for (String n : new String[] {"y", "aO", "aM", "aN", "aP"}) MobMoveProbe.set(z, n, 0f);
      z.d(target);
      dh tag = new dh(); tag.a("CanBreakDoors", true); z.a(tag);
      VillagerProbe.World.entities.add(z);
      StringBuilder ticks = new StringBuilder();
      int lastAux = 0, lastCrack = 0, lastData = 0, lastItems = 0;
      for (int t = 0; t < 380; t++) {
        z.h();
        List run = (List) field(field(z, "c"), "c");
        int counter = -1; float g = 0, h = 0; boolean stopped = false;
        for (Object entry : run) { Object a = field(entry, "a"); if (a instanceof tz) { counter = MobMoveProbe.field(tz.class, "i").getInt(a); g = MobMoveProbe.field(uc.class, "g").getFloat(a); h = MobMoveProbe.field(uc.class, "h").getFloat(a); stopped = MobMoveProbe.field(uc.class, "f").getBoolean(a); } }
        int[] lo = VillagerProbe.World.cell(60, 0, 50), up = VillagerProbe.World.cell(60, 1, 50);
        StringBuilder aux = new StringBuilder(), cr = new StringBuilder();
        for (int i = lastAux; i < VillagerProbe.World.aux.size(); i++) aux.append(aux.length() > 0 ? "," : "").append("\"").append(VillagerProbe.World.aux.get(i)).append("|").append(W9.auxData.get(i)).append("\"");
        lastAux = VillagerProbe.World.aux.size();
        for (int i = lastCrack; i < W9.cracks.size(); i++) cr.append(cr.length() > 0 ? "," : "").append("\"").append(W9.cracks.get(i)).append("\"");
        lastCrack = W9.cracks.size();
        String it = VillagerProbe.World.spawned.size() > lastItems ? items() : "";
        lastItems = VillagerProbe.World.spawned.size();
        ticks.append(t > 0 ? "," : "").append("[").append(num(z.s)).append(",").append(num(z.t)).append(",").append(num(z.u)).append(",").append(z.E).append(",")
          .append(lo == null ? -1 : lo[0]).append(",").append(lo == null ? -1 : lo[1]).append(",").append(up == null ? -1 : up[0]).append(",").append(counter).append(",")
          .append(Float.toString(g)).append(",").append(Float.toString(h)).append(",").append(stopped).append(",[").append(cr).append("],[").append(aux).append("],[").append(it).append("]]");
      }
      System.out.println("{\"case\":\"door109\",\"difficulty\":" + difficulty + ",\"variant\":" + variant + ",\"seed\":" + seed + ",\"start\":[" + num(sp[0]) + "," + num(sp[1]) + "],\"ticks\":[" + ticks + "]}");
    }
  }

  static void put(int x, int y, int z, int id, int meta) { VillageLiveProbe.put(x, y, z, id, meta); }

  interface Build { void run(); }

  static void walk(W9 w, String name, Build build, double[] start, double[] goal, long seed, int nTicks) throws Exception {
    VillagerProbe.reset(); VillageLiveProbe.W.roofs.clear(); VillageLiveProbe.W.events.clear(); VillageLiveProbe.W.day = false; VillageLiveProbe.W.rain = false;
    MobMoveProbe.set(w, "s", new Random(2));
    MobMoveProbe.set(w, "A", new wc(w));
    build.run();
    yv target = VillagerProbe.villager(w, 0, goal[0], goal[2], 7);
    at(target, goal[0], goal[1], goal[2]);
    yq z = new yq(w);
    at(z, start[0], start[1], start[2]);
    MobMoveProbe.set(z, "Z", new Random(seed));
    for (String n : new String[] {"y", "aO", "aM", "aN", "aP"}) MobMoveProbe.set(z, n, 0f);
    z.d(target);
    VillagerProbe.World.entities.add(z);
    StringBuilder ticks = new StringBuilder(), paths = new StringBuilder();
    String lastPath = "";
    int contact = -1;
    for (int t = 0; t < nTicks; t++) {
      z.h();
      ayf p = (ayf) field(z.m(), "c");
      StringBuilder ps = new StringBuilder();
      if (p != null) for (int k = 0; k < p.d(); k++) { aye q = p.a(k); ps.append(k > 0 ? "," : "").append("[").append(q.a).append(",").append(q.b).append(",").append(q.c).append("]"); }
      if (!ps.toString().equals(lastPath)) { paths.append(paths.length() > 0 ? "," : "").append("[").append(t).append(",[").append(ps).append("]]"); lastPath = ps.toString(); }
      double dx = z.s - goal[0], dz = z.u - goal[2];
      if (contact < 0 && dx * dx + dz * dz < 4.0) contact = t;
      ticks.append(t > 0 ? "," : "").append("[").append(num(z.s)).append(",").append(num(z.t)).append(",").append(num(z.u)).append(",").append(z.D).append(",").append(z.E).append(",")
        .append(num(z.v)).append(",").append(num(z.w)).append(",").append(num(z.x)).append(",").append(p == null ? -1 : p.d()).append(",").append(p == null ? -1 : MobMoveProbe.field(ayf.class, "c").getInt(p)).append(",").append(z.aS() > 0).append("]");
    }
    StringBuilder cs = new StringBuilder();
    for (String k : VillagerProbe.World.cells.keySet()) { int[] c = VillagerProbe.World.cells.get(k); cs.append(cs.length() > 0 ? "," : "").append("[\"").append(k).append("\",").append(c[0]).append(",").append(c[1]).append("]"); }
    System.out.println("{\"case\":\"walk109\",\"name\":\"" + name + "\",\"seed\":" + seed + ",\"start\":[" + num(start[0]) + "," + num(start[1]) + "," + num(start[2]) + "],\"goal\":[" + num(goal[0]) + "," + num(goal[1]) + "," + num(goal[2])
      + "],\"contact\":" + contact + ",\"cells\":[" + cs + "],\"paths\":[" + paths + "],\"ticks\":[" + ticks + "]}");
  }

  static void line(int x, int z0, int z1, int y0, int y1, int id, int meta) { for (int z = z0; z <= z1; z++) for (int y = y0; y <= y1; y++) put(x, y, z, id, meta); }

  static void walks(W9 w, Field diff) throws Exception {
    diff.set(w, rd.values()[2]);
    double[] s = {54.5, 0, 50.5}, g = {66.5, 0, 50.5};
    final int FENCE = 85, GATE = 107, WALL = 139, SOUL = 88, LADDER = 65, STONE = 1, NFENCE = 113;
    for (long seed = 0; seed < 2; seed++) {
      walk(w, "fence-line", () -> line(60, 44, 56, 0, 0, FENCE, 0), s, g, seed, 140);
      walk(w, "fence-line-nether", () -> line(60, 44, 56, 0, 0, NFENCE, 0), s, g, seed, 140);
      walk(w, "wall-line", () -> line(60, 44, 56, 0, 0, WALL, 0), s, g, seed, 140);
      walk(w, "gate-closed", () -> { line(60, 44, 56, 0, 0, FENCE, 0); put(60, 0, 50, GATE, 0); }, s, g, seed, 140);
      walk(w, "gate-closed-facing1", () -> { line(60, 44, 56, 0, 0, FENCE, 0); put(60, 0, 50, GATE, 1); }, s, g, seed, 140);
      walk(w, "gate-open", () -> { line(60, 44, 56, 0, 0, FENCE, 0); put(60, 0, 50, GATE, 4); }, s, g, seed, 140);
      walk(w, "gate-open-facing1", () -> { line(60, 44, 56, 0, 0, FENCE, 0); put(60, 0, 50, GATE, 5); }, s, g, seed, 140);
      walk(w, "wall-gate-open", () -> { line(60, 44, 56, 0, 0, WALL, 0); put(60, 0, 50, GATE, 4); }, s, g, seed, 140);
      walk(w, "fence-post", () -> put(60, 0, 50, FENCE, 0), s, g, seed, 140);
      walk(w, "fence-post-1high-cave", () -> { line(60, 44, 56, 0, 0, FENCE, 0); line(60, 44, 56, 1, 1, STONE, 0); }, s, g, seed, 140);
      walk(w, "fence-row-along", () -> { line(57, 47, 53, 0, 0, FENCE, 0); for (int x = 57; x <= 63; x++) put(x, 0, 53, FENCE, 0); }, s, g, seed, 140);
      walk(w, "soul-sand", () -> { for (int x = 56; x <= 64; x++) for (int z = 40; z <= 60; z++) put(x, -1, z, SOUL, 0); }, s, g, seed, 140);
      walk(w, "soul-sand-1step", () -> { for (int x = 56; x <= 64; x++) for (int z = 40; z <= 60; z++) put(x, 0, z, SOUL, 0); }, new double[] {54.5, 0, 50.5}, new double[] {66.5, 1.0, 50.5}, seed, 140);
      walk(w, "ladder-wall", () -> { for (int x = 60; x <= 64; x++) for (int z = 40; z <= 60; z++) for (int y = 0; y <= 2; y++) put(x, y, z, STONE, 0); for (int y = 0; y <= 2; y++) put(59, y, 50, LADDER, 4); },
        s, new double[] {62.5, 3, 50.5}, seed, 160);
      walk(w, "ladder-wall-free", () -> { for (int x = 60; x <= 64; x++) for (int z = 40; z <= 60; z++) for (int y = 0; y <= 2; y++) put(x, y, z, STONE, 0); for (int y = 0; y <= 4; y++) put(59, y, 50, LADDER, 4); },
        s, new double[] {62.5, 3, 50.5}, seed, 160);
      walk(w, "ladder-row", () -> { for (int x = 58; x <= 62; x++) for (int y = 0; y <= 1; y++) put(x, y, 50, LADDER, 4); }, s, g, seed, 140);
      walk(w, "ladder-face", () -> { for (int z = 47; z <= 53; z++) for (int y = 0; y <= 2; y++) { put(60, y, z, STONE, 0); put(59, y, z, LADDER, 4); } }, new double[] {58.5, 0, 50.5}, new double[] {66.5, 0, 56.5}, seed, 160);
      walk(w, "ladder-face-tall", () -> { for (int z = 47; z <= 53; z++) for (int y = 0; y <= 5; y++) { put(60, y, z, STONE, 0); put(59, y, z, LADDER, 4); } }, new double[] {58.5, 0, 50.5}, new double[] {66.5, 0, 56.5}, seed, 160);
    }
  }
}
