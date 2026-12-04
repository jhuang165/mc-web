import java.lang.reflect.*;
import java.util.*;

// Batch 108 entnbt108: the real CraftingManager (afe) recipe list and what it makes of grids holding stacks whose Damage no variant covers.
// Line 1 kind "recipe": every recipe in list order (class, shaped width/height/items or shapeless items, output). Line kind "craft": a grid run through
// CraftingManager.findMatchingRecipe (afe.a(aae, world)): result item, count, Damage. ShapedRecipes.checkMatch / ShapelessRecipes.matches compare the
// item and the Damage exactly unless the ingredient's Damage is 32767; tool pairs repair with the raw numbers (no clamp above the maximum).
public class Entnbt108RecipeProbe {
  static add make(int id, int damage) { dh t = new dh(); t.a("id", (short) id); t.a("Count", (byte) 1); t.a("Damage", (short) damage); return add.a(t); }
  static String st(add s) { return s == null ? "null" : "[" + adb.b(s.b()) + "," + s.k() + "]"; }
  static String out(add s) { return s == null ? "null" : "[" + adb.b(s.b()) + "," + s.b + "," + s.k() + "]"; }
  static aae grid(int w, int h, int[][] cells) {
    aae g = new aae(new zs() { public boolean a(yz p) { return true; } }, w, h);
    for (int i = 0; i < cells.length; i++) if (cells[i] != null) g.a(i, make(cells[i][0], cells[i][1]));
    return g;
  }
  static void craft(String name, int w, int h, int[][] cells) {
    String r;
    try { r = out(afe.a().a(grid(w, h, cells), null)); } catch (Throwable x) { r = "\"!" + x + "\""; }
    StringBuilder b = new StringBuilder();
    for (int i = 0; i < cells.length; i++) b.append(i > 0 ? "," : "").append(cells[i] == null ? "null" : "[" + cells[i][0] + "," + cells[i][1] + "]");
    System.out.println("{\"kind\":\"craft\",\"name\":\"" + name + "\",\"w\":" + w + ",\"h\":" + h + ",\"cells\":[" + b + "],\"result\":" + r + "}");
  }
  static int[] s(int id, int d) { return new int[] { id, d }; }
  static int[][] fill(int n, int[] c) { int[][] r = new int[n][]; Arrays.fill(r, c); return r; }
  public static void main(String[] args) throws Exception {
    aji.p();
    adb.l();
    List list = afe.a().b();
    for (Object o : list) {
      StringBuilder b = new StringBuilder("{\"kind\":\"recipe\",\"class\":\"" + o.getClass().getName() + "\"");
      add result = ((afg) o).b();
      b.append(",\"out\":").append(out(result));
      List<Object> vals = new ArrayList<>();
      for (Field f : o.getClass().getDeclaredFields()) {
        f.setAccessible(true);
        Object v = f.get(o);
        if (f.getType() == int.class) b.append(",\"" + f.getName() + "\":").append(v);
        else if (v instanceof add[]) { b.append(",\"items\":["); boolean first = true; for (add x : (add[]) v) { if (!first) b.append(","); first = false; b.append(st(x)); } b.append("]"); }
        else if (v instanceof List) { b.append(",\"list\":["); boolean first = true; for (Object x : (List) v) { if (!first) b.append(","); first = false; b.append(st((add) x)); } b.append("]"); }
      }
      System.out.println(b.append("}"));
    }
    // carpet, bed, planks, sticks
    for (int d : new int[] { 0, 15, 16, 20, 32767 }) craft("carpet wool " + d, 2, 1, new int[][] { s(35, d), s(35, d) });
    craft("bed wool20 planks8", 3, 3, new int[][] { s(35, 20), s(35, 20), s(35, 20), s(5, 8), s(5, 8), s(5, 8), null, null, null });
    craft("bed wool16 planks0", 3, 3, new int[][] { s(35, 16), s(35, 16), s(35, 16), s(5, 0), s(5, 0), s(5, 0), null, null, null });
    for (int d : new int[] { 0, 3, 6, 8, 16 }) { craft("table planks " + d, 2, 2, fill(4, s(5, d))); craft("sticks planks " + d, 1, 2, fill(2, s(5, d))); craft("chest planks " + d, 3, 3, new int[][] { s(5, d), s(5, d), s(5, d), s(5, d), null, s(5, d), s(5, d), s(5, d), s(5, d) }); }
    craft("sticks planks 0 + 8", 1, 2, new int[][] { s(5, 0), s(5, 8) });
    for (int d : new int[] { 0, 3, 4, 5, 8, 16 }) craft("planks log " + d, 1, 1, new int[][] { s(17, d) });
    for (int d : new int[] { 0, 1, 2, 5 }) craft("planks log2 " + d, 1, 1, new int[][] { s(162, d) });
    for (int d : new int[] { 0, 5 }) { craft("iron block ingot " + d, 3, 3, fill(9, s(265, d))); craft("iron pickaxe ingot " + d, 3, 3, new int[][] { s(265, d), s(265, d), s(265, d), null, s(280, 0), null, null, s(280, 0), null }); craft("torch coal " + d, 1, 2, new int[][] { s(263, d), s(280, 0) }); }
    craft("torch coal 3 (not charcoal)", 1, 2, new int[][] { s(263, 3), s(280, 0) });
    craft("torch charcoal", 1, 2, new int[][] { s(263, 1), s(280, 0) });
    for (int d : new int[] { 0, 5 }) { craft("stone bricks stone " + d, 2, 2, fill(4, s(1, d))); craft("stone pick cobble " + d, 3, 3, new int[][] { s(4, d), s(4, d), s(4, d), null, s(280, 0), null, null, s(280, 0), null }); craft("sandstone sand " + d, 2, 2, fill(4, s(12, d))); }
    for (int d : new int[] { 0, 4, 16, 20 }) craft("dye wool shapeless wool " + d, 2, 1, new int[][] { s(351, 1), s(35, d) });
    for (int d : new int[] { 1, 15, 16, 20 }) craft("dye " + d + " + wool 0", 2, 1, new int[][] { s(351, d), s(35, 0) });
    craft("dye 16 + 15 + 15 (grey)", 3, 1, new int[][] { s(351, 0), s(351, 15), s(351, 16) });
    craft("rose red dye raw", 1, 1, new int[][] { s(38, 9) });
    craft("rose red dye 0", 1, 1, new int[][] { s(38, 0) });
    craft("rose red dye 8", 1, 1, new int[][] { s(38, 8) });
    craft("dandelion raw", 1, 1, new int[][] { s(37, 1) });
    craft("bone raw (bone meal)", 1, 1, new int[][] { s(352, 3) });
    craft("stained glass dye 16", 3, 3, new int[][] { s(20, 0), s(20, 0), s(20, 0), s(20, 0), s(351, 16), s(20, 0), s(20, 0), s(20, 0), s(20, 0) });
    craft("stained glass dye 1", 3, 3, new int[][] { s(20, 0), s(20, 0), s(20, 0), s(20, 0), s(351, 1), s(20, 0), s(20, 0), s(20, 0), s(20, 0) });
    craft("stained glass glass raw 5", 3, 3, new int[][] { s(20, 5), s(20, 5), s(20, 5), s(20, 5), s(351, 1), s(20, 5), s(20, 5), s(20, 5), s(20, 5) });
    craft("lapis block lapis 4", 3, 3, fill(9, s(351, 4)));
    craft("lapis block dye 20", 3, 3, fill(9, s(351, 20)));
    craft("bone meal from bone", 1, 1, new int[][] { s(352, 0) });
    craft("pair swords 5000", 2, 1, new int[][] { s(276, 5000), s(276, 5000) });
    craft("pair swords 100 200", 2, 1, new int[][] { s(276, 100), s(276, 200) });
    craft("pair swords 0 0", 2, 1, new int[][] { s(276, 0), s(276, 0) });
    craft("pair swords 1561 1562", 2, 1, new int[][] { s(276, 1561), s(276, 1562) });
    craft("pair swords 1000 5000", 2, 1, new int[][] { s(276, 1000), s(276, 5000) });
    craft("pair bows 400 400", 2, 1, new int[][] { s(261, 400), s(261, 400) });
    craft("pair leather caps 100 200", 2, 1, new int[][] { s(298, 100), s(298, 200) });
    craft("pair shears 239 239", 2, 1, new int[][] { s(359, 239), s(359, 239) });
    craft("pair coal 5 5 (not damageable)", 2, 1, new int[][] { s(263, 5), s(263, 5) });
    craft("leather cap + dye 16", 2, 1, new int[][] { s(298, 0), s(351, 16) });
    craft("leather cap + dye 1", 2, 1, new int[][] { s(298, 0), s(351, 1) });
    craft("leather cap raw + dye 1", 2, 1, new int[][] { s(298, 200), s(351, 1) });
    craft("hay bale wheat", 3, 3, fill(9, s(296, 0)));
    craft("hay bale wheat 5", 3, 3, fill(9, s(296, 5)));
    craft("wool 20 + string", 2, 2, new int[][] { s(287, 0), s(287, 0), s(287, 0), s(287, 0) });
    craft("white wool string 4", 2, 2, new int[][] { s(287, 5), s(287, 5), s(287, 5), s(287, 5) });
    craft("bread wheat 5", 3, 1, fill(3, s(296, 5)));
    craft("bread wheat 0", 3, 1, fill(3, s(296, 0)));
    craft("slab stone 5", 3, 1, fill(3, s(1, 5)));
    craft("slab cobble 5", 3, 1, fill(3, s(4, 5)));
    craft("slab planks 8", 3, 1, fill(3, s(5, 8)));
    craft("stairs cobble 5", 3, 3, new int[][] { s(4, 5), null, null, s(4, 5), s(4, 5), null, s(4, 5), s(4, 5), s(4, 5) });
    craft("stairs planks 8", 3, 3, new int[][] { s(5, 8), null, null, s(5, 8), s(5, 8), null, s(5, 8), s(5, 8), s(5, 8) });
    craft("wooden door planks 8", 2, 3, fill(6, s(5, 8)));
    craft("fence sticks 5", 3, 2, fill(6, s(280, 5)));
    craft("sign planks 8 stick", 3, 3, new int[][] { s(5, 8), s(5, 8), s(5, 8), s(5, 8), s(5, 8), s(5, 8), null, s(280, 0), null });
    craft("wooden pickaxe planks 8", 3, 3, new int[][] { s(5, 8), s(5, 8), s(5, 8), null, s(280, 0), null, null, s(280, 0), null });
    craft("wooden pickaxe stick raw", 3, 3, new int[][] { s(5, 0), s(5, 0), s(5, 0), null, s(280, 4), null, null, s(280, 4), null });
    craft("snow block snowball 5", 2, 2, fill(4, s(332, 5)));
    craft("quartz block raw", 2, 2, fill(4, s(406, 5)));
    craft("book paper 5", 3, 1, new int[][] { s(339, 5), s(339, 5), s(339, 5) });
    craft("paper cane 5", 3, 1, fill(3, s(338, 5)));
    craft("sugar cane raw", 1, 1, new int[][] { s(338, 5) });
    craft("glass pane glass 5", 3, 2, fill(6, s(20, 5)));
    craft("furnace cobble 5", 3, 3, new int[][] { s(4, 5), s(4, 5), s(4, 5), s(4, 5), null, s(4, 5), s(4, 5), s(4, 5), s(4, 5) });
    craft("golden apple gold 5", 3, 3, new int[][] { s(266, 5), s(266, 5), s(266, 5), s(266, 5), s(260, 0), s(266, 5), s(266, 5), s(266, 5), s(266, 5) });
    craft("compass iron 5", 3, 3, new int[][] { null, s(265, 5), null, s(265, 5), s(331, 0), s(265, 5), null, s(265, 5), null });
    craft("compass redstone 5", 3, 3, new int[][] { null, s(265, 0), null, s(265, 0), s(331, 5), s(265, 0), null, s(265, 0), null });
    craft("tnt sand 5", 3, 3, new int[][] { s(289, 0), s(12, 5), s(289, 0), s(12, 5), s(289, 0), s(12, 5), s(289, 0), s(12, 5), s(289, 0) });
    craft("tnt sand 0", 3, 3, new int[][] { s(289, 0), s(12, 0), s(289, 0), s(12, 0), s(289, 0), s(12, 0), s(289, 0), s(12, 0), s(289, 0) });
    craft("tnt gunpowder 5", 3, 3, new int[][] { s(289, 5), s(12, 0), s(289, 5), s(12, 0), s(289, 5), s(12, 0), s(289, 5), s(12, 0), s(289, 5) });
    craft("empty", 3, 3, new int[9][]);
  }
}
