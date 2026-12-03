import java.util.*;

// Batch 106 entnbt106: firework star / rocket item tags raw (in a chest cart and a rocket's FireworksItem) through the real 1.7.10 classes (CommandSummon on Summon86Probe's double, like Entnbt94Probe/Entnbt103Probe).
// Row: [name, tag, ticks, "sorted written compound after summon and `ticks` onUpdate calls", "same after an sg.a reload and a save", "hex of the first written compound"] ("!..." is a native failure).
public class Entnbt106Probe {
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
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:2b,Explosions:[{Type:1b}]}}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:2b,Explosions:[{Type:1b}]}}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:2b,Explosions:[{Type:1b}]}}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:2b,Explosions:[{Type:1b}]}}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Explosions:[{Type:9b}]}}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Fireworks:{Explosions:[{Type:9b}]}}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Explosions:[{Type:9b}]}}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Fireworks:{Explosions:[{Type:9b}]}}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:200b}}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:200b}}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:200b}}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:200b}}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:-1b,Extra:7,Explosions:[{Type:2b,Colors:[255],Foo:\"x\"}]}}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:-1b,Extra:7,Explosions:[{Type:2b,Colors:[255],Foo:\"x\"}]}}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:-1b,Extra:7,Explosions:[{Type:2b,Colors:[255],Foo:\"x\"}]}}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:-1b,Extra:7,Explosions:[{Type:2b,Colors:[255],Foo:\"x\"}]}}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Explosions:[{Colors:[1,2],Flicker:1b}]}}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Fireworks:{Explosions:[{Colors:[1,2],Flicker:1b}]}}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Explosions:[{Colors:[1,2],Flicker:1b}]}}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Fireworks:{Explosions:[{Colors:[1,2],Flicker:1b}]}}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Fireworks:{}}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Fireworks:{}}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{}}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Fireworks:{}}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Fireworks:5}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Fireworks:5}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:5}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Fireworks:5}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:5,Explosions:[{Type:300,Colors:[1]}]}}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:5,Explosions:[{Type:300,Colors:[1]}]}}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:5,Explosions:[{Type:300,Colors:[1]}]}}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:5,Explosions:[{Type:300,Colors:[1]}]}}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Explosion:{Type:1b}}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Explosion:{Type:1b}}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Explosion:{Type:1b}}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Explosion:{Type:1b}}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Explosion:{Colors:[16711680]}}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Explosion:{Colors:[16711680]}}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Explosion:{Colors:[16711680]}}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Explosion:{Colors:[16711680]}}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Explosion:{Type:4b,Colors:[1],FadeColors:[2],Flicker:1b,Trail:1b,Foo:1b}}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Explosion:{Type:4b,Colors:[1],FadeColors:[2],Flicker:1b,Trail:1b,Foo:1b}}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Explosion:{Type:4b,Colors:[1],FadeColors:[2],Flicker:1b,Trail:1b,Foo:1b}}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Explosion:{Type:4b,Colors:[1],FadeColors:[2],Flicker:1b,Trail:1b,Foo:1b}}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Explosion:{}}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Explosion:{}}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Explosion:{}}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Explosion:{}}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Explosion:5}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Explosion:5}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Explosion:5}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Explosion:5}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Explosion:{Type:200b,Flicker:5}}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Explosion:{Type:200b,Flicker:5}}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Explosion:{Type:200b,Flicker:5}}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Explosion:{Type:200b,Flicker:5}}}}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:401s,Count:1b,Damage:0s,tag:{Explosion:{Colors:[1]},Fireworks:{Flight:1b},Other:1b}}]}", "0"});
    e.add(new String[] {"MinecartChest", "{Items:[{Slot:0b,id:402s,Count:1b,Damage:0s,tag:{Explosion:{Colors:[1]},Fireworks:{Flight:1b},Other:1b}}]}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Explosion:{Colors:[1]},Fireworks:{Flight:1b},Other:1b}},Life:1,LifeTime:30}", "0"});
    e.add(new String[] {"FireworksRocketEntity", "{FireworksItem:{id:402s,Count:1b,Damage:0s,tag:{Explosion:{Colors:[1]},Fireworks:{Flight:1b},Other:1b}}}", "0"});
    StringBuilder out = new StringBuilder("{\"edge\":[");
    boolean first = true;
    for (String[] c : e) {
      int n = Integer.parseInt(c[2]);
      out.append(first ? "" : ",").append("[" + q(c[0]) + "," + q(c[1]) + "," + n + "," + q(run(c[0], c[1], n, 0)) + "," + q(run(c[0], c[1], n, 1)) + "," + q(run(c[0], c[1], n, 2)) + "]"); first = false;
    }
    System.out.println(out.append("]}"));
  }
}
