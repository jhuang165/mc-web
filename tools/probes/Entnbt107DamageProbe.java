import java.util.*;

// Batch 107 entnbt107: a stack whose Damage the port has no variant for, through the real 1.7.10 classes (no world needed).
// Each row loads {id, Count:1b, Damage} with ItemStack.loadItemStackFromNBT (add.a), writes it back (add.b), and reports the written Damage, getItemDamage (k), isItemDamaged (i),
// getMaxDamage (l), getMetadata (n, what ItemBlock.placeBlockAt places), the unlocalized name (a), the display name (s), areItemStacksEqual / isItemEqual against the same item
// at Damage 0 and at Damage (damage & 15), and what the crafting manager makes of it (a bed's wool row over planks, a carpet pair, sticks from two planks).
public class Entnbt107DamageProbe {
  static String q(String s) { return s == null ? "null" : "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"").replaceAll("[^\\x20-\\x7e]", "?") + "\""; }
  static add make(int id, int count, int damage) { dh t = new dh(); t.a("id", (short) id); t.a("Count", (byte) count); t.a("Damage", (short) damage); return add.a(t); }
  static String st(add s) { return s == null ? "null" : adb.b(s.b()) + "x" + s.b + ":" + s.k(); }
  static aae grid(int w, int h, add[] cells) {
    aae g = new aae(new zs() { public boolean a(yz p) { return true; } }, w, h);
    for (int i = 0; i < cells.length; i++) g.a(i, cells[i]);
    return g;
  }
  static String craft(int w, int h, add[] cells) {
    try { add r = afe.a().a(grid(w, h, cells), null); return st(r); } catch (Throwable x) { return "!" + x; }
  }
  public static void main(String[] args) throws Exception {
    aji.p();
    adb.l();
    int[][] cases = {
      {35, 0}, {35, 15}, {35, 16}, {35, 20}, {35, 32767}, {35, -3},
      {351, 15}, {351, 16}, {351, 20},
      {17, 3}, {17, 4}, {17, 5}, {17, 16},
      {5, 5}, {5, 6}, {5, 7}, {5, 8},
      {1, 5}, {3, 9}, {98, 3}, {98, 4}, {44, 7}, {44, 8}, {38, 9}, {38, 12}, {397, 5}, {397, 7},
      {276, 50}, {276, 1561}, {276, 1562}, {276, 5000}, {276, 32767}, {298, 100}, {298, 200}, {359, 238}, {359, 239}, {346, 65}, {346, 66},
      {263, 3}, {263, 4}, {322, 1}, {322, 2}, {91, 1}, {50, 3}, {364, 7},
    };
    for (int[] c : cases) {
      StringBuilder b = new StringBuilder("{\"id\":" + c[0] + ",\"damage\":" + c[1]);
      try {
        add s = make(c[0], 1, c[1]);
        dh back = new dh(); s.b(back);
        b.append(",\"written\":").append(back.e("Damage")).append(",\"getDamage\":").append(s.k()).append(",\"damaged\":").append(s.i()).append(",\"max\":").append(s.l());
        b.append(",\"meta\":").append(s.n());
        try { b.append(",\"name\":").append(q(s.b().a(s))); } catch (Throwable x) { b.append(",\"name\":").append(q("!" + x)); }
        try { b.append(",\"display\":").append(q(s.s())); } catch (Throwable x) { b.append(",\"display\":").append(q("!" + x)); }
        add zero = make(c[0], 1, 0), low = make(c[0], 1, c[1] & 15), same = make(c[0], 1, c[1]);
        b.append(",\"equalZero\":").append(add.b(s, zero)).append(",\"itemEqualZero\":").append(s.a(zero));
        b.append(",\"equalLow\":").append(add.b(s, low)).append(",\"equalSelf\":").append(add.b(s, same));
        b.append(",\"stackMax\":").append(s.e());
        b.append(",\"bed\":").append(q(craft(3, 3, new add[] { make(35, 1, c[0] == 35 ? c[1] : 0), make(35, 1, c[0] == 35 ? c[1] : 0), make(35, 1, c[0] == 35 ? c[1] : 0), make(5, 1, c[0] == 5 ? c[1] : 0), make(5, 1, c[0] == 5 ? c[1] : 0), make(5, 1, c[0] == 5 ? c[1] : 0), null, null, null })));
        b.append(",\"carpet\":").append(q(craft(2, 1, new add[] { make(c[0], 1, c[1]), make(c[0], 1, c[1]) })));
        b.append(",\"sticks\":").append(q(craft(1, 2, new add[] { make(c[0], 1, c[1]), make(c[0], 1, c[1]) })));
        b.append(",\"single\":").append(q(craft(1, 1, new add[] { make(c[0], 1, c[1]) })));
        b.append(",\"slab\":").append(q(craft(3, 1, new add[] { make(c[0], 1, c[1]), make(c[0], 1, c[1]), make(c[0], 1, c[1]) })));
        b.append(",\"stairs\":").append(q(craft(3, 3, new add[] { make(c[0], 1, c[1]), null, null, make(c[0], 1, c[1]), make(c[0], 1, c[1]), null, make(c[0], 1, c[1]), make(c[0], 1, c[1]), make(c[0], 1, c[1]) })));
      } catch (Throwable x) { b.append(",\"error\":").append(q(x.toString())); }
      System.out.println(b.append("}"));
    }
    // Merge: EntityItem.combineItems / Slot merge use isItemEqual + areItemStackTagsEqual; the pair table:
    int[][] pairs = { {35, 20, 35, 4}, {35, 20, 35, 20}, {35, 20, 35, 0}, {276, 5000, 276, 5000}, {276, 5000, 276, 0} };
    for (int[] p : pairs) { add x = make(p[0], 1, p[1]), y = make(p[2], 1, p[3]); System.out.println("{\"pair\":[" + p[0] + "," + p[1] + "," + p[2] + "," + p[3] + "],\"itemEqual\":" + x.a(y) + ",\"stacksEqual\":" + add.b(x, y) + "}"); }
  }
}
