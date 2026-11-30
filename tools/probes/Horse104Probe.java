import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;

// Batch 104 (horse104): executed records of the mount handshake from the unchanged 1.7.10 classes.
//   Part A "handshake": a real EntityPlayerMP (ServerPlayerProbe, Net recording packets) mounts through the mount's own interact method (horse wi.a(yz), pig wo.a(yz), boat xi.c(yz), cart xs.c(yz);
//     the horse falls back to the private mountTo wi.i(yz)). Per kind: the player's position and look before, right after the interact, the packet order (S1B hx, then S08 setPlayerLocation
//     with its x, y, z, yaw, pitch) and the player's look afterwards.
//   Part B "order": the unchanged World.updateEntities (ahb.h) over a loaded list [rider, mount] (the rider first, as a player joined earlier would be) with a ZR rider (EntityZombie whose own
//     update is stubbed to a recorder) on a falling horse / pig / boat / cart. Records: the rider's position when its own update runs (the stub), the mount's position at that moment, and both
//     after the world's pass, tick by tick from the mountEntity call. Shows whether the rider is seated before its first update (mountEntity), and in which tick the seat follows.
public class Horse104Probe {
  static String num(double v) { return Double.toString(v); }
  static String num(float v) { return Float.toString(v); }
  static String t3(sa e) { return "[" + num(e.s) + "," + num(e.t) + "," + num(e.u) + "]"; }

  public static class RecNet extends ServerPlayerProbe.Net {
    static List<String> log = new ArrayList<>();
    public void a(ft p) { log.add("\"" + p.getClass().getSimpleName() + "\""); }
    public void a(double x, double y, double z, float yaw, float pitch) { log.add("{\"S08\":[" + num(x) + "," + num(y) + "," + num(z) + "," + num(yaw) + "," + num(pitch) + "]}"); super.a(x, y, z, yaw, pitch); }
  }
  public static class ZR extends yq { static List<String> log = new ArrayList<>(); static sa mount; ZR(ahb w) { super(w); } public void h() { log.add("{\"riderUpdate\":{\"rider\":" + t3(this) + ",\"mount\":" + t3(mount) + "}}"); } }
  public static class W104 extends Horse88Probe.W88 { public boolean b(int a, int b, int c, int d, int e, int f) { return true; } public boolean c(int x, int z) { return false; } }

  static W104 world() throws Exception {
    HorseRearProbe.RW.cells.clear();
    for (int x = 56; x < 74; x++) for (int z = 56; z < 74; z++) HorseRearProbe.RW.cells.add(x + ",-1," + z);
    W104 w = (W104) HorseProbe.u.allocateInstance(W104.class);
    MobMoveProbe.set(w, "s", new java.util.Random(2));
    MobMoveProbe.set(w, "C", new qi());
    for (Field f : ahb.class.getDeclaredFields()) if (f.getType() == java.util.List.class && !java.lang.reflect.Modifier.isStatic(f.getModifiers())) { f.setAccessible(true); f.set(w, new ArrayList()); }
    MobMoveProbe.set(w, "t", HorseProbe.u.allocateInstance(aqq.class));
    MobMoveProbe.field(ahb.class, "E").setBoolean(w, false);
    for (Field f : ahb.class.getDeclaredFields()) if (f.getType() == ays.class) { f.setAccessible(true); { Object info = HorseProbe.u.allocateInstance(ays.class); for (Field g : ays.class.getDeclaredFields()) if (g.getType() == agy.class) { g.setAccessible(true); g.set(info, new agy()); } f.set(w, info); } }
    for (Field f : ahb.class.getDeclaredFields()) if (f.getType() == agy.class) { f.setAccessible(true); f.set(w, new agy()); }
    HorseProbe.W = w;
    return w;
  }
  static sa mountOf(String kind, W104 w, double x, double y, double z) throws Exception {
    Method pos = MobMoveProbe.method(sa.class, "b", double.class, double.class, double.class);
    sa m;
    if (kind.equals("horse")) { wi e = HorseProbe.horse(1); e.a((sy) null); e.i(true); e.n(true); for (Field f : sw.class.getDeclaredFields()) if (f.getType() == uj.class) { f.setAccessible(true); f.set(e, new uj(new qi())); } m = e; }
    else if (kind.equals("pig")) { wo e = new wo(w); MobMoveProbe.set(e, "Z", new java.util.Random(1)); e.i(true); for (Field f : sw.class.getDeclaredFields()) if (f.getType() == uj.class) { f.setAccessible(true); f.set(e, new uj(new qi())); } m = e; }
    else if (kind.equals("boat")) { m = new xi(w, x, y, z); MobMoveProbe.set(m, "Z", new java.util.Random(7)); }
    else { m = new xs(w, x, y, z); }
    MobMoveProbe.field(sa.class, "c").setInt(m, 1);
    pos.invoke(m, x, y, z);
    MobMoveProbe.set(m, "D", true);
    return m;
  }

  static void handshake(String kind) throws Exception {
    W104 w = world();
    Method pos = MobMoveProbe.method(sa.class, "b", double.class, double.class, double.class);
    sa m = mountOf(kind, w, 64.0, 0.0, 64.0);
    mw pl = ServerPlayerProbe.make(w, "probe");
    pl.a = (nh) HorseProbe.u.allocateInstance(RecNet.class);
    ((ServerPlayerProbe.Net) pl.a).player = pl;
    RecNet.log.clear();
    pos.invoke(pl, 61.0, 0.0, 63.0);
    pl.y = 10f; pl.z = -30f;
    if (m instanceof sa && kind.equals("horse")) { m.y = 123f; m.z = 17f; } else { m.y = 123f; m.z = 17f; }
    String before = "{\"pos\":" + t3(pl) + ",\"yaw\":" + num(pl.y) + ",\"pitch\":" + num(pl.z) + ",\"mountYaw\":" + num(m.y) + ",\"mountPitch\":" + num(m.z) + "}";
    String how, err = "";
    boolean result = false;
    try {
      if (kind.equals("horse")) { result = (Boolean) MobMoveProbe.method(wi.class, "a", yz.class).invoke(m, pl); how = "wi.a(yz)"; }
      else if (kind.equals("pig")) { result = (Boolean) MobMoveProbe.method(wo.class, "a", yz.class).invoke(m, pl); how = "wo.a(yz)"; }
      else if (kind.equals("boat")) { result = (Boolean) MobMoveProbe.method(xi.class, "c", yz.class).invoke(m, pl); how = "xi.c(yz)"; }
      else { result = (Boolean) MobMoveProbe.method(xs.class, "c", yz.class).invoke(m, pl); how = "xs.c(yz)"; }
    } catch (java.lang.reflect.InvocationTargetException x) { Throwable c = x.getCause(); how = "threw"; err = c + " @" + c.getStackTrace()[0]; }
    boolean linked = MobMoveProbe.field(sa.class, "m").get(pl) == m;
    if (!linked && kind.equals("horse")) { RecNet.log.clear(); MobMoveProbe.method(wi.class, "i", yz.class).invoke(m, pl); how += " then private mountTo wi.i(yz)"; linked = MobMoveProbe.field(sa.class, "m").get(pl) == m; }
    System.out.println("{\"case\":\"handshake\",\"kind\":\"" + kind + "\",\"via\":\"" + how + "\",\"returned\":" + result + ",\"err\":\"" + err.replace("\"", "'") + "\",\"before\":" + before + ",\"linked\":" + linked
      + ",\"packets\":" + RecNet.log + ",\"after\":{\"pos\":" + t3(pl) + ",\"yaw\":" + num(pl.y) + ",\"pitch\":" + num(pl.z) + "},\"mountAt\":" + t3(m) + "}");
  }

  static void order(String kind) throws Exception {
    W104 w = world();
    Method pos = MobMoveProbe.method(sa.class, "b", double.class, double.class, double.class);
    Method mount = MobMoveProbe.method(sa.class, "a", sa.class);
    Method upd = MobMoveProbe.method(ahb.class, "h");
    sa m = mountOf(kind, w, 64.0, 3.0, 64.0);
    ZR r = new ZR(w);
    ZR.mount = m;
    pos.invoke(r, 61.0, 3.0, 63.0);
    ZR.log.clear();
    mount.invoke(r, m); // Entity.mountEntity: links only
    java.util.List list = (java.util.List) MobMoveProbe.field(ahb.class, "e").get(w);
    list.add(r); list.add(m);
    String atMount = "{\"rider\":" + t3(r) + ",\"mount\":" + t3(m) + "}";
    StringBuilder rows = new StringBuilder();
    for (int i = 0; i < 4; i++) {
      for (sa x : new sa[] { m, r }) {
        MobMoveProbe.field(sa.class, "ag").setBoolean(x, true);
        MobMoveProbe.field(sa.class, "ah").setInt(x, (int) Math.floor(MobMoveProbe.d(x, "s") / 16));
        MobMoveProbe.field(sa.class, "ai").setInt(x, (int) Math.floor(MobMoveProbe.d(x, "t") / 16));
        MobMoveProbe.field(sa.class, "aj").setInt(x, (int) Math.floor(MobMoveProbe.d(x, "u") / 16));
      }
      ZR.log.clear();
      String err = "";
      try { upd.invoke(w); } catch (java.lang.reflect.InvocationTargetException x) { Throwable t = x.getCause(); err = t + " @" + t.getStackTrace()[0] + " " + t.getStackTrace()[1]; }
      rows.append(i > 0 ? "," : "").append("{\"riderUpdates\":" + ZR.log + ",\"after\":{\"rider\":" + t3(r) + ",\"mount\":" + t3(m) + "},\"err\":\"" + err.replace("\"", "'") + "\"}");
    }
    System.out.println("{\"case\":\"order\",\"kind\":\"" + kind + "\",\"afterMountEntity\":" + atMount + ",\"ticks\":[" + rows + "]}");
  }

  public static void main(String[] args) throws Exception {
    aji.p();
    adb.l();
    PlantProbe.unsafe = MobMoveProbe.unsafe();
    for (String k : new String[] { "horse", "pig", "boat", "cart" }) {
      try { handshake(k); } catch (Throwable t) { System.out.println("{\"case\":\"handshake\",\"kind\":\"" + k + "\",\"fatal\":\"" + String.valueOf(t).replace("\"", "'") + "\"}"); t.printStackTrace(System.err); }
      try { order(k); } catch (Throwable t) { System.out.println("{\"case\":\"order\",\"kind\":\"" + k + "\",\"fatal\":\"" + String.valueOf(t).replace("\"", "'") + "\"}"); t.printStackTrace(System.err); }
    }
  }
}
