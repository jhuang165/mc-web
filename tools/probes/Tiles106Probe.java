import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.*;

// b106 tiles106: raw item stack counts (65, 100, 127, 0, -1, -128) on the unchanged 1.7.10 classes.
//   mob     EntityList.createEntityFromNBT (sg.a) over an Equipment list with those Count bytes for a zombie, skeleton, pigman and creeper; then EntityLiving.writeEntityToNBT,
//           dropEquipment (sw.a(ZI)) with DropChances and recentlyHit, and EntityLiving.onLivingUpdate (sw.e: the canPickUpLoot pickup loop, over EntityItems in a world double that is a WorldServer (mt) subclass)
//   cart    EntityMinecartChest (xm) / EntityMinecartHopper (xr) with raw slot stacks: hopper pickup of item entities, killMinecart spill (script: scenario NAME TICKS | rail X Y Z META | cart ID chest|hopper X Y Z | cslot ID SLOT ITEM COUNT DMG | entity X Y Z ITEM COUNT DMG | event TICK kill ID)
//   bench   the Tiles105Probe click-script runner over the workbench container (aaf, ContainerWorkbench) with a `bench` line
// Script lines: case NAME | mob zombie|skeleton|pigman|creeper | eq SLOT ID COUNT DMG | chance c0..c4 | pickup 0|1 | item ID COUNT DMG | seed N | die HIT LOOT | tick | end
public class Tiles106Probe {
  static class Tracker extends mn { Tracker() { super(null); } public void a(sa e, ft p) {} }
  static class SW extends mt {
    static List<xk> loot = new ArrayList<>();
    static List<Object> spawned = new ArrayList<>();
    static mn tracker;
    SW() { super(null, null, null, 0, null, null); }
    public mn r() { return tracker; }
    public boolean d(sa e) { spawned.add(e); return true; }
    public aji a(int x, int y, int z) { return aji.e(y < 0 ? 1 : 0); }
    public boolean d(int x, int y, int z) { return true; }
    public boolean b(int a, int b, int c, int d, int e, int f) { return true; }
    public apx d(int x, int z) { return DifficultyProbe.World.chunk; }
    public int k(int x, int y, int z) { return 0; }
    public float n(int x, int y, int z) { return 0.5f; }
    public int e(int x, int y, int z) { return 0; }
    public void a(sa e, byte s) {}
    public void a(sa e, String s, float v, float p) {}
    public void a(String n, double x, double y, double z, double a, double b, double c) {}
    public List a(sa e, azt box) { List<azt> out = new ArrayList<>(); return out; }
    public List b(sa e, azt box) { return new ArrayList(); }
    public List a(Class c, azt box) { List<xk> out = new ArrayList<>(); if (c == xk.class) for (xk i : loot) if (!i.K && i.C.b(box)) out.add(i); return out; }
    public List a(sa e, azt box, sj s) { return new ArrayList(); }
    public List a(Class c, azt box, sj s) { return new ArrayList(); }
    public bac W() { return HorseProbe.World.board; }
  }
  static SW world;

  static void setup() throws Exception {
    PlayerDamageProbe.init();
    sun.misc.Unsafe u = PlayerDamageProbe.u;
    ArmorEnchantmentProbe.U = u;
    world = (SW) u.allocateInstance(SW.class);
    for (Class<?> c = ahb.class; c != null; c = c.getSuperclass()) {
      if (c == Object.class) break;
      for (Field f : c.getDeclaredFields()) {
        if (java.lang.reflect.Modifier.isStatic(f.getModifiers())) continue;
        f.setAccessible(true);
        f.set(world, f.get(PlayerDamageProbe.w));
      }
    }
    SW.tracker = (mn) u.allocateInstance(Tracker.class);
  }

  static String q(String s) { return "\"" + s + "\""; }
  static String list(List<String> v) { return "[" + String.join(",", v) + "]"; }
  static String stk(add s) { return s == null ? "null" : "[" + adb.b(s.b()) + "," + s.b + "," + s.k() + "]"; }
  static String gear(sw m) { List<String> o = new ArrayList<>(); for (int i = 0; i < 5; i++) o.add(stk(m.q(i))); return list(o); }
  static String saved(dh t) {
    dq l = t.c("Equipment", 10); List<String> o = new ArrayList<>();
    for (int i = 0; i < l.c(); i++) { dh c = l.b(i); o.add(((java.util.Set) c.c()).isEmpty() ? "null" : "[" + c.e("id") + "," + c.d("Count") + "," + c.e("Damage") + "]"); }
    return list(o);
  }
  static String chances(sw m) throws Exception { float[] c = (float[]) MobMoveProbe.field(sw.class, "e").get(m); List<String> o = new ArrayList<>(); for (float f : c) o.add(Float.toString(f)); return list(o); }
  static String spawnedItems() { List<String> o = new ArrayList<>(); for (Object e : SW.spawned) if (e instanceof xk) o.add(stk(((xk) e).f())); return list(o); }

  static void inventory(sun.misc.Unsafe u) throws Exception {
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
    String name = null, line;
    ZeroStacksProbe.P player = null; yx inv = null; zs container = null;
    List<String> results = new ArrayList<>();
    while ((line = in.readLine()) != null) {
      line = line.trim();
      if (line.isEmpty() || line.startsWith("#")) continue;
      String[] p = line.split("\\s+");
      switch (p[0]) {
        case "case" -> {
          name = p[1];
          player = (ZeroStacksProbe.P) u.allocateInstance(ZeroStacksProbe.P.class);
          MobMoveProbe.field(sa.class, "o").set(player, PlayerDamageProbe.w);
          MobMoveProbe.field(sa.class, "Z").set(player, new Random(0));
          player.bE = new yw();
          MobMoveProbe.field(yz.class, "i").set(player, new com.mojang.authlib.GameProfile(java.util.UUID.nameUUIDFromBytes("p".getBytes()), "Player"));
          inv = new yx(player);
          player.bm = inv;
          container = new aap(inv, true, player);
          player.bn = container; player.bo = container;
          results.clear(); ZeroStacksProbe.drops.clear(); ZeroStacksProbe.broken.clear();
        }
        case "furnace" -> { container = new aaj(inv, new apg()); player.bo = container; }
        case "chest" -> { container = new aad(inv, new NegStacks3Probe.Chest()); player.bo = container; }
        case "dispenser" -> { container = new aaz(inv, new apb()); player.bo = container; }
        case "bench" -> { container = new aaf(inv, PlayerDamageProbe.w, 0, 0, 0); player.bo = container; }
        case "hopper" -> { container = new aal(inv, new api()); player.bo = container; }
        case "brewing" -> { container = new zz(inv, new aov()); player.bo = container; }
        case "creative" -> player.bE.d = true;
        case "inv" -> inv.a[Integer.parseInt(p[1])] = NegStacks3Probe.stack(p, 2);
        case "wear" -> inv.b[Integer.parseInt(p[1])] = NegStacks3Probe.stack(p, 2);
        case "put" -> { aay sl = container.a(Integer.parseInt(p[1])); add st = NegStacks3Probe.stack(p, 2); if (sl.f instanceof yx || st == null || st.b <= 64) sl.c(st); else { java.lang.reflect.Field fi = aay.class.getDeclaredField("a"); fi.setAccessible(true); Tiles104Probe.raw((rb) sl.f, fi.getInt(sl), st); } }
        case "cursor" -> inv.b(NegStacks3Probe.stack(p, 1));
        case "select" -> inv.c = Integer.parseInt(p[1]);
        case "click" -> {
          String r; try { r = NegStacks3Probe.json(container.a(Integer.parseInt(p[1]), Integer.parseInt(p[2]), Integer.parseInt(p[3]), player)); } catch (Throwable t) { r = "\"error " + t.getClass().getSimpleName() + "\""; }
          results.add(r);
        }
        case "close" -> container.b(player);
        case "add" -> { add st = NegStacks3Probe.stack(p, 1); boolean ok = inv.a(st); results.add("[" + ok + "," + st.b + "]"); }
        case "dropone" -> { player.a(false); }
        case "dropall" -> { player.a(true); }
        case "end" -> {
          List<String> main = new ArrayList<>(), armor = new ArrayList<>(), sl = new ArrayList<>();
          for (add s : inv.a) main.add(NegStacks3Probe.json(s));
          for (add s : inv.b) armor.add(NegStacks3Probe.json(s));
          for (Object slot : container.c) sl.add(NegStacks3Probe.json(((aay) slot).d()));
          System.out.println("{\"case\":\"" + name + "\",\"inventory\":" + NegStacks3Probe.list(main) + ",\"cursor\":" + NegStacks3Probe.json(inv.o()) + ",\"armor\":" + NegStacks3Probe.list(armor)
            + ",\"current\":" + inv.c + ",\"slots\":" + NegStacks3Probe.list(sl) + ",\"results\":" + NegStacks3Probe.list(results) + ",\"drops\":" + NegStacks3Probe.list(ZeroStacksProbe.drops) + ",\"broken\":" + NegStacks3Probe.list(ZeroStacksProbe.broken) + "}");
        }
        default -> throw new IllegalArgumentException(line);
      }
    }
  }



  public static void main(String[] args) throws Exception {
    if (args[0].equals("mob")) { setup(); mob(); }
    else if (args[0].equals("bench")) { PlayerDamageProbe.init(); ArmorEnchantmentProbe.U = PlayerDamageProbe.u; inventory(PlayerDamageProbe.u); }
    else if (args[0].equals("cart")) { aji.p(); adb.l(); PlantProbe.unsafe = MobMoveProbe.unsafe(); cart(); }
  }

  // ---- cart: EntityMinecartChest (xm) / EntityMinecartHopper (xr) on the CartsProbe world double, with the entity-inventory query (ahb.a(sa, azt, sj)) answered from the entity list.
  public static class TW extends CartsProbe.CW {
    public List a(sa except, azt box, sj selector) {
      List<sa> out = new ArrayList<>();
      for (sa e : entities) if (e != except && !e.K && e.C.b(box) && (selector == null || selector.a(e))) out.add(e);
      return out;
    }
    public boolean d(sa e) { spawned.add(e); if (e instanceof xk) entities.add(e); return true; }
  }
  static TW cartWorld() throws Exception {
    TW w = (TW) PlantProbe.unsafe.allocateInstance(TW.class);
    MobMoveProbe.set(w, "t", PlantProbe.unsafe.allocateInstance(aqq.class));
    MobMoveProbe.set(w, "s", new Random(2));
    MobMoveProbe.set(w, "C", new qi());
    MobMoveProbe.field(ahb.class, "E").setBoolean(w, false);
    MobMoveProbe.field(ahb.class, "h").set(w, new ArrayList());
    MobMoveProbe.field(ahb.class, "L").set(w, new ArrayList());
    w.cells = new HashMap<>(); w.entities = new ArrayList<>(); w.spawned = new ArrayList<>(); w.explosions = new ArrayList<>(); w.particles = new ArrayList<>();
    return w;
  }
  static String cartState(xl c) throws Exception {
    StringBuilder b = new StringBuilder();
    b.append(c.K ? 1 : 0).append(',').append(MinecartProbe.num(c.s)).append(',').append(MinecartProbe.num(c.t)).append(',').append(MinecartProbe.num(c.u));
    if (c instanceof xr) b.append(",cd").append(MobMoveProbe.field(xr.class, "b").getInt(c));
    rb inv = (rb) c;
    for (int i = 0; i < inv.a(); i++) { add a = inv.a(i); b.append(',').append(a == null ? "0" : adb.b(a.b()) + ":" + a.b + ":" + a.k()); }
    return b.toString();
  }
  static String itemState(xk i) { add a = i.f(); return (i.K ? 0 : 1) + ":" + adb.b(a.b()) + ":" + a.b + ":" + a.k() + ":" + MinecartProbe.num(i.s) + ":" + MinecartProbe.num(i.t) + ":" + MinecartProbe.num(i.u); }
  // Script: scenario NAME TICKS | rail X Y Z | cart ID chest|hopper X Y Z | cslot ID SLOT ITEM COUNT DMG | entity X Y Z ITEM COUNT DMG | event TICK kill ID
  static void cart() throws Exception {
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
    String line = in.readLine();
    while (line != null) {
      String[] h = line.trim().split("\\s+");
      if (!h[0].equals("scenario")) { line = in.readLine(); continue; }
      String name = h[1]; int ticks = Integer.parseInt(h[2]);
      TW w = cartWorld();
      List<int[]> rails = new ArrayList<>(); List<xl> carts = new ArrayList<>(); Map<String, xl> byId = new HashMap<>(); List<String[]> events = new ArrayList<>(), slotLines = new ArrayList<>();
      for (line = in.readLine(); line != null && !line.startsWith("scenario "); line = in.readLine()) {
        String[] c = line.trim().split("\\s+");
        if (c[0].isEmpty()) continue;
        switch (c[0]) {
          case "rail" -> w.put(Integer.parseInt(c[1]), Integer.parseInt(c[2]), Integer.parseInt(c[3]), 66, Integer.parseInt(c[4]));
          case "cart" -> {
            double x = Integer.parseInt(c[3]) + 0.5, y = Integer.parseInt(c[4]) + 0.5, z = Integer.parseInt(c[5]) + 0.5;
            xl cart = c[2].equals("chest") ? new xm(w, x, y, z) : new xr(w, x, y, z);
            MobMoveProbe.field(sa.class, "Z").set(cart, new Random(1000 + carts.size()));
            MobMoveProbe.field(sa.class, "c").setInt(cart, carts.size() + 1);
            carts.add(cart); byId.put(c[1], cart); w.entities.add(cart);
          }
          case "cslot" -> Tiles104Probe.raw((rb) byId.get(c[1]), Integer.parseInt(c[2]), new add(adb.d(Integer.parseInt(c[3])), Integer.parseInt(c[4]), Integer.parseInt(c[5])));
          case "entity" -> { xk e = new xk(w, Double.parseDouble(c[1]), Double.parseDouble(c[2]), Double.parseDouble(c[3]), new add(adb.d(Integer.parseInt(c[4])), Integer.parseInt(c[5]), Integer.parseInt(c[6]))); e.v = 0; e.w = 0; e.x = 0; w.entities.add(e); }
          case "event" -> events.add(c);
          default -> throw new IllegalArgumentException(line);
        }
      }
      List<String> frames = new ArrayList<>(); String prev = "";
      ro generic = MinecartProbe.source("generic");
      for (int t = 1; t <= ticks; t++) {
        w.spawned.clear();
        for (String[] e : events) if (Integer.parseInt(e[1]) == t) byId.get(e[3]).a(generic, 5f);
        for (xl c : carts) if (!c.K) { c.S = c.s; c.T = c.t; c.U = c.u; c.A = c.y; c.B = c.z; c.h(); }
        List<String> cs = new ArrayList<>(), is = new ArrayList<>(), sp = new ArrayList<>();
        for (xl c : carts) cs.add(q(cartState(c)));
        for (sa e : w.entities) if (e instanceof xk) is.add(q(itemState((xk) e)));
        for (sa e : w.spawned) if (e instanceof xk) sp.add(q(itemState((xk) e)));
        String now = "[" + t + "," + list(cs) + "," + list(is) + "," + list(sp) + "]";
        String key = list(cs) + list(is) + list(sp);
        if (!key.equals(prev)) frames.add(now);
        prev = key;
      }
      System.out.println("{\"case\":\"" + name + "\",\"frames\":" + list(frames) + ",\"rng\":" + w.s.nextInt() + "}");
    }
  }

  static void mob() throws Exception {
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
    String name = null, kind = null, line;
    dh tag = null; dq eq = null; float[] ch = null; boolean pickup = false; long seed = 1;
    sw m = null; List<String> log = new ArrayList<>(); String afterLoad = null, savedEq = null;
    Method drop = MobMoveProbe.method(sw.class, "a", boolean.class, int.class);
    while ((line = in.readLine()) != null) {
      line = line.trim();
      if (line.isEmpty() || line.startsWith("#")) continue;
      String[] p = line.split("\\s+");
      switch (p[0]) {
        case "case" -> { name = p[1]; kind = null; eq = new dq(); for (int i = 0; i < 5; i++) eq.a(new dh()); ch = null; pickup = false; seed = 1; m = null; SW.loot.clear(); SW.spawned.clear(); log.clear(); }
        case "mob" -> kind = p[1];
        case "eq" -> { dh e = new dh(); e.a("id", (short) Integer.parseInt(p[2])); e.a("Count", (byte) Integer.parseInt(p[3])); e.a("Damage", (short) Integer.parseInt(p[4])); setList(eq, Integer.parseInt(p[1]), e); }
        case "chance" -> { ch = new float[5]; for (int i = 0; i < 5; i++) ch[i] = Float.parseFloat(p[1 + i]); }
        case "pickup" -> pickup = p[1].equals("1");
        case "seed" -> seed = Long.parseLong(p[1]);
        case "load" -> {
          tag = new dh();
          tag.a("id", new String[] { "Zombie", "Skeleton", "PigZombie", "Creeper" }[Arrays.asList("zombie", "skeleton", "pigman", "creeper").indexOf(kind)]);
          dq pos = new dq(); pos.a(new dk(0.5)); pos.a(new dk(64.0)); pos.a(new dk(0.5)); tag.a("Pos", pos);
          tag.a("Air", (short) 300); tag.a("Equipment", eq);
          if (ch != null) { dq d = new dq(); for (float f : ch) d.a(new dm(f)); tag.a("DropChances", d); }
          tag.a("CanPickUpLoot", pickup);
          m = (sw) sg.a(tag, world);
          ChickenProbe.clearTasks(m); // the AI tasks need a pathfinder; only EntityLiving.onLivingUpdate's pickup loop is run
          MobMoveProbe.field(sa.class, "Z").set(m, new Random(seed));
          afterLoad = gear(m);
          dh t = new dh(); m.c(t); savedEq = saved(t);
        }
        case "item" -> { xk it = new xk(world, 0.5, 64.0, 0.5, new add(adb.d(Integer.parseInt(p[1])), Integer.parseInt(p[2]), Integer.parseInt(p[3]))); it.v = 0; it.w = 0; it.x = 0; SW.loot.add(it); }
        case "die" -> { SW.spawned.clear(); drop.invoke(m, p[1].equals("1"), Integer.parseInt(p[2])); log.add("[\"die\"," + spawnedItems() + "]"); SW.spawned.clear(); }
        case "tick" -> {
          SW.spawned.clear(); String r;
          try { m.e(); r = "ok"; } catch (Throwable t) { r = "error " + t.getClass().getSimpleName(); if (System.getenv("TRACE") != null) t.printStackTrace(); }
          int dead = 0; for (xk i : SW.loot) if (i.K) dead++;
          dh t = new dh(); m.c(t);
          log.add("[\"tick\"," + q(r) + "," + gear(m) + "," + chances(m) + "," + dead + "," + spawnedItems() + "," + saved(t) + "]"); SW.spawned.clear();
        }
        case "end" -> System.out.println("{\"case\":\"" + name + "\",\"loaded\":" + afterLoad + ",\"saved\":" + savedEq + ",\"chances\":" + chances(m) + ",\"log\":" + list(log) + "}");
        default -> throw new IllegalArgumentException(line);
      }
    }
  }
  static void setList(dq l, int i, dh e) throws Exception {
    for (Field f : dq.class.getDeclaredFields()) if (f.getType() == List.class) { f.setAccessible(true); ((List) f.get(l)).set(i, e); return; }
  }
}
