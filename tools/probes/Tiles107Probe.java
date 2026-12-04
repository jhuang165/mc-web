// b107 tiles107: Tiles107Probe's tile world (RedstoneProbe.W with real chests, furnaces, hoppers, dispensers, brewing stands) joined with minecarts: EntityMinecartHopper (xr) /
// EntityMinecartChest (xm) on rails in the same world, ticked BEFORE the tile entities like World.updateEntities. Records per tick every container slot, hopper cooldown, the cart's
// transfer cooldown (xr.b), enabled flag (xr.a, set by the activator rail), slots, position, and item entities.
// Script per scenario (stdin): scenario NAME TICKS | set X Y Z ID META | slot X Y Z SLOT ITEM COUNT DAMAGE | cart ID chest|hopper X Y Z | cslot ID SLOT ITEM COUNT DMG | entity X Y Z ITEM COUNT DMG
//   | event TICK place|air|slot|entity|notify|cslot ...   (cslot: event T cslot ID SLOT ITEM COUNT DMG). Raw counts are stored the NBT way (Tiles104Probe.raw).
import java.io.*;
import java.lang.reflect.*;
import java.util.*;

public class Tiles107Probe {
  public static void main(String[] args) throws Exception { if (args[0].equals("hcart")) hcart(); else if (args[0].equals("cartwin")) { aji.p(); adb.l(); PlantProbe.unsafe = MobMoveProbe.unsafe(); PlayerDamageProbe.init(); ArmorEnchantmentProbe.U = PlayerDamageProbe.u; cartwin(PlayerDamageProbe.u); } else throw new IllegalArgumentException(args[0]); }
  static class L extends RedstoneProbe.W {
    public void a(sa e, String name, float volume, float pitch) {}
    public boolean d(sa e) { return true; }
    // World.getEntitiesWithinAABB(Class, AABB, selector) / getEntitiesWithinAABBExcludingEntity(e, AABB, selector) over the scripted entities (items and carts) and the carts.
    public List a(Class c, azt box, sj sel) { List r = new ArrayList(); for (Object o : ents()) { sa e = (sa) o; if (c.isInstance(e) && !e.K && e.C.b(box) && (sel == null || sel.a(e))) r.add(e); } return r; }
    public List a(sa ex, azt box, sj sel) { List r = new ArrayList(); for (Object o : ents()) { sa e = (sa) o; if (e != ex && !e.K && e.C.b(box) && (sel == null || sel.a(e))) r.add(e); } return r; }
    public List b(sa ex, azt box) { List r = new ArrayList(); for (Object o : ents()) { sa e = (sa) o; if (e != ex && !e.K && e.C.b(box)) r.add(e); } return r; }
    List<xl> carts = new ArrayList<>();
    List ents() { List r = new ArrayList(); for (Object[] o : ents) r.add(o[0]); r.addAll(carts); return r; }
  }
  static L world(long seed) throws Exception {
    L w = (L) RedstoneProbe.unsafe.allocateInstance(L.class);
    RedstoneProbe.Provider provider = new RedstoneProbe.Provider(); provider.g = false;
    RedstoneProbe.field(ahb.class, "t").set(w, provider);
    RedstoneProbe.field(ahb.class, "j").setInt(w, 0);
    RedstoneProbe.field(ahb.class, "s").set(w, new Random(seed));
    RedstoneProbe.field(ahb.class, "u").set(w, new ArrayList());
    RedstoneProbe.field(ahb.class, "C").set(w, new qi());
    RedstoneProbe.field(ahb.class, "v").set(w, new RedstoneProbe.Chunks(w));
    RedstoneProbe.field(ahb.class, "a").set(w, new ArrayList());
    RedstoneProbe.field(ahb.class, "g").set(w, new ArrayList());
    RedstoneProbe.field(ahb.class, "h").set(w, new ArrayList()); RedstoneProbe.field(ahb.class, "L").set(w, new ArrayList());
    w.sky = 15; w.angle = 0f;
    w.rules = new agy(); w.log = new StringBuilder(); w.sounds = new ArrayList<>(); w.drops = new ArrayList<>(); w.ents = new ArrayList<>();
    w.carts = new ArrayList<>(); w.M = new HashSet<>(); w.N = new TreeSet<>(); w.V = new ArrayList<>();
    return w;
  }
  static String q(String s) { return "\"" + s + "\""; }
  static String stack(add s) { return s == null ? "0" : adb.b(s.b()) + ":" + s.b + ":" + s.k(); }
  static String inv(rb i) {
    StringBuilder sb = new StringBuilder();
    for (int k = 0; k < i.a(); k++) sb.append(k > 0 ? "," : "").append(stack(i.a(k)));
    return sb.toString();
  }
  static final int[] TILES = {23, 54, 61, 62, 117, 154, 158};
  static boolean tracked(int id) { for (int t : TILES) if (t == id) return true; return id == 149 || id == 150; }
  static String boxes(List l) {
    StringBuilder sb = new StringBuilder();
    for (Object o : l) { azt b = (azt) o; sb.append(sb.length() > 0 ? "," : "").append("[").append(b.a).append(",").append(b.b).append(",").append(b.c).append(",").append(b.d).append(",").append(b.e).append(",").append(b.f).append("]"); }
    return sb.toString();
  }
  static void spawn(L w, double x, double y, double z, int item, int count, int damage) {
    xk e = new xk(w, x, y, z, new add(adb.d(item), count, damage));
    azt b = e.C;
    w.ents.add(new Object[] {e, new double[] {b.a, b.b, b.c, b.d, b.e, b.f}, new int[] {0, 0, 0}});
  }
  static add stk(String item, String count, String dmg) { int n = Integer.parseInt(count); return n == 0 ? null : new add(adb.d(Integer.parseInt(item)), n == -999 ? 0 : n, Integer.parseInt(dmg)); }
  static void slot(L w, int x, int y, int z, int slot, int item, int count, int damage) throws Exception {
    Object i = w.o(x, y, z);
    Tiles104Probe.raw((rb) i, slot, count == 0 ? null : new add(adb.d(item), count == -999 ? 0 : count, damage)); // b104: the NBT load path keeps a count above the limit, setInventorySlotContents would cut it
  }
  static void cartwin(sun.misc.Unsafe u) throws Exception {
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
        case "cartchest" -> { xl cart = new xm(Tiles106Probe.cartWorld(), 0.5, 0.5, 0.5); container = new aad(inv, (rb) cart); player.bo = container; }
        case "carthopper" -> { xl cart = new xr(Tiles106Probe.cartWorld(), 0.5, 0.5, 0.5); container = new aal(inv, (rb) cart); player.bo = container; }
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

  static void hcart() throws Exception {
    Field uf = sun.misc.Unsafe.class.getDeclaredField("theUnsafe"); uf.setAccessible(true); RedstoneProbe.unsafe = (sun.misc.Unsafe) uf.get(null);
    aji.p(); adb.l();
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
    for (String line = in.readLine(); line != null; ) {
      String[] h = line.split(" ");
      if (!h[0].equals("scenario")) { line = in.readLine(); continue; }
      String name = h[1]; int ticks = Integer.parseInt(h[2]);
      L w = world(1);
      List<int[]> order = new ArrayList<>();
      List<String[]> events = new ArrayList<>();
      Map<String, xl> byId = new LinkedHashMap<>();
      for (line = in.readLine(); line != null && !line.startsWith("scenario "); line = in.readLine()) {
        String[] c = line.split(" ");
        if (c.length == 0 || c[0].isEmpty()) continue;
        switch (c[0]) {
          case "set": {
            int x = Integer.parseInt(c[1]), y = Integer.parseInt(c[2]), z = Integer.parseInt(c[3]), id = Integer.parseInt(c[4]);
            w.raw(x, y, z, aji.e(id), Integer.parseInt(c[5]));
            if (tracked(id)) order.add(new int[] {x, y, z});
            break;
          }
          case "slot": slot(w, Integer.parseInt(c[1]), Integer.parseInt(c[2]), Integer.parseInt(c[3]), Integer.parseInt(c[4]), Integer.parseInt(c[5]), Integer.parseInt(c[6]), Integer.parseInt(c[7])); break;
          case "entity": spawn(w, Double.parseDouble(c[1]), Double.parseDouble(c[2]), Double.parseDouble(c[3]), Integer.parseInt(c[4]), Integer.parseInt(c[5]), Integer.parseInt(c[6])); break;
          case "cart": {
            double cx = Integer.parseInt(c[3]) + 0.5, cy = Integer.parseInt(c[4]) + 0.5, cz = Integer.parseInt(c[5]) + 0.5;
            xl cart = c[2].equals("chest") ? new xm(w, cx, cy, cz) : new xr(w, cx, cy, cz);
            RedstoneProbe.field(sa.class, "Z").set(cart, new Random(1000 + byId.size()));
            RedstoneProbe.field(sa.class, "c").setInt(cart, byId.size() + 1);
            byId.put(c[1], cart); w.carts.add(cart);
            break;
          }
          case "cslot": Tiles104Probe.raw((rb) byId.get(c[1]), Integer.parseInt(c[2]), stk(c[3], c[4], c[5])); break;
          case "event": events.add(c); break;
          default: throw new IllegalArgumentException(line);
        }
      }
      Map<String, String> prev = new LinkedHashMap<>();
      StringBuilder frames = new StringBuilder();
      Field cd = RedstoneProbe.field(api.class, "j"), dead = RedstoneProbe.field(sa.class, "K");
      for (int t = 1; t <= ticks; t++) {
        for (String[] e : events) if (Integer.parseInt(e[1]) == t) {
          switch (e[2]) {
            case "place": { int x = Integer.parseInt(e[3]), y = Integer.parseInt(e[4]), z = Integer.parseInt(e[5]), id = Integer.parseInt(e[6]);
              w.d(x, y, z, aji.e(id), Integer.parseInt(e[7]), 3);
              boolean known = false; for (int[] o : order) if (o[0] == x && o[1] == y && o[2] == z) known = true;
              if (tracked(id) && !known) order.add(new int[] {x, y, z});
              break; }
            case "air": w.f(Integer.parseInt(e[3]), Integer.parseInt(e[4]), Integer.parseInt(e[5])); break;
            case "slot": slot(w, Integer.parseInt(e[3]), Integer.parseInt(e[4]), Integer.parseInt(e[5]), Integer.parseInt(e[6]), Integer.parseInt(e[7]), Integer.parseInt(e[8]), Integer.parseInt(e[9])); break;
            case "entity": spawn(w, Double.parseDouble(e[3]), Double.parseDouble(e[4]), Double.parseDouble(e[5]), Integer.parseInt(e[6]), Integer.parseInt(e[7]), Integer.parseInt(e[8])); break;
            case "cslot": Tiles104Probe.raw((rb) byId.get(e[3]), Integer.parseInt(e[4]), stk(e[5], e[6], e[7])); break;
            case "notify": w.e(Integer.parseInt(e[3]), Integer.parseInt(e[4]), Integer.parseInt(e[5]), aji.e(Integer.parseInt(e[6]))); break;
            default: throw new IllegalArgumentException(e[2]);
          }
        }
        w.time++;
        // World.updateEntities: the entity loop (carts) first,
        for (xl c : w.carts) if (!c.K) { c.S = c.s; c.T = c.t; c.U = c.u; c.A = c.y; c.B = c.z; c.h(); }
        // then the tile-entity loop in list order (the order the blocks were set).
        for (int[] o : order) {
          aor te = null;
          int id = aji.b(w.a(o[0], o[1], o[2]));
          for (int tt : TILES) if (tt == id) te = w.o(o[0], o[1], o[2]);
          if (te instanceof api) te.h();
        }
        w.add("T");
        w.tickUpdates();
        w.ents.removeIf(o -> { try { return dead.getBoolean(o[0]); } catch (Exception ex) { return false; } });
        StringBuilder diff = new StringBuilder();
        Map<String, String> now = new LinkedHashMap<>();
        for (int[] o : order) {
          int x = o[0], y = o[1], z = o[2], id = aji.b(w.a(x, y, z));
          String k = x + "," + y + "," + z, st = id + ":" + w.e(x, y, z);
          boolean has = false; for (int tt : TILES) if (tt == id) has = true;
          if (id == 149 || id == 150) now.put(k + "#cmp", String.valueOf(((aoz) w.o(x, y, z)).a()));
          if (has) {
            Object te = w.o(x, y, z);
            st += "|" + inv((rb) te) + (te instanceof api ? "|cd" + cd.getInt(te) : "");
            now.put(k + "#sig", String.valueOf(aji.e(id).g((ahb) w, x, y, z, 0)));
          }
          now.put(k, st);
        }
        for (Map.Entry<String, xl> en : byId.entrySet()) {
          xl c = en.getValue(); rb ci = (rb) c;
          StringBuilder cs = new StringBuilder(c.K ? "dead" : "alive");
          if (c instanceof xr) cs.append("|cd").append(RedstoneProbe.field(xr.class, "b").getInt(c)).append("|en").append(((xr) c).v() ? 1 : 0);
          cs.append("|").append(inv(ci)).append("|").append(Math.floor(c.s)).append(",").append(Math.floor(c.t)).append(",").append(Math.floor(c.u));
          now.put("cart" + en.getKey(), cs.toString());
        }
        int n = 0;
        for (Object[] o : w.ents) {
          xk e = (xk) o[0];
          now.put("e" + n++, adb.b(e.f().b()) + ":" + e.f().b + ":" + e.f().k());
        }
        for (Map.Entry<String, String> en : now.entrySet()) if (!en.getValue().equals(prev.get(en.getKey()))) diff.append(diff.length() > 0 ? "," : "").append("[").append(q(en.getKey())).append(",").append(q(en.getValue())).append("]");
        for (String k : prev.keySet()) if (!now.containsKey(k)) diff.append(diff.length() > 0 ? "," : "").append("[").append(q(k)).append(",").append(q("-")).append("]");
        prev = now;
        frames.append(t > 1 ? "," : "").append("[").append(diff).append("]");
      }
      System.out.println("{\"kind\":\"scenario\",\"name\":" + q(name) + ",\"frames\":[" + frames + "],\"rng\":" + w.s.nextInt() + "}");
    }
  }
}
