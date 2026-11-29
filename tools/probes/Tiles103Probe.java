import java.util.*;
// b103 tiles103: unchanged 1.7.10 tile entities, TileEntity.createAndLoadEntity (aor.c) then writeToNBT (aor.b), edge tags the batch 95-102 rows did not cover:
// container Items with out-of-range Slot (dispenser, dropper, chest, furnace, hopper, brewing), furnace BurnTime / CookTime in every width and at the short bounds,
// sign Text lines of odd types and length, note block widths, mob spawner Delay / Min / Max edge values, hopper TransferCooldown bounds.
public class Tiles103Probe {
  static Object tag(Object... kv) throws Exception { return Tiles95Probe.tag(kv); }
  static Object list(Object... i) throws Exception { return Tiles95Probe.list(i); }
  static Object item(int s, int id, int c, int d) throws Exception { return Tiles95Probe.item(s, id, c, d); }
  static void run(String l, String id, Object... kv) throws Exception {
    Object[] a = new Object[kv.length + 6]; a[0] = "x"; a[1] = 1; a[2] = "y"; a[3] = 2; a[4] = "z"; a[5] = 3; System.arraycopy(kv, 0, a, 6, kv.length);
    Tiles95Probe.run(l, id, tag(a));
  }
  public static void main(String[] x) throws Exception {
    Class.forName("aji").getMethod("p").invoke(null); Class.forName("adb").getMethod("l").invoke(null);
    Tiles95Probe.DH = Class.forName("dh"); Tiles95Probe.DQ = Class.forName("dq"); Tiles95Probe.DY = Class.forName("dy"); Tiles95Probe.TE = Class.forName("aor");
    String[][] kinds = {{"Trap", "dispenser", "9"}, {"Dropper", "dropper", "9"}, {"Chest", "chest", "27"}, {"Furnace", "furnace", "3"}, {"Hopper", "hopper", "5"}, {"Cauldron", "brewing", "4"}};
    for (String[] k : kinds) {
      int n = Integer.parseInt(k[2]);
      for (int s : new int[]{n - 1, n, n + 1, 127, -1, -128, 255})
        run(k[1] + " slot " + s, k[0], "Items", list(item(s, 4, 3, 0)));
      run(k[1] + " slot out then in", k[0], "Items", list(item(n, 4, 3, 0), item(0, 5, 2, 0)));
      run(k[1] + " slot short type", k[0], "Items", list(tag("Slot", (short) 1, "id", (short) 4, "Count", (byte) 2, "Damage", (short) 0)));
      run(k[1] + " Count 65 and 127", k[0], "Items", list(item(0, 4, 65, 0), item(1, 5, 127, 0)));
      run(k[1] + " Count negative", k[0], "Items", list(item(0, 4, -3, 0)));
    }
    Object[] w = {(byte) 7, (short) 7, 7, 7L, 7.5f, 7.5d, "7"};
    for (Object v : w) run("furnace times " + v.getClass().getSimpleName(), "Furnace", "BurnTime", v, "CookTime", v);
    for (int v : new int[]{32767, 32768, 65535, 65536, -32768, -32769, 200, 201, 400}) run("furnace times int " + v, "Furnace", "BurnTime", v, "CookTime", v);
    run("furnace cook 150 no items", "Furnace", "CookTime", (short) 150);
    run("furnace burn zero cook 150", "Furnace", "BurnTime", (short) 0, "CookTime", (short) 150, "Items", list(item(0, 4, 1, 0)));
    // sign
    run("sign Text double", "Sign", "Text1", 1.5d, "Text2", 2L, "Text3", 3.5f, "Text4", (short) 4);
    run("sign Text list", "Sign", "Text1", list(tag("a", 1)), "Text2", tag("a", "b"));
    run("sign Text5 extra", "Sign", "Text1", "a", "Text5", "e", "Text0", "z");
    run("sign 16 colour codes", "Sign", "Text1", "§a§b§c§d§e§f§1§2", "Text2", "1234567890123456", "Text3", "§§§§§§§§§§§§§§§§");
    run("sign 15 colour codes", "Sign", "Text1", "§a§b§c§d§e§f§1§", "Text2", "ab\ncd", "Text3", "tab x");
    run("sign 15 multi-byte", "Sign", "Text1", "éééééééééééééééé", "Text2", "日本語日本語日本語日本語日本語日本語");
    run("sign extra", "Sign", "Text1", "a", "Foo", 1);
    // note block
    run("note long", "Music", "note", 7L);
    run("note short 30", "Music", "note", (short) 30);
    run("note float", "Music", "note", 7.5f);
    run("note int -1", "Music", "note", -1);
    run("note int 256", "Music", "note", 256);
    // spawner edge delays
    for (int d : new int[]{-1, 0, 1, 32767, 32768, -32768, -32769, 65536}) run("spawner Delay int " + d, "MobSpawner", "EntityId", "Pig", "Delay", d);
    for (int[] mm : new int[][]{{0, 0}, {-1, -1}, {1, 0}, {10, 5}, {32767, 32767}, {32768, 100}, {0, 1}})
      run("spawner Min " + mm[0] + " Max " + mm[1], "MobSpawner", "EntityId", "Pig", "MinSpawnDelay", mm[0], "MaxSpawnDelay", mm[1]);
    run("spawner Delay -1 and Min Max", "MobSpawner", "EntityId", "Pig", "Delay", (short) -1, "MinSpawnDelay", (short) 5, "MaxSpawnDelay", (short) 5);
    for (int v : new int[]{-1, 0, 1, 20, 32767, 32768}) run("hopper cooldown int " + v, "Hopper", "TransferCooldown", v);
    for (int v : new int[]{-1, 0, 1, 400, 401, 32767, 32768, -32769}) run("brewing BrewTime int " + v, "Cauldron", "BrewTime", v);
  }
}
