import java.util.*;

// Batch 108 entnbt108: what a stack with a Damage the port has no variant for does natively, through the real 1.7.10 classes.
// Per {id, damage}: the icon name Item.getIconFromDamage (adb.b_) answers (blocks' icons registered through a recording IIconRegister), the unlocalized and display
// names, Item.getMetadata (adb.a(int), what ItemBlock.onItemUse passes to Block.onBlockPlaced), the metadata onBlockPlaced returns (world null: only blocks that ignore the
// world), the 4-bit nibble the chunk stores (apv.a set/get), and the placed block's damageDropped (aji.a(int)), getItemDropped (aji.a(int,Random,int)) and quantity.
public class Entnbt108RawProbe {
  static String q(String s) { return s == null ? "null" : "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"").replaceAll("[^\\x20-\\x7e]", "?") + "\""; }
  static add make(int id, int count, int damage) { dh t = new dh(); t.a("id", (short) id); t.a("Count", (byte) count); t.a("Damage", (short) damage); return add.a(t); }
  static class Ic implements rf {
    final String n; Ic(String n) { this.n = n; }
    public int a() { return 16; } public int b() { return 16; } public float c() { return 0; } public float d() { return 1; }
    public float a(double x) { return 0; } public float e() { return 0; } public float f() { return 1; } public float b(double x) { return 0; }
    public String g() { return n; }
  }
  public static void main(String[] args) throws Exception {
    aji.p();
    adb.l();
    rg reg = new rg() { public rf a(String s) { return new Ic(s); } };
    for (int i = 0; i < 4096; i++) { try { aji b = aji.e(i); if (b != null) b.a(reg); } catch (Throwable t) { } }
    for (int i = 0; i < 32000; i++) { try { adb it = adb.d(i); if (it != null) it.a(reg); } catch (Throwable t) { } }
    int[][] cases = {
      {35, 0}, {35, 4}, {35, 15}, {35, 16}, {35, 20}, {35, 31}, {35, 32767},
      {171, 4}, {171, 16}, {171, 20},
      {351, 4}, {351, 15}, {351, 16}, {351, 20}, {351, 32767},
      {17, 3}, {17, 4}, {17, 5}, {17, 8}, {17, 16}, {162, 1}, {162, 2}, {162, 5},
      {5, 5}, {5, 6}, {5, 7}, {5, 8}, {5, 16},
      {1, 5}, {1, 20}, {3, 9}, {12, 5}, {13, 5}, {4, 5},
      {98, 3}, {98, 4}, {98, 7}, {24, 3}, {24, 4}, {155, 3}, {155, 5}, {139, 2}, {139, 3},
      {44, 7}, {44, 8}, {44, 15}, {43, 8}, {43, 9}, {126, 6}, {126, 8}, {125, 6},
      {6, 5}, {6, 6}, {6, 7}, {6, 8}, {18, 4}, {18, 8}, {18, 16}, {161, 2}, {161, 4},
      {38, 9}, {38, 12}, {37, 1}, {31, 3}, {175, 6}, {175, 7}, {175, 8},
      {159, 15}, {159, 16}, {95, 15}, {95, 16}, {160, 16}, {97, 5}, {97, 6}, {145, 3}, {145, 12},
      {397, 4}, {397, 5}, {397, 7}, {397, 32767},
      {276, 1561}, {276, 1562}, {276, 5000}, {261, 384}, {261, 5000}, {359, 239}, {259, 65}, {346, 66}, {298, 100}, {298, 200}, {263, 3}, {263, 4}, {322, 1}, {322, 2}, {373, 8192}, {373, 32767}, {383, 50}, {383, 91},
    };
    for (int[] c : cases) {
      StringBuilder b = new StringBuilder("{\"id\":" + c[0] + ",\"damage\":" + c[1]);
      try {
        add s = make(c[0], 1, c[1]);
        adb it = s.b();
        int d = s.k();
        b.append(",\"read\":").append(d).append(",\"itemClass\":").append(q(it.getClass().getName()));
        try { rf ic = it.b_(d); b.append(",\"icon\":").append(q(ic == null ? null : ic.g())); } catch (Throwable x) { b.append(",\"icon\":").append(q("!" + x)); }
        try { rf ic = it.j(s); b.append(",\"iconIndex\":").append(q(ic == null ? null : ic.g())); } catch (Throwable x) { b.append(",\"iconIndex\":").append(q("!" + x)); }
        try { b.append(",\"name\":").append(q(it.a(s))); } catch (Throwable x) { b.append(",\"name\":").append(q("!" + x)); }
        try { b.append(",\"display\":").append(q(s.s())); } catch (Throwable x) { b.append(",\"display\":").append(q("!" + x)); }
        b.append(",\"isDamaged\":").append(s.i()).append(",\"maxDamage\":").append(s.l()).append(",\"hasSubtypes\":").append(it.n());
        int meta = it.a(d);
        b.append(",\"getMetadata\":").append(meta);
        aji blk = aji.a(it);
        b.append(",\"isBlockItem\":").append(blk != null && blk != ajn.a ? "true" : "false");
        if (blk != null && blk != ajn.a) {
          b.append(",\"block\":").append(aji.b(blk));
          int placed;
          try { placed = blk.a(null, 0, 64, 0, 1, 0.5f, 0.5f, 0.5f, meta); b.append(",\"onBlockPlaced\":").append(placed); } catch (Throwable x) { placed = meta; b.append(",\"onBlockPlaced\":").append(q("!" + x)); }
          apv nib = new apv(4096, 4); nib.a(1, 2, 3, placed); nib.a(2, 2, 3, 0); int stored = nib.a(1, 2, 3);
          nib = new apv(4096, 4); nib.a(0, 2, 3, placed); int stored0 = nib.a(0, 2, 3);
          b.append(",\"stored\":").append(stored).append(",\"storedEven\":").append(stored0);
          b.append(",\"renderType\":").append(blk.b());
          // RenderBlocks.renderBlockAsItem draws a 3D block item with block.getIcon(side, the stack's whole damage)
          for (int side = 0; side < 6; side++) {
            try { rf ic = blk.a(side, d); b.append(",\"raw").append(side).append("\":").append(q(ic == null ? null : ic.g())); } catch (Throwable x) { b.append(",\"raw").append(side).append("\":").append(q("!" + x.getClass().getSimpleName())); }
          }
          try {
            String side = q(blk.a(2, stored).g()), top = q(blk.a(1, stored).g());
            b.append(",\"blockIcon\":").append(side).append(",\"blockIconTop\":").append(top);
          } catch (Throwable x) { b.append(",\"blockIcon\":").append(q("!" + x.getClass().getSimpleName())); }
          try {
            b.append(",\"damageDropped\":").append(blk.a(stored));
            adb dr = blk.a(stored, new Random(0), 0);
            b.append(",\"dropItem\":").append(dr == null ? -1 : adb.b(dr)).append(",\"dropQty\":").append(blk.a(new Random(0)));
          } catch (Throwable x) { b.append(",\"damageDropped\":").append(q("!" + x)); }
        }
      } catch (Throwable x) { b.append(",\"error\":").append(q(x.toString())); }
      System.out.println(b.append("}"));
    }
  }
}
