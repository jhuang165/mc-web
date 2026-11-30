import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.*;

// b104 tiles104: stack counts above the item's maximum (65, 127) in container tiles, on the unchanged 1.7.10 classes. Modes (all reuse the batch 28 fixtures):
//   furnace / brewing   TileEntityFurnace.updateEntity (apg.h) and TileEntityBrewingStand.updateEntity (aov.h), snapshots as NegStacks3Probe
//   dispense            BlockDispenser / BlockDropper rows (Dispense104Probe format) with 65 and 127 stacks in the slots and in a container ahead
//   comparator          Container.calcRedstoneFromInventory (zs.b) over each container tile with 65, 127, -3 and 0 stacks
//   inventory           NegStacks3Probe.inventory (Container.slotClick over the real container classes) whose `put` stores a stack above 64 raw, as readFromNBT does
// Hopper transfers run through Hopper104Probe (HopperProbe with raw slot fills). setInventorySlotContents of every container tile cuts a stack above getInventoryStackLimit (executed: the
// first replay of this probe, which used it, showed 64 where the raw value was 65); only the NBT load path keeps the byte.
public class Tiles104Probe {
  // TileEntityChest/Furnace/Dispenser/Hopper/BrewingStand.readFromNBT assign the stack straight into the array; setInventorySlotContents cuts a stack above getInventoryStackLimit (64).
  static void raw(rb t, int slot, add s) throws Exception {
    for (java.lang.reflect.Field f : all(t.getClass())) if (f.getType() == add[].class) { f.setAccessible(true); ((add[]) f.get(t))[slot] = s; return; }
    throw new IllegalStateException(t.getClass().getName());
  }
  static List<java.lang.reflect.Field> all(Class<?> c) { List<java.lang.reflect.Field> r = new ArrayList<>(); for (; c != null; c = c.getSuperclass()) r.addAll(Arrays.asList(c.getDeclaredFields())); return r; }
  static add spec(String sp) { return sp.equals("x") ? null : Dispense104Probe.stack(sp); }
  static String slots(rb t, int n) { StringBuilder b = new StringBuilder(); for (int i = 0; i < n; i++) b.append(i > 0 ? "," : "").append(Dispense104Probe.enc(t.a(i))); return b.toString(); }
  static String q4(String[] a) { StringBuilder b = new StringBuilder(); for (String s : a) b.append(b.length() > 0 ? "," : "").append("\"").append(s).append("\""); return b.toString(); }

  public static void main(String[] args) throws Exception {
    String mode = args[0];
    java.lang.reflect.Field uf = sun.misc.Unsafe.class.getDeclaredField("theUnsafe"); uf.setAccessible(true);
    if (mode.equals("furnace") || mode.equals("brewing")) { RedstoneProbe.unsafe = (sun.misc.Unsafe) uf.get(null); aji.p(); adb.l(); System.out.println("--items--"); tiles(mode.equals("furnace")); }
    else if (mode.equals("dispense")) { Dispense104Probe.U = (sun.misc.Unsafe) uf.get(null); aji.p(); adb.l(); kl.a(); System.out.println("--items--"); dispense(); }
    else if (mode.equals("inventory")) { PlayerDamageProbe.init(); ArmorEnchantmentProbe.U = PlayerDamageProbe.u; inventory(PlayerDamageProbe.u); }
    else if (mode.equals("comparator")) { RedstoneProbe.unsafe = (sun.misc.Unsafe) uf.get(null); aji.p(); adb.l(); System.out.println("--items--"); comparator(); }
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


  static void tiles(boolean furnace) throws Exception {
    if (furnace) {
      String[] inputs = { "15:%d:0", "4:%d:0" }, fuels = { "263:%d:0", "327:%d:0" }, outputs = { "x", "265:64:0", "265:65:0", "265:127:0", "265:5:0" };
      int[] counts = { 1, 65, 127 };
      for (String in : inputs) for (int ci : counts) for (String fu : fuels) for (int cf : counts) for (String out : outputs) for (int hot = 0; hot < 2; hot++) {
        if (in.startsWith("4:") && !out.equals("x") && ci == 1) continue; // keep the record count and size modest
        String[] sl = { String.format(in, ci), String.format(fu, cf), out };
        HopperProbe.L w = HopperProbe.world(1);
        w.raw(0, 1, 0, aji.e(61), 2);
        apg t = (apg) w.o(0, 1, 0);
        for (int i = 0; i < 3; i++) raw(t, i, spec(sl[i]));
        if (hot == 1) { t.a = 30; t.i = 50; t.j = 5; }
        StringBuilder snaps = new StringBuilder();
        for (int tick = 1; tick <= 206; tick++) {
          w.time++; t.h(); w.tickUpdates();
          if (tick <= 2 || tick == 100 || tick >= 205) {
            if (snaps.length() > 0) snaps.append(',');
            snaps.append("[").append(tick).append(",[").append(slots(t, 3)).append("],").append(t.a).append(",").append(t.i).append(",").append(t.j).append("]");
          }
        }
        System.out.println("{\"case\":\"furnace\",\"slots\":[\"" + sl[0] + "\",\"" + sl[1] + "\",\"" + sl[2] + "\"],\"hot\":" + hot + ",\"snaps\":[" + snaps + "]}");
      }
    } else {
      String[] ingredients = { "372:%d:0", "264:%d:0" }, bottles = { "373:%d:0", "374:%d:0", "x" };
      for (String ing : ingredients) for (int ci : new int[] { 1, 65, 127 }) for (String b0 : bottles) for (int cb : new int[] { 1, 65 }) for (int start = 0; start < 2; start++) {
        String[] sl = { b0.equals("x") ? "x" : String.format(b0, cb), "373:1:0", "x", String.format(ing, ci) };
        HopperProbe.L w = HopperProbe.world(1);
        w.raw(0, 1, 0, aji.e(117), 0);
        aov t = (aov) w.o(0, 1, 0);
        for (int i = 0; i < 4; i++) raw(t, i, spec(sl[i]));
        if (start == 1) MobMoveProbe.set(t, "k", 5);
        StringBuilder snaps = new StringBuilder();
        for (int tick = 1; tick <= 403; tick++) {
          w.time++; t.h(); w.tickUpdates();
          if (tick <= 2 || tick == 6 || tick >= 402) {
            if (snaps.length() > 0) snaps.append(',');
            snaps.append("[").append(tick).append(",[").append(slots(t, 4)).append("],").append(MobMoveProbe.field(aov.class, "k").getInt(t)).append("]");
          }
        }
        System.out.println("{\"case\":\"brewing\",\"slots\":[" + q4(sl) + "],\"start\":" + start + ",\"snaps\":[" + snaps + "]}");
      }
    }
  }

  static void dispense() throws Exception {
    String[] items = { "280:%d:0", "262:%d:0", "332:%d:0", "373:%d:16396", "326:%d:0", "264:%d:0", "46:%d:0" };
    for (int n : new int[] { 65, 127 }) for (String it : items) for (int block : new int[] { 23, 158 }) {
      Dispense104Probe.dispense("over-" + it.split(":")[0], block, 2, 11, new String[] { String.format(it, n) }, "0,0,0,0,0");
    }
    for (int n : new int[] { 65, 127 }) for (int f = 2; f < 4; f++) {
      Dispense104Probe.dropperInto("overIntoDispenserSame", f, 23, new apb(), new String[] { "280:" + n + ":0" }, new String[] { "280:3:0" });
      Dispense104Probe.dropperInto("overIntoDispenserSame2", f, 23, new apb(), new String[] { "280:5:0" }, new String[] { "280:" + n + ":0" });
      Dispense104Probe.dropperInto("overIntoChest", f, 54, new aow(), new String[] { "332:15:0" }, new String[] { "332:" + n + ":0" });
      Dispense104Probe.dropperInto("overIntoChestFull", f, 54, new aow(), new String[] { "332:" + n + ":0" }, new String[] { "332:3:0" });
      Dispense104Probe.dropperInto("overIntoHopper", f, 154, new api(), new String[] { "280:" + n + ":0" }, new String[] { "280:3:0" });
      Dispense104Probe.dropperInto("overIntoFurnace", f, 61, new apg(), new String[] { "4:" + n + ":0" }, new String[] { "4:3:0" });
      Dispense104Probe.dropperInto("overIntoFurnaceFuel", f, 61, new apg(), new String[] { null, "263:" + n + ":0" }, new String[] { "263:3:0" });
    }
  }

  // Container.calcRedstoneFromInventory over each tile: one slot per row (stack of `spec`), and a mix of several stacks.
  static void comparator() throws Exception {
    String[][] kinds = {{"chest", "27"}, {"dispenser", "9"}, {"hopper", "5"}, {"furnace", "3"}, {"brewing", "4"}};
    String[] specs = { "4:65:0", "4:127:0", "4:-3:0", "4:0:0", "280:3:0", "280:127:0", "332:17:0", "332:127:0", "332:-5:0", "4:64:0", "4:63:0" };
    for (String[] k : kinds) {
      for (String sp : specs) for (int reps : new int[] { 1, 3 }) row(k[0], sp.equals("x") ? new String[0] : repeat(sp, reps));
      row(k[0], new String[] { "4:65:0", "4:-3:0", "280:1:0" });
      row(k[0], new String[] { "4:127:0", "332:-16:0", "4:1:0" });
    }
  }
  static String[] repeat(String s, int n) { String[] r = new String[n]; Arrays.fill(r, s); return r; }
  static void row(String kind, String[] sp) throws Exception {
    rb t = kind.equals("chest") ? new NegStacks3Probe.Chest() : kind.equals("dispenser") ? new apb() : kind.equals("hopper") ? new api() : kind.equals("furnace") ? new apg() : new aov();
    for (int i = 0; i < sp.length; i++) raw(t, i, Dispense104Probe.stack(sp[i]));
    System.out.println("{\"case\":\"comparator\",\"kind\":\"" + kind + "\",\"slots\":[" + q4(sp) + "],\"signal\":" + zs.b(t) + "}");
  }
}
