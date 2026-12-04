// b108 path108: WHEN does a pressure plate or tripwire power, relative to the entity that presses it? Executed on the unchanged 1.7.10 classes inside RedstoneProbe's
// real World/Chunk harness (native setBlock, setBlockMetadataWithNotify, neighbour notification, scheduled-tick copy of WorldServer.tickUpdates).
// One probe tick = World.time++, tickUpdates(false) (the scheduled plate/tripwire polls), then the entities' own updates in list order (World.updateEntities).
// The log of each tick lists every setBlock (s), setMetadata (m), neighbour notify (n), sound (p), scheduled tick (t) and updateTick (u), and E:<name> markers before each entity step,
// so the position of the plate's metadata change among the entities' moves is on record. Entities: real zombie (yq), item (xk), arrow (zc), minecart (xs) built with their constructors;
// the player (mw) and bat (we) are allocated without a constructor and moved by Entity.moveEntity (sa.d) with a fixed step. Every press comes from Entity.moveEntity -> sa.I.
import java.lang.reflect.*;
import java.util.*;

public class PlateTiming108Probe {
  static sun.misc.Unsafe unsafe;
  static class PW extends RedstoneProbe.W {
    public List a(Class c, azt box) { return a(c, box, (sj) null); }
    public List b(sa e, azt box) { return a(e, box, (sj) null); }
  }
  static PW world() throws Exception {
    RedstoneProbe.W base = RedstoneProbe.world(1);
    PW w = (PW) unsafe.allocateInstance(PW.class);
    for (Class<?> c = RedstoneProbe.W.class; c != null; c = c.getSuperclass())
      for (Field f : c.getDeclaredFields()) { if (Modifier.isStatic(f.getModifiers())) continue; f.setAccessible(true); f.set(w, f.get(base)); }
    for (Field f : ahb.class.getDeclaredFields()) if (!Modifier.isStatic(f.getModifiers()) && (f.getType() == List.class || f.getType() == ArrayList.class)) { f.setAccessible(true); if (f.get(w) == null) f.set(w, new ArrayList()); }
    return w;
  }
  static String q(String s) { return "\"" + s + "\""; }
  static void poke(Object o, String n, Object v) throws Exception { Field f = RedstoneProbe.field(sa.class, n); /* Entity's own fields (a subclass may declare one of the same name) */ if (v instanceof Float) f.setFloat(o, (Float) v); else if (v instanceof Double) f.setDouble(o, (Double) v); else if (v instanceof Boolean) f.setBoolean(o, (Boolean) v); else f.set(o, v); }
  static Method setSize;
  // A constructor-less entity (player, bat): world, box, position and the fields Entity.moveEntity reads.
  static sa bare(Class<?> cls, PW w, double x, double y, double z, float width, float height) throws Exception {
    sa e = (sa) unsafe.allocateInstance(cls);
    e.o = w;
    poke(e, "Z", new Random(3));
    RedstoneProbe.field(sa.class, "C").set(e, azt.a(x - width / 2, y, z - width / 2, x + width / 2, y + height, z + width / 2));
    e.s = x; e.t = y; e.u = z;
    poke(e, "M", width); poke(e, "N", height);
    for (String n : new String[] {"k", "J", "f"}) poke(e, n, Boolean.TRUE); poke(e, "ab", 1); poke(e, "j", 1.0); // the Entity constructor's non-zero defaults (checked against a constructed zombie)
    RedstoneProbe.field(sa.class, "af").set(e, new te(e));
    { te dw = new te(e); RedstoneProbe.field(sa.class, "af").set(e, dw); dw.a(0, Byte.valueOf((byte) 0)); dw.a(1, Short.valueOf((short) 300)); } // the Entity constructor's two watched objects
    { Method m = sa.class.getDeclaredMethod("c"); m.setAccessible(true); m.invoke(e); } // Entity.entityInit (virtual): the data watcher's flags
    if (e instanceof yz) { Field f = RedstoneProbe.field(yz.class, "bE"); f.set(e, unsafe.allocateInstance(f.getType())); }
    return e;
  }
  interface Mover { void step(sa e) throws Exception; }
  static class Ent { String name; sa e; Mover mover; Ent(String n, sa e, Mover m) { name = n; this.e = e; mover = m; } }
  static void add(PW w, sa e) { apx c = w.e((int) Math.floor(e.s) >> 4, (int) Math.floor(e.u) >> 4); c.a(e); }
  static void move(sa e, double dx, double dy, double dz) { e.d(dx, dy, dz); }
  static final int[] IDS = {72, 70, 147, 148};
  static final String[] PLATES = {"wooden", "stone", "gold", "iron"};

  // plate at (3,1,3) on stone floor y 0; tripwire line along x at z 3: hooks (1,1,3) facing east and (6,1,3) facing west, string 2..5? string cells x 2..5 with hooks at 1 and 6.
  static void floor(PW w, int x0, int x1, int z0, int z1) { for (int x = x0; x <= x1; x++) for (int z = z0; z <= z1; z++) w.raw(x, 0, z, aji.e(1), 0); }

  static String run(String entity, String block, int ticks, PW w, List<Ent> ents, int[] watch, StringBuilder extra) throws Exception {
    StringBuilder rows = new StringBuilder();
    int[] last = new int[watch.length / 3];
    for (int i = 0; i < last.length; i++) last[i] = w.e(watch[i * 3], watch[i * 3 + 1], watch[i * 3 + 2]);
    for (int t = 1; t <= ticks; t++) {
      w.tick = t; w.log.setLength(0);
      w.time++;
      w.add("T");
      w.tickUpdates();
      for (Ent en : ents) {
        if (en.e.K) continue;
        w.add("E:" + en.name);
        en.mover.step(en.e);
        w.add("/E");
      }
      StringBuilder metas = new StringBuilder();
      for (int i = 0; i < last.length; i++) metas.append(i > 0 ? "," : "").append(w.e(watch[i * 3], watch[i * 3 + 1], watch[i * 3 + 2]));
      StringBuilder pos = new StringBuilder();
      for (Ent en : ents) pos.append(pos.length() > 0 ? "," : "").append("[").append(en.e.s).append(",").append(en.e.t).append(",").append(en.e.u).append(",").append(en.e.K ? 1 : 0).append("]");
      rows.append(rows.length() > 0 ? "," : "").append("{\"t\":").append(t).append(",\"meta\":[").append(metas).append("],\"pos\":[").append(pos).append("],\"log\":").append(q(w.log.toString())).append("}");
    }
    return "{\"entity\":" + q(entity) + ",\"block\":" + q(block) + (extra == null ? "" : "," + extra) + ",\"ticks\":[" + rows + "]}";
  }

  public static void main(String[] a) throws Exception {
    Field uf = sun.misc.Unsafe.class.getDeclaredField("theUnsafe"); uf.setAccessible(true); unsafe = (sun.misc.Unsafe) uf.get(null); RedstoneProbe.unsafe = unsafe;
    aji.p(); adb.l();
    List<String> out = new ArrayList<>();
    for (int k = 0; k < 4; k++) {
      String pn = PLATES[k]; aji plate = aji.e(IDS[k]);
      // walking mob, player and bat: moveEntity steps of 0.1 along +x at ground level from x 1.5 (plate at x 3), 60 ticks.
      for (String kind : new String[] {"mob", "player", "bat"}) {
        PW w = world(); floor(w, 0, 10, 0, 6); w.raw(3, 1, 3, plate, 0);
        sa e;
        if (kind.equals("mob")) { e = new yq(w); e.b(1.5, 1.0, 3.5); RedstoneProbe.field(sa.class, "Z").set(e, new Random(5)); }
        else if (kind.equals("player")) e = bare(mw.class, w, 1.5, 1.0, 3.5, 0.6f, 1.8f);
        else e = bare(we.class, w, 1.5, 1.0, 3.5, 0.5f, 0.9f);
        add(w, e);
        List<Ent> ents = new ArrayList<>(); ents.add(new Ent(kind, e, x -> move(x, 0.1, -0.0784, 0)));
        out.add(run(kind, pn, 60, w, ents, new int[] {3, 1, 3}, null));
      }
      // dropped item: spawned 1.5 above the plate, falls with its own onUpdate (EntityItem.onUpdate -> moveEntity).
      {
        PW w = world(); floor(w, 0, 10, 0, 6); w.raw(3, 1, 3, plate, 0);
        xk item = new xk(w, 3.5, 2.5, 3.5, new add(adb.d(1), 1, 0));
        item.v = 0; item.w = 0; item.x = 0;
        add(w, item);
        List<Ent> ents = new ArrayList<>(); ents.add(new Ent("item", item, x -> x.h()));
        out.add(run("item", pn, 70, w, ents, new int[] {3, 1, 3}, null));
      }
      // arrow shot straight down over the plate: onUpdate until it lands in the stone under the plate.
      {
        PW w = world(); floor(w, 0, 10, 0, 6); w.raw(3, 1, 3, plate, 0);
        zc arrow = new zc(w, 3.5, 3.0, 3.5);
        arrow.c(0, -1, 0, 1.5f, 0f);
        add(w, arrow);
        List<Ent> ents = new ArrayList<>(); ents.add(new Ent("arrow", arrow, x -> x.h()));
        out.add(run("arrowDown", pn, 40, w, ents, new int[] {3, 1, 3}, null));
      }
      // arrow flying sideways just above the floor through the plate cell.
      {
        PW w = world(); floor(w, 0, 10, 0, 6); w.raw(3, 1, 3, plate, 0);
        zc arrow = new zc(w, 0.5, 1.1, 3.5);
        arrow.c(1, 0, 0, 1.0f, 0f);
        add(w, arrow);
        List<Ent> ents = new ArrayList<>(); ents.add(new Ent("arrowSide", arrow, x -> x.h()));
        out.add(run("arrowSide", pn, 40, w, ents, new int[] {3, 1, 3}, null));
      }
      // minecart rolling over the plate on bare ground.
      {
        PW w = world(); floor(w, 0, 10, 0, 6); w.raw(3, 1, 3, plate, 0);
        xs cart = new xs(w, 0.5, 1.35, 3.5);
        cart.v = 0.2;
        add(w, cart);
        List<Ent> ents = new ArrayList<>(); ents.add(new Ent("minecart", cart, x -> { x.v = 0.2; x.h(); })); // a cart on bare ground loses half its speed a tick, so it is pushed each tick
        out.add(run("minecart", pn, 60, w, ents, new int[] {3, 1, 3}, null));
      }
      // Order: two plates, two mobs. Mob A (list first) walks onto plate P1 at x 3, mob B walks onto plate P2 at x 3 on row z 5. Records where each plate's change sits relative to E:marks.
      {
        PW w = world(); floor(w, 0, 10, 0, 8); w.raw(3, 1, 3, plate, 0); w.raw(3, 1, 5, plate, 0);
        sa e1 = new yq(w); e1.b(1.5, 1.0, 3.5); sa e2 = new yq(w); e2.b(1.5, 1.0, 5.5);
        add(w, e1); add(w, e2);
        List<Ent> ents = new ArrayList<>(); ents.add(new Ent("A", e1, x -> move(x, 0.1, -0.0784, 0))); ents.add(new Ent("B", e2, x -> move(x, 0.1, -0.0784, 0)));
        out.add(run("twoMobs", pn, 40, w, ents, new int[] {3, 1, 3, 3, 1, 5}, null));
      }
    }
    // Tripwire line along x at z 3: stone anchors x 0 and 7, hooks x 1 (facing east, 3) and x 6 (west, 1), strings x 2..5. Entities walk across at x 3.
    for (String kind : new String[] {"mob", "player", "item", "arrowSide", "minecart"}) {
      PW w = world(); floor(w, 0, 10, 0, 6);
      w.raw(0, 1, 3, aji.e(1), 0); w.raw(7, 1, 3, aji.e(1), 0);
      aji hook = aji.e(131), string = aji.e(132);
      w.d(1, 1, 3, hook, 3, 3); hook.e((ahb) w, 1, 1, 3, 3);
      for (int x = 2; x <= 5; x++) { w.d(x, 1, 3, string, 0, 3); string.e((ahb) w, x, 1, 3, 0); }
      w.d(6, 1, 3, hook, 1, 3); hook.e((ahb) w, 6, 1, 3, 1);
      List<Ent> ents = new ArrayList<>();
      sa e;
      if (kind.equals("mob")) { e = new yq(w); e.b(2.5, 1.0, 3.5); ents.add(new Ent(kind, e, x -> move(x, 0.1, -0.0784, 0))); }
      else if (kind.equals("player")) { e = bare(mw.class, w, 2.5, 1.0, 3.5, 0.6f, 1.8f); ents.add(new Ent(kind, e, x -> move(x, 0.1, -0.0784, 0))); }
      else if (kind.equals("item")) { xk item = new xk(w, 3.5, 2.5, 3.5, new add(adb.d(1), 1, 0)); item.v = 0; item.w = 0; item.x = 0; e = item; ents.add(new Ent(kind, e, x -> x.h())); }
      else if (kind.equals("arrowSide")) { zc ar = new zc(w, 1.5, 1.1, 3.5); ar.c(1, 0, 0, 1.0f, 0f); e = ar; ents.add(new Ent(kind, e, x -> x.h())); }
      else { xs cart = new xs(w, 1.5, 1.35, 3.5); cart.v = 0.2; e = cart; ents.add(new Ent(kind, e, x -> { x.v = 0.2; x.h(); })); }
      add(w, e);
      out.add(run(kind, "tripwire", 50, w, ents, new int[] {1, 1, 3, 3, 1, 3, 6, 1, 3}, null));
    }
    System.out.println("[" + String.join(",\n", out) + "]");
  }
}
