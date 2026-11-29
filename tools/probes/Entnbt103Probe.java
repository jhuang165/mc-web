import java.util.*;

// Batch 103 entnbt103: more entity NBT edge rows through the real 1.7.10 classes (CommandSummon on Summon86Probe's double), same row format as Entnbt102Probe:
// [name, tag, "written compound (sorted)", "same after sg.a reload", "written hex"]. Also nz.a (the pre-UUID Owner converter) called directly.
public class Entnbt103Probe {
  static String q(String s) { return CmdChatProbe.q(s); }
  static void add(List<String[]> e, String[] names, String... tags) { for (String n : names) for (String t : tags) e.add(new String[] {n, t}); }
  static String mod(String attr, String... mods) { return "{Attributes:[{Name:\"" + attr + "\",Base:3.0d,Modifiers:[" + String.join(",", mods) + "]}]}"; }
  static String m(String name, int op, long most, long least) { return "{Name:\"" + name + "\",Amount:" + (op + 1) + ".0d,Operation:" + op + ",UUIDMost:" + most + "L,UUIDLeast:" + least + "L}"; }
  public static void main(String[] argv) throws Exception {
    Summon86Probe.setup();
    CmdExec83Probe.fresh("solo");
    List<String[]> e = new ArrayList<>();
    add(e, new String[] {"Ozelot"}, "{CatType:127}", "{CatType:128}", "{CatType:255}", "{CatType:256}", "{CatType:300}", "{CatType:-128}", "{CatType:-129}", "{CatType:5,Owner:\"\"}");
    add(e, new String[] {"Slime", "LavaSlime"}, "{Size:125}", "{Size:126}", "{Size:128}", "{Size:129}", "{Size:200}", "{Size:254}", "{Size:255}", "{Size:256}", "{Size:257}", "{Size:1000}", "{Size:-2}", "{Size:-100}");
    add(e, new String[] {"Skeleton"}, "{SkeletonType:127}", "{SkeletonType:128}", "{SkeletonType:2b,Equipment:[{id:261s,Count:1b,Damage:0s}]}", "{Equipment:[{},{},{},{},{}]}", "{Equipment:[]}");
    add(e, new String[] {"PigZombie"}, "{Equipment:[]}", "{Equipment:[{},{},{},{},{}]}", "{ConversionTime:100}", "{ConversionTime:100,IsVillager:1b}", "{IsBaby:1b}");
    add(e, new String[] {"Zombie"}, "{Equipment:[]}", "{Equipment:[{id:267s,Count:1b,Damage:0s}]}");
    add(e, new String[] {"EntityHorse"}, "{Type:127}", "{Type:128}", "{Type:255}", "{Type:256}", "{Type:300}", "{Type:-128}", "{Type:3,Variant:0}", "{Type:4,ChestedHorse:1b,Items:[{Slot:2b,id:260s,Count:3b,Damage:0s}]}",
        "{Type:2,ChestedHorse:1b,Items:[{Slot:2b,id:260s,Count:3b,Damage:0s}]}", "{Type:5,ChestedHorse:1b,Items:[{Slot:2b,id:260s,Count:3b,Damage:0s}]}", "{Type:-1,ChestedHorse:1b,Items:[{Slot:2b,id:260s,Count:3b,Damage:0s}]}",
        "{Type:1,ChestedHorse:1b,Items:[{Slot:2b,id:260s,Count:3b,Damage:0s}]}",
        "{SaddleItem:{id:329s,Count:64b,Damage:0s}}", "{SaddleItem:{id:329s,Count:100b,Damage:0s}}", "{SaddleItem:{id:329s,Count:-1b,Damage:0s}}", "{SaddleItem:{id:329s,Count:1b,Damage:-1s}}", "{SaddleItem:{id:329s,Count:1b,Damage:32767s}}",
        "{SaddleItem:{id:329s,Count:1b,Damage:0s,tag:{display:{Name:\"x\"}}}}", "{ArmorItem:{id:417s,Count:100b,Damage:0s}}", "{ArmorItem:{id:417s,Count:-1b,Damage:0s}}", "{ArmorItem:{id:417s,Count:1b,Damage:-1s}}",
        "{ArmorItem:{id:417s,Count:1b,Damage:32767s}}", "{ArmorItem:{id:417s,Count:1b,Damage:0s,tag:{ench:[{id:1s,lvl:1s}]}}}", "{ArmorItem:{id:329s,Count:1b,Damage:0s}}", "{SaddleItem:{id:329s,Count:1b,Damage:0s},Saddle:0b}", "{Saddle:1b}",
        "{EatingHaystack:2b}", "{EatingHaystack:256}", "{EatingHaystack:1}", "{EatingHaystack:0b}");
    add(e, new String[] {"Wolf", "Ozelot"}, "{Sitting:2b}", "{Sitting:256}", "{Sitting:1}", "{Sitting:1b,OwnerUUID:\"\"}", "{Sitting:1b,OwnerUUID:\"abc\"}", "{Sitting:0b,OwnerUUID:\"abc\"}", "{Sitting:1b,OwnerUUID:\"abc\",Angry:1b}");
    add(e, new String[] {"Zombie"}, "{ConversionTime:100,ActiveEffects:[{Id:5b,Amplifier:1b,Duration:50}]}", "{ConversionTime:100,ActiveEffects:[{Id:5b,Amplifier:0b,Duration:500}]}", "{ConversionTime:100,ActiveEffects:[{Id:5b,Amplifier:-1b,Duration:500}]}",
        "{ConversionTime:100,ActiveEffects:[{Id:5b,Amplifier:3b,Duration:500}]}", "{ActiveEffects:[{Id:5b,Amplifier:0b,Duration:500}]}", "{ConversionTime:100,ActiveEffects:[{Id:1b,Amplifier:0b,Duration:500}]}",
        "{ConversionTime:100," + mod("generic.attackDamage", m("potion.damageBoost 0", 2, 7245570952092733273L, -8449101711440750679L)).substring(1), "{ConversionTime:100,Attributes:[{Name:\"generic.attackDamage\",Base:3.0d,Modifiers:[{Name:\"x\",Amount:5.0d,Operation:2,UUIDMost:7245570952092733273L,UUIDLeast:-8449101711440750679L}]}]}",
        "{ConversionTime:100,Attributes:[{Name:\"generic.attackDamage\",Base:3.0d,Modifiers:[{Name:\"x\",Amount:5.0d,Operation:0,UUIDMost:1L,UUIDLeast:2L}]}]}",
        "{ConversionTime:100,Attributes:[{Name:\"generic.attackDamage\",Base:3.0d,Modifiers:[{Name:\"x\",Amount:5.0d,Operation:1,UUIDMost:1L,UUIDLeast:2L}]}]}",
        "{ConversionTime:100,IsBaby:1b}", "{ConversionTime:100,CanBreakDoors:1b}", "{ConversionTime:2147483647}", "{ConversionTime:1}");
    // modifier order on save: the list native writes for several modifiers of one attribute (operation and UUID mixes, input orders)
    String[] u = {m("a", 0, 1L, 1L), m("b", 1, 2L, 2L), m("c", 2, 3L, 3L), m("d", 0, 4L, 4L), m("e", 1, 5L, 5L), m("f", 2, 6L, 6L), m("g", 0, -7L, 7L)};
    add(e, new String[] {"Zombie"}, mod("generic.attackDamage", u[0], u[1], u[2], u[3], u[4], u[5], u[6]), mod("generic.attackDamage", u[6], u[5], u[4], u[3], u[2], u[1], u[0]), mod("generic.attackDamage", u[2], u[1], u[0]),
        mod("generic.attackDamage", u[0], u[3], u[6]), mod("generic.attackDamage", u[6], u[3], u[0]), mod("generic.attackDamage", u[1], u[4]), mod("generic.attackDamage", u[4], u[1]), mod("generic.attackDamage", u[2], u[5]), mod("generic.attackDamage", u[5], u[2]),
        mod("generic.maxHealth", u[2], u[0], u[1]), mod("generic.movementSpeed", u[1], u[0]), mod("generic.followRange", u[2], u[1], u[0]));
    String t = "{id:388s,Count:1b,Damage:0s}", s = "{id:264s,Count:1b,Damage:0s}", b = "{id:339s,Count:2b,Damage:0s}", z = "{id:388s,Count:0b,Damage:0s}", zs = "{id:264s,Count:0b,Damage:0s}", zb = "{id:339s,Count:0b,Damage:0s}";
    add(e, new String[] {"Villager"}, "{Offers:{Recipes:[{maxUses:7,uses:3,buy:" + t + ",sell:" + zs + "}]}}", "{Offers:{Recipes:[{maxUses:7,uses:3,buy:" + t + ",buyB:" + zb + ",sell:" + s + "}]}}", "{Offers:{Recipes:[{maxUses:7,uses:3,buy:" + z + ",sell:" + zs + "}]}}",
        "{Offers:{Recipes:[{maxUses:7,uses:3,buy:" + t + ",buyB:" + b + ",sell:" + s + "}]}}", "{Offers:{Recipes:[{maxUses:7,uses:3,buy:{id:388s,Count:-1b,Damage:0s},sell:" + s + "}]}}", "{Offers:{Recipes:[{maxUses:7,uses:3,buy:{id:388s,Count:100b,Damage:0s},sell:" + s + "}]}}",
        "{Offers:{Recipes:[{maxUses:7,uses:3,buy:" + z + ",sell:" + s + "},{maxUses:7,uses:3,buy:" + t + ",sell:" + s + "}]}}", "{Offers:{Recipes:[{maxUses:7,uses:3,buy:{id:0s,Count:1b,Damage:0s},sell:" + s + "}]}}",
        "{Offers:{Recipes:[{maxUses:7,uses:3,buy:{id:388s,Count:1b,Damage:-1s},sell:" + s + "}]}}", "{Offers:{Recipes:[{maxUses:7,uses:3,buy:{id:388s,Count:1b,Damage:5s},sell:" + s + "}]}}");
    StringBuilder out = new StringBuilder("{\"owner\":[");
    String[] names = {"", "Alex", "abcdefghijklmnopqrstuvwxyz", "12345678901234567"};
    for (int i = 0; i < names.length; i++) { String r; try { r = String.valueOf(nz.a(names[i])); } catch (Throwable x) { r = "!" + x; } out.append(i > 0 ? "," : "").append("[" + q(names[i]) + "," + q(r) + "]"); }
    out.append("],\"edge\":[");
    boolean first = true;
    for (String[] c : e) { out.append(first ? "" : ",").append("[" + q(c[0]) + "," + q(c[1]) + "," + q(Entnbt94Probe.edge(c[0], c[1], false)) + "," + q(Entnbt94Probe.edge(c[0], c[1], true)) + "," + q(Entnbt94Probe.hexW(c[0], c[1])) + "]"); first = false; }
    System.out.println(out.append("]}"));
  }
}
