import java.util.*;

// Batch 108 entnbt108: FurnaceRecipes.getSmeltingResult (afa.a(add)) and TileEntityFurnace.getItemBurnTime (apg.a(add)) for stacks holding a Damage the port has
// no variant for. FurnaceRecipes compares the item and the Damage (32767 matches any: every block and plain-item entry), TileEntityFurnace reads the item,
// the block's material, and the damage only for coal. Anvil rows: ContainerRepair needs the real world double, so they stay Bytecode-read (see the track note).
public class Entnbt108SmeltProbe {
  static add make(int id, int damage) { dh t = new dh(); t.a("id", (short) id); t.a("Count", (byte) 1); t.a("Damage", (short) damage); return add.a(t); }
  static String out(add s) { return s == null ? "null" : "[" + adb.b(s.b()) + "," + s.b + "," + s.k() + "]"; }
  public static void main(String[] args) throws Exception {
    aji.p();
    adb.l();
    int[][] cases = {
      {17, 0}, {17, 3}, {17, 4}, {17, 5}, {17, 16}, {162, 0}, {162, 5}, {12, 0}, {12, 5}, {4, 0}, {4, 5}, {15, 0}, {15, 5}, {14, 5}, {16, 5}, {265, 5}, {266, 5}, {19, 5}, {82, 5}, {81, 5}, {81, 0},
      {319, 0}, {319, 5}, {349, 0}, {349, 1}, {349, 5}, {350, 0}, {364, 5}, {392, 5}, {393, 5}, {392, 0}, {338, 5}, {337, 0}, {337, 5}, {336, 5}, {363, 5}, {365, 5}, {367, 5}, {1, 5}, {1, 0}, {2, 5}, {3, 5}, {24, 5}, {35, 5}, {35, 20}, {351, 0}, {351, 16},
      {263, 0}, {263, 1}, {263, 2}, {263, 5}, {5, 0}, {5, 3}, {5, 8}, {5, 16}, {53, 5}, {54, 5}, {58, 5}, {47, 5}, {85, 5}, {107, 5}, {126, 0}, {126, 5}, {125, 5}, {44, 0}, {44, 2}, {44, 5}, {6, 0}, {6, 5}, {6, 9}, {280, 0}, {280, 5}, {268, 5}, {269, 5}, {270, 5}, {271, 5}, {272, 5},
      {50, 5}, {173, 0}, {173, 5}, {325, 0}, {325, 1}, {327, 0}, {327, 5}, {369, 5}, {377, 5}, {378, 5}, {171, 5}, {171, 16}, {143, 5}, {131, 5}, {146, 5}, {96, 5}, {324, 5}, {330, 5}, {323, 5}, {355, 5},
      {260, 5}, {297, 5}, {282, 5}, {357, 5}, {400, 5}, {319, 5}, {98, 0}, {98, 1}, {98, 5}, {349, 2}, {349, 3}, {350, 5},
    };
    for (int[] c : cases) {
      StringBuilder b = new StringBuilder("{\"id\":" + c[0] + ",\"damage\":" + c[1]);
      try {
        add s = make(c[0], c[1]);
        b.append(",\"smelt\":").append(out(afa.a().a(s)));
        b.append(",\"burn\":").append(apg.a(s));
      } catch (Throwable x) { b.append(",\"error\":\"").append(x).append("\""); }
      System.out.println(b.append("}"));
    }
    // Sweep: every registered item id at Damage 0 that burns.
    for (int id = 1; id < 4096; id++) {
      try {
        adb it = adb.d(id);
        if (it == null) continue;
        add s = make(id, 0);
        int burn = apg.a(s);
        if (burn > 0) System.out.println("{\"sweep\":" + id + ",\"burn\":" + burn + "}");
      } catch (Throwable x) { }
    }
  }
}
