import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.*;

// b105 tiles105: the player's own inventory (InventoryPlayer yx) and the ender chest (InventoryEnderChest aav) with stack counts above the item maximum, zero and negative, on the unchanged 1.7.10 classes.
//   load        yx.b(dq) (readFromNBT) and aav.a(dq) (loadInventoryFromNBT) over entries `inv|wear|ender <slot> <id> <count> <dmg>`; prints main, armour, ender, and what yx.a(dq) writes back
//   inventory   the Tiles104Probe click script runner plus `add id count dmg` (InventoryPlayer.addItemStackToInventory, the pickup merge path), `dropone` and `dropall` (EntityPlayer.dropOneItem false / true)
public class Tiles105Probe {
  public static void main(String[] args) throws Exception {
    PlayerDamageProbe.init();
    ArmorEnchantmentProbe.U = PlayerDamageProbe.u;
    if (args[0].equals("load")) load(PlayerDamageProbe.u); else inventory(PlayerDamageProbe.u);
  }

  static dh entry(String[] p) { dh s = new dh(); s.a("id", (short) Integer.parseInt(p[2])); s.a("Count", (byte) Integer.parseInt(p[3])); s.a("Damage", (short) Integer.parseInt(p[4])); s.a("Slot", (byte) Integer.parseInt(p[1])); return s; }
  static String slotsJson(add[] a) { List<String> l = new ArrayList<>(); for (add s : a) l.add(NegStacks3Probe.json(s)); return NegStacks3Probe.list(l); }

  static void load(sun.misc.Unsafe u) throws Exception {
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
    String name = null, line;
    dq invTag = null, enderTag = null;
    while ((line = in.readLine()) != null) {
      line = line.trim();
      if (line.isEmpty() || line.startsWith("#")) continue;
      String[] p = line.split("\\s+");
      switch (p[0]) {
        case "case" -> { name = p[1]; invTag = new dq(); enderTag = new dq(); }
        case "inv" -> invTag.a(entry(p));
        case "wear" -> { dh e = entry(p); e.a("Slot", (byte) (100 + Integer.parseInt(p[1]))); invTag.a(e); }
        case "ender" -> enderTag.a(entry(p));
        case "end" -> {
          ZeroStacksProbe.P player = (ZeroStacksProbe.P) u.allocateInstance(ZeroStacksProbe.P.class);
          yx inv = new yx(player);
          inv.b(invTag);
          aav ender = new aav();
          ender.a(enderTag);
          List<String> eslots = new ArrayList<>();
          for (int i = 0; i < ender.a(); i++) eslots.add(NegStacks3Probe.json(ender.a(i)));
          dq saved = inv.a(new dq());
          List<String> out = new ArrayList<>();
          for (int i = 0; i < saved.c(); i++) { dh t = saved.b(i); out.add("[" + t.d("Slot") + "," + t.e("id") + "," + t.d("Count") + "]"); }
          System.out.println("{\"case\":\"" + name + "\",\"main\":" + slotsJson(inv.a) + ",\"armor\":" + slotsJson(inv.b) + ",\"ender\":" + NegStacks3Probe.list(eslots) + ",\"saved\":" + NegStacks3Probe.list(out) + "}");
        }
        default -> throw new IllegalArgumentException(line);
      }
    }
  }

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
        case "hopper" -> { container = new aal(inv, new api()); player.bo = container; }
        case "brewing" -> { container = new zz(inv, new aov()); player.bo = container; }
        case "creative" -> player.bE.d = true;
        case "inv" -> inv.a[Integer.parseInt(p[1])] = NegStacks3Probe.stack(p, 2);
        case "wear" -> inv.b[Integer.parseInt(p[1])] = NegStacks3Probe.stack(p, 2);
        case "put" -> { aay sl = container.a(Integer.parseInt(p[1])); add st = NegStacks3Probe.stack(p, 2); if (sl.f instanceof yx || st == null || st.b <= 64) sl.c(st); else { java.lang.reflect.Field fi = aay.class.getDeclaredField("a"); fi.setAccessible(true); raw(sl.f, fi.getInt(sl), st); } }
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



  static java.util.List<java.lang.reflect.Field> all(Class<?> c) { return Tiles104Probe.all(c); }
  static void raw(Object t, int slot, add s) throws Exception { Tiles104Probe.raw((rb) t, slot, s); }
}
