import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

// Runs the unchanged PathFinder (ayg) on hand-built block worlds, like
// tools/probes/MobMoveProbe.java: the world is an ahb subclass with a block lookup
// (a(III)), the entities are constructor-less EntityPig (wo) doubles whose box,
// width, height and flags are set by reflection. ayg.a(sa, III, F) is the entity
// to block search PathNavigate.getPathToXYZ reaches through World.getEntityPathToXYZ
// (the ChunkCache wrapper of that method is skipped: it only snapshots blocks);
// ayg.a(sa, sa, F) is the entity to entity search of getPathToEntityLiving.
// Each scenario prints one JSON line: the box list that builds the world (later
// boxes win; ids 0 air, 1 stone, 2 grass, 9 water, 11 lava), the entity, the flags
// (PathFinder e openDoors, f breakDoors, g avoidsWater, h canSwim) and the PathEntity
// point list or null.
//
public class PathProbe106 {
  static List<int[]> boxes = new ArrayList<>();

  // Every scenario sits dy blocks up: PathFinder.getSafePoint only follows a fall while
  // y > 0, so the cases near y 0 (dy = 0) record that edge and the rest stay clear of it.
  static int dy = 32;

  static void box(int x0, int y0, int z0, int x1, int y1, int z1, int id) { box(x0, y0, z0, x1, y1, z1, id, 0); }
  static void box(int x0, int y0, int z0, int x1, int y1, int z1, int id, int meta) { boxes.add(new int[] {x0, y0 + dy, z0, x1, y1 + dy, z1, id, meta}); }

  static int blockId(int x, int y, int z) {
    int id = 0;
    for (int[] b : boxes) if (x >= b[0] && x <= b[3] && y >= b[1] && y <= b[4] && z >= b[2] && z <= b[5]) id = b[6];
    return id;
  }

  static int blockMeta(int x, int y, int z) {
    int id = 0, meta = 0;
    for (int[] b : boxes) if (x >= b[0] && x <= b[3] && y >= b[1] && y <= b[4] && z >= b[2] && z <= b[5]) { id = b[6]; meta = b[7]; }
    return meta;
  }

  public static class ProbeWorld extends ahb {
    ProbeWorld() { super((azc) null, null, (aqo) null, (ahj) null, null); }
    protected apu j() { return null; }
    protected int p() { return 0; }
    public sa a(int id) { return null; }
    public aji a(int x, int y, int z) { return aji.e(blockId(x, y, z)); }
    public int e(int x, int y, int z) { return blockMeta(x, y, z); }
    public boolean d(int x, int y, int z) { return true; }
    public boolean b(int x0, int y0, int z0, int x1, int y1, int z1) { return true; }
    public List a(sa entity, azt box) { return new ArrayList(); }
  }

  static sun.misc.Unsafe unsafe() throws Exception {
    Field f = sun.misc.Unsafe.class.getDeclaredField("theUnsafe");
    f.setAccessible(true);
    return (sun.misc.Unsafe) f.get(null);
  }

  static Field field(Class<?> c, String name) throws Exception {
    for (; c != null; c = c.getSuperclass())
      try {
        Field f = c.getDeclaredField(name);
        f.setAccessible(true);
        return f;
      } catch (NoSuchFieldException e) {}
    throw new NoSuchFieldException(name);
  }

  static void set(Object o, String name, Object v) throws Exception { field(o.getClass(), name).set(o, v); }
  static double d(Object o, String name) throws Exception { return field(o.getClass(), name).getDouble(o); }
  static float fl(Object o, String name) throws Exception { return field(o.getClass(), name).getFloat(o); }
  static boolean b(Object o, String name) throws Exception { return field(o.getClass(), name).getBoolean(o); }

  static Method method(Class<?> c, String name, Class<?>... args) throws Exception {
    for (; c != null; c = c.getSuperclass())
      try {
        Method m = c.getDeclaredMethod(name, args);
        m.setAccessible(true);
        return m;
      } catch (NoSuchMethodException e) {}
    throw new NoSuchMethodException(name);
  }

  static sw spawn(sun.misc.Unsafe u, ProbeWorld w, double x, double y, double z, float width, float height, boolean inWater, boolean inLava) throws Exception {
    sw e = (sw) u.allocateInstance(wo.class);
    set(e, "o", w);
    set(e, "Z", new Random(1));
    set(e, "C", azt.a(0, 0, 0, 0, 0, 0));
    set(e, "M", width);
    set(e, "N", height);
    method(sa.class, "b", double.class, double.class, double.class).invoke(e, x, y, z);
    set(e, "ac", inWater); // Entity.inWater, read by isInWater (sa.M)
    return e;
  }

  static String num(double v) { return Double.toString(v); }
  static String num(float v) { return Float.toString(v); }

  static String worldJson() {
    StringBuilder s = new StringBuilder("[");
    for (int i = 0; i < boxes.size(); i++) {
      int[] b = boxes.get(i);
      if (i > 0) s.append(",");
      s.append("[").append(b[0]).append(",").append(b[1]).append(",").append(b[2]).append(",").append(b[3]).append(",").append(b[4]).append(",").append(b[5]).append(",").append(b[6]).append(",").append(b[7]).append("]");
    }
    return s.append("]").toString();
  }

  static String pathJson(ayf path) {
    if (path == null) return "null";
    StringBuilder s = new StringBuilder("[");
    for (int i = 0; i < path.d(); i++) {
      aye p = path.a(i);
      if (i > 0) s.append(",");
      s.append("[").append(p.a).append(",").append(p.b).append(",").append(p.c).append("]");
    }
    return s.append("]").toString();
  }

  static void scenario(sun.misc.Unsafe u, ProbeWorld w, String name, String type, float width, float height, double[] from, double[] to, boolean entityTarget, float range, boolean avoidsWater, boolean canSwim, boolean inWater, boolean inLava) throws Exception {
    scenario(u, w, name, type, width, height, from, to, entityTarget, range, avoidsWater, canSwim, inWater, inLava, true, false);
  }

  static void scenario(sun.misc.Unsafe u, ProbeWorld w, String name, String type, float width, float height, double[] from, double[] to, boolean entityTarget, float range, boolean avoidsWater, boolean canSwim, boolean inWater, boolean inLava, boolean openDoors, boolean breakDoors) throws Exception {
    from = new double[] {from[0], from[1] + dy, from[2]};
    to = new double[] {to[0], to[1] + dy, to[2]};
    sw e = spawn(u, w, from[0], from[1], from[2], width, height, inWater, inLava);
    ayg finder = new ayg(w, openDoors, breakDoors, avoidsWater, canSwim);
    ayf path;
    String target;
    if (entityTarget) {
      sw t = spawn(u, w, to[0], to[1], to[2], 0.6f, 1.8f, false, false);
      path = finder.a((sa) e, (sa) t, range);
      target = "{\"entity\":[" + num(to[0]) + "," + num(to[1]) + "," + num(to[2]) + "]}";
    } else {
      path = finder.a((sa) e, (int) to[0], (int) to[1], (int) to[2], range);
      target = "{\"block\":[" + (int) to[0] + "," + (int) to[1] + "," + (int) to[2] + "]}";
    }
    System.out.println("{\"case\":\"path\",\"name\":\"" + name + "\",\"entity\":{\"type\":\"" + type + "\",\"x\":" + num(from[0]) + ",\"y\":" + num(from[1]) + ",\"z\":" + num(from[2]) + ",\"width\":" + num(width) + ",\"height\":" + num(height)
      + ",\"inWater\":" + inWater + ",\"inLava\":" + inLava + "},\"target\":" + target + ",\"range\":" + num(range)
      + ",\"flags\":{\"openDoors\":" + openDoors + ",\"breakDoors\":" + breakDoors + ",\"avoidsWater\":" + avoidsWater + ",\"canSwim\":" + canSwim + "},\"world\":" + worldJson() + ",\"path\":" + pathJson(path) + "}");
  }


  static void floor() {
    boxes.clear();
    box(-100, -10, -100, 100, 0, 100, 1);
  }

  static final double[] ORIGIN = {0.5, 1.0, 0.5};

  // The cell test of every block: ayg.a (public static, 8 arguments) on a one cell footprint with the block at (0, 1, 0).
  static void cell(sun.misc.Unsafe u, ProbeWorld w, int id, int meta, int below, int belowMeta, int above, int aboveMeta) throws Exception {
    floor();
    box(0, 1, 0, 0, 1, 0, id, meta);
    if (below >= 0) box(0, 0, 0, 0, 0, 0, below, belowMeta);
    if (above >= 0) box(0, 2, 0, 0, 2, 0, above, aboveMeta);
    sw e = spawn(u, w, 10.5, 1 + dy, 10.5, 0.6f, 1.8f, false, false);
    aye one = new aye(1, 1, 1);
    int y = 1 + dy;
    aji blk = w.a(0, y, 0);
    int a = ayg.a((sa) e, 0, y, 0, one, false, false, true);
    int avoid = ayg.a((sa) e, 0, y, 0, one, true, false, true);
    int closed = ayg.a((sa) e, 0, y, 0, one, false, false, false);
    int brk = ayg.a((sa) e, 0, y, 0, one, false, true, true);
    int brkClosed = ayg.a((sa) e, 0, y, 0, one, false, true, false);
    System.out.println("{\"case\":\"cell\",\"id\":" + id + ",\"meta\":" + meta + ",\"below\":[" + below + "," + belowMeta + "],\"above\":[" + above + "," + aboveMeta + "],\"cls\":\"" + blk.getClass().getName() + "\",\"render\":" + blk.b()
      + ",\"blocksMovement\":" + blk.b((ahl) w, 0, y, 0) + ",\"materialBlocks\":" + blk.o().c() + ",\"code\":" + a + ",\"avoid\":" + avoid + ",\"noOpen\":" + closed + ",\"breakDoors\":" + brk + ",\"breakNoOpen\":" + brkClosed + "}");
  }

  // A 3 high stone wall across the corridor at x = 3 (z -3..3) with a 2 high gap (3, 1..2, 0) holding the block under test at y 1 (so no jump over a 1 high block fits under the stone at y 3), a zombie at the origin side, the target beyond: the
  // path goes through the gap (about 7 points) or around the wall end.
  static void gap(sun.misc.Unsafe u, ProbeWorld w, String name, int id, int meta, int id2, int meta2, boolean open, boolean brk) throws Exception {
    floor();
    box(3, 1, -3, 3, 3, 3, 1);
    box(3, 1, 0, 3, 2, 0, 0);
    box(3, 1, 0, 3, 1, 0, id, meta);
    if (id2 >= 0) box(3, 2, 0, 3, 2, 0, id2, meta2);
    scenario(u, w, name, "zombie", 0.6f, 1.8f, ORIGIN, new double[] {6, 1, 0}, false, 40f, false, false, false, false, open, brk);
  }

  public static void main(String[] args) throws Exception {
    aji.p();
    sun.misc.Unsafe u = unsafe();
    ProbeWorld world = (ProbeWorld) u.allocateInstance(ProbeWorld.class);
    set(world, "s", new Random(2));
    set(world, "C", new qi());

    // 1. Sweep: every registered block id, metadata 0..15, in an empty column; doors with their upper half.
    for (int id = 1; id <= 175; id++) {
      if (aji.e(id) == null) continue;
      for (int meta = 0; meta < 16; meta++) {
        if (id == 64 || id == 71) {
          if (meta < 8) cell(u, world, id, meta, -1, 0, id, 8);
          else cell(u, world, id, meta, id, 0, -1, 0);
        } else cell(u, world, id, meta, -1, 0, -1, 0);
      }
    }

    // 2. Gap scenarios: every block id at metadata 0 (doors with the upper half), then the states the task names.
    for (int id = 1; id <= 175; id++) {
      if (aji.e(id) == null) continue;
      if (id == 64 || id == 71) continue;
      gap(u, world, "gap-" + id + "-0", id, 0, -1, 0, true, false);
    }
    int[][] states = {
      {96, 0}, {96, 4}, {96, 8}, {96, 12}, {107, 0}, {107, 4}, {107, 1}, {107, 5}, {44, 0}, {44, 8}, {126, 0}, {126, 8}, {53, 0}, {53, 4}, {67, 4}, {78, 0}, {78, 3}, {78, 7}, {26, 0}, {26, 8}, {26, 4},
      {92, 0}, {92, 6}, {50, 5}, {50, 1}, {69, 5}, {69, 1}, {77, 1}, {77, 9}, {70, 0}, {70, 1}, {72, 0}, {72, 1}, {55, 0}, {55, 15}, {93, 0}, {93, 2}, {149, 0}, {149, 4}, {132, 0}, {132, 1}, {131, 0}, {131, 4}, {65, 2}, {65, 4}, {106, 1}, {106, 0},
      {63, 0}, {63, 8}, {68, 2}, {66, 0}, {66, 1}, {66, 6}, {27, 0}, {27, 8}, {28, 0}, {28, 8}, {157, 0}, {157, 8}, {139, 0}, {85, 0}, {113, 0}, {101, 0}, {102, 0}, {30, 0}, {31, 1}, {32, 0}, {37, 0}, {38, 0}, {59, 7}, {83, 0}, {104, 7}, {115, 3}, {140, 1}, {144, 1}, {144, 3}, {145, 0}, {145, 8}, {171, 0}, {171, 15}, {90, 0}, {90, 2}, {119, 0}, {51, 0}, {51, 15}, {8, 0}, {9, 0}, {10, 0}, {11, 0}, {120, 0}, {120, 4}, {118, 0}, {118, 3}, {117, 0}, {154, 0}, {116, 0}, {54, 2}, {130, 2}, {61, 2}, {58, 0}, {72, 15}
    };
    for (int[] s : states) gap(u, world, "state-" + s[0] + "-" + s[1], s[0], s[1], -1, 0, true, false);
    // Doors: lower half in the gap, upper half above; metadata of the lower half 0..7 (bit 4 open, 8 = upper, 16 = hinge via the upper half's bit 1).
    for (int id : new int[] {64, 71}) {
      for (int lower : new int[] {0, 1, 2, 3, 4, 5, 6, 7}) {
        gap(u, world, "door-" + id + "-" + lower + "-hinge0", id, lower, id, 8, true, false);
        gap(u, world, "door-" + id + "-" + lower + "-hinge1", id, lower, id, 9, true, false);
      }
      for (int lower : new int[] {0, 4}) {
        gap(u, world, "door-" + id + "-" + lower + "-noopen", id, lower, id, 8, false, false);
        gap(u, world, "door-" + id + "-" + lower + "-break", id, lower, id, 8, true, true);
        gap(u, world, "door-" + id + "-" + lower + "-break-noopen", id, lower, id, 8, false, true);
      }
    }
    // Door sitting two blocks high beside a one high gap, and a gap where only the upper cell is a door (the lower is air).
    gap(u, world, "door-upper-only-closed", 0, 0, 64, 8, true, false);
    gap(u, world, "door-lower-only-closed", 64, 0, 0, 0, true, false);
    // Trapdoor gap flags, fence gate gap with breakDoors, fence with a gate.
    gap(u, world, "state-96-0-break", 96, 0, -1, 0, true, true);
    gap(u, world, "state-96-4-break", 96, 4, -1, 0, true, true);
    gap(u, world, "state-107-0-break", 107, 0, -1, 0, true, true);
    gap(u, world, "state-107-4-break", 107, 4, -1, 0, true, true);
    gap(u, world, "state-107-0-noopen", 107, 0, -1, 0, false, false);
    gap(u, world, "state-107-4-noopen", 107, 4, -1, 0, false, false);
    gap(u, world, "state-96-0-noopen", 96, 0, -1, 0, false, false);
    gap(u, world, "state-96-4-noopen", 96, 4, -1, 0, false, false);

    // Rails: a line of rails across the corridor (x = 3, z -3..3) with the mob off the rails (blocked, -3) and on the rail line (start cell is a rail).
    for (int rail : new int[] {66, 27, 28, 157}) {
      floor();
      box(3, 1, -3, 3, 1, 3, rail, 0);
      scenario(u, world, "rail-wall-" + rail + "-off", "zombie", 0.6f, 1.8f, ORIGIN, new double[] {6, 1, 0}, false, 40f, false, false, false, false);
      floor();
      box(3, 1, -3, 3, 1, 3, rail, 0);
      scenario(u, world, "rail-wall-" + rail + "-on", "zombie", 0.6f, 1.8f, new double[] {3.5, 1.0, 0.5}, new double[] {6, 1, 0}, false, 40f, false, false, false, false);
      floor();
      box(-1, 1, 0, 8, 1, 0, rail, 1);
      scenario(u, world, "rail-row-" + rail + "-on", "zombie", 0.6f, 1.8f, ORIGIN, new double[] {6, 1, 0}, false, 40f, false, false, false, false);
    }
    // Rail on a slope-free dip: the mob stands on a rail below it (the rail one block under the entity's cell counts).
    floor();
    box(3, 0, -3, 3, 0, 3, 66, 0);
    box(3, 1, -3, 3, 1, 3, 66, 0);
    scenario(u, world, "rail-wall-below-on", "zombie", 0.6f, 1.8f, new double[] {3.5, 2.0, 0.5}, new double[] {6, 1, 0}, false, 40f, false, false, false, false);
    // Fence gate and fence as the only way through a long fence: gate open leads through, closed goes around.
    for (int meta : new int[] {0, 4}) {
      floor();
      box(3, 1, -3, 3, 1, 3, 85, 0);
      box(3, 1, 0, 3, 1, 0, 107, meta);
      scenario(u, world, "gate-in-fence-" + meta, "zombie", 0.6f, 1.8f, ORIGIN, new double[] {6, 1, 0}, false, 40f, false, false, false, false);
      floor();
      box(3, 1, -3, 3, 1, 3, 96, 0);
      box(3, 1, 0, 3, 1, 0, 96, meta);
      scenario(u, world, "trapdoor-wall-" + meta, "zombie", 0.6f, 1.8f, ORIGIN, new double[] {6, 1, 0}, false, 40f, false, false, false, false);
    }
    // Trapdoor floor (a mob walking over a trapdoor laid on the ground y = 1 over a hole): trapdoor cells 1..2 open/closed in the path itself.
    for (int meta : new int[] {0, 4}) {
      floor();
      box(-1, 1, 0, 8, 1, 0, 96, meta);
      scenario(u, world, "trapdoor-row-" + meta, "zombie", 0.6f, 1.8f, ORIGIN, new double[] {6, 1, 0}, false, 40f, false, false, false, false);
    }
  }
}
