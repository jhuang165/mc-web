import java.util.*;

// Batch 106 entnbt106: item entity and XP orb rows through the real 1.7.10 classes (CommandSummon on Summon86Probe's double, like Entnbt94Probe/Entnbt103Probe).
// Row: [name, tag, ticks, "sorted written compound after summon and `ticks` onUpdate calls", "same after an sg.a reload and a save", "hex of the first written compound"] ("!..." is a native failure).
public class Entnbt106ItemProbe {
  static String q(String s) { return CmdChatProbe.q(s); }
  static void add(List<String[]> e, String[] names, String ticks, String... tags) { for (String n : names) for (String t : tags) e.add(new String[] {n, t, ticks}); }
  static String run(String name, String tag, int ticks, int mode) {
    try {
      List<sa> got = Summon87Probe.summon(name, tag);
      if (got.isEmpty()) return "!none";
      sa e = got.get(got.size() - 1);
      for (int i = 0; i < ticks; i++) { try { e.h(); } catch (Throwable x) { return "!tick " + x; } }
      dh t = new dh(); if (!e.c(t)) return e.K ? "!dead" : "!notsaved";
      if (mode == 2) return MobNbtProbe.hex(t);
      if (mode == 0) return Entnbt94Probe.sorted(t);
      sa r = sg.a(t, PlayerDamageProbe.w); if (r == null) return "!null";
      dh t2 = new dh(); if (!r.c(t2)) return "!notsaved2";
      return Entnbt94Probe.sorted(t2);
    } catch (Throwable x) { return "!" + x; }
  }
  public static void main(String[] argv) throws Exception {
    Summon86Probe.setup();
    CmdExec83Probe.fresh("solo");
    List<String[]> e = new ArrayList<>();
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s}}", "0"});
    e.add(new String[] {"Item", "{}", "0"});
    e.add(new String[] {"Item", "{Item:{}}", "0"});
    e.add(new String[] {"Item", "{Item:5}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:0b,Damage:0s}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:-3b,Damage:-1s}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:100b,Damage:0s}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:127b,Damage:0s}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:0s,Count:1b,Damage:0s}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:99999s,Count:1b,Damage:0s}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Damage:0s}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b}}", "0"});
    e.add(new String[] {"Item", "{Item:{Count:1b}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:300,Damage:0s}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:276s,Count:1b,Damage:50s}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:276s,Count:1b,Damage:-5s}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:35s,Count:1b,Damage:20s}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s,tag:{Foo:1b}}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:373s,Count:1b,Damage:8193s}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:397s,Count:1b,Damage:3s,tag:{SkullOwner:\"Bob\"}}}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:0s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:1s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:5999s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:6000s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:6001s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:-1s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:-32768s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:32767s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:40000}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:5s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:100b}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:\"7\"}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:1.5d}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:0s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:5999s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:6000s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:-32768s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:32767s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:-32768s}", "3"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:5999s}", "3"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:32767s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:5s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:0s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:-1s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:1s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:6s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:32767s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:-32768s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:70000}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:3b}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:2.5f}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:\"5\"}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:5s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:0s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:1s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Health:-1s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:0s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:5s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:10s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:-1s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:32767s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:-32768s}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:40000}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:7b}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:\"3\"}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:5s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:0s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:1s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:-1s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:32767s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:-32768s}", "1"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},PickupDelay:5s}", "3"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Owner:\"a\",Thrower:\"b\"}", "0"});
    e.add(new String[] {"Item", "{Item:{id:1s,Count:1b,Damage:0s},Age:100s,Health:3s,PickupDelay:7s}", "0"});
    e.add(new String[] {"XPOrb", "{}", "0"});
    e.add(new String[] {"XPOrb", "{Value:5s}", "0"});
    e.add(new String[] {"XPOrb", "{Value:0s}", "0"});
    e.add(new String[] {"XPOrb", "{Value:-1s}", "0"});
    e.add(new String[] {"XPOrb", "{Value:32767s}", "0"});
    e.add(new String[] {"XPOrb", "{Value:-32768s}", "0"});
    e.add(new String[] {"XPOrb", "{Value:70000}", "0"});
    e.add(new String[] {"XPOrb", "{Value:3b}", "0"});
    e.add(new String[] {"XPOrb", "{Value:2.5f}", "0"});
    e.add(new String[] {"XPOrb", "{Value:\"4\"}", "0"});
    e.add(new String[] {"XPOrb", "{Age:0s}", "0"});
    e.add(new String[] {"XPOrb", "{Age:-32768s,Value:1s}", "0"});
    e.add(new String[] {"XPOrb", "{Age:5999s,Value:1s}", "0"});
    e.add(new String[] {"XPOrb", "{Age:5999s}", "0"});
    e.add(new String[] {"XPOrb", "{Age:6000s,Value:1s}", "0"});
    e.add(new String[] {"XPOrb", "{Age:32767s,Value:1s}", "0"});
    e.add(new String[] {"XPOrb", "{Age:-1s,Value:1s}", "0"});
    e.add(new String[] {"XPOrb", "{Health:5b}", "0"});
    e.add(new String[] {"XPOrb", "{Health:0s,Value:1s}", "0"});
    e.add(new String[] {"XPOrb", "{Health:-1s,Value:1s}", "0"});
    e.add(new String[] {"XPOrb", "{Health:6s,Value:1s}", "0"});
    e.add(new String[] {"XPOrb", "{Health:32767s,Value:1s}", "0"});
    e.add(new String[] {"XPOrb", "{Health:1s,Value:3s}", "0"});
    e.add(new String[] {"XPOrb", "{Fire:5s,Value:1s}", "0"});
    e.add(new String[] {"XPOrb", "{Value:1s,Pos:[0.5d,64.0d,0.5d],Motion:[1d,2d,3d]}", "0"});
    e.add(new String[] {"XPOrb", "{Value:5s,Age:0s}", "1"});
    e.add(new String[] {"XPOrb", "{Value:5s,Age:5999s}", "1"});
    e.add(new String[] {"XPOrb", "{Value:5s,Age:-32768s}", "1"});
    e.add(new String[] {"XPOrb", "{Value:5s,Health:1s}", "1"});
    e.add(new String[] {"XPOrb", "{Value:5s,Health:6s}", "1"});
    e.add(new String[] {"XPOrb", "{Value:5s,Age:100s}", "1"});
    e.add(new String[] {"XPOrb", "{Value:0s}", "1"});
    e.add(new String[] {"XPOrb", "{Value:-1s}", "1"});
    e.add(new String[] {"XPOrb", "{Value:5s,Age:5999s}", "3"});
    e.add(new String[] {"XPOrb", "{Value:5s,Age:-32768s}", "3"});
    e.add(new String[] {"XPOrb", "{Value:5s,Age:5997s}", "3"});
    e.add(new String[] {"XPOrb", "{Value:5s,Age:5996s}", "3"});
    StringBuilder out = new StringBuilder("{\"edge\":[");
    boolean first = true;
    for (String[] c : e) {
      int n = Integer.parseInt(c[2]);
      out.append(first ? "" : ",").append("[" + q(c[0]) + "," + q(c[1]) + "," + n + "," + q(run(c[0], c[1], n, 0)) + "," + q(run(c[0], c[1], n, 1)) + "," + q(run(c[0], c[1], n, 2)) + "]"); first = false;
    }
    System.out.println(out.append("]}"));
  }
}
