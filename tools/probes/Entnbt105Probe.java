import java.util.*;

// Batch 105 entnbt105: object-family NBT edge rows through the real 1.7.10 classes (CommandSummon on Summon86Probe's double, like Entnbt94Probe/Entnbt103Probe).
// Row: [name, tag, ticks, "sorted written compound after summon and `ticks` onUpdate calls", "same after an sg.a reload and a save", "hex of the first written compound"] ("!..." is a native failure).
public class Entnbt105Probe {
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
    String disp = "CustomDisplayTile:1b,DisplayTile:";
    String[] carts = {"MinecartRideable", "MinecartChest", "MinecartFurnace", "MinecartTNT", "MinecartHopper", "MinecartSpawner", "MinecartCommandBlock"};
    add(e, carts, "0", "{}", "{CustomDisplayTile:1b}", "{CustomDisplayTile:1b,DisplayTile:20,DisplayData:3,DisplayOffset:9}", "{CustomDisplayTile:0b,DisplayTile:20,DisplayData:3,DisplayOffset:9}", "{CustomDisplayTile:2b,DisplayTile:20}",
        "{CustomDisplayTile:256,DisplayTile:20}", "{CustomDisplayTile:1b,DisplayTile:-5,DisplayData:-1,DisplayOffset:-100}", "{CustomDisplayTile:1b,DisplayTile:4096,DisplayData:70000,DisplayOffset:2147483647}", "{CustomDisplayTile:1b,DisplayTile:0}",
        "{CustomDisplayTile:1b,DisplayTile:20s,DisplayData:3b}", "{CustomDisplayTile:1b,DisplayTile:\"20\"}", "{CustomDisplayTile:1b,DisplayTile:2.9d,DisplayData:1.5f,DisplayOffset:3.7d}", "{DisplayTile:20,DisplayData:3,DisplayOffset:9}",
        "{CustomName:\"Bob\"}", "{CustomName:\"\"}", "{CustomName:5}", "{CustomName:\"Bob\",CustomDisplayTile:1b}", "{CustomDisplayTile:1b,DisplayTile:20,DisplayData:3,DisplayOffset:9}");
    add(e, new String[] {"MinecartFurnace"}, "0", "{PushX:1.5d,PushZ:-2.5d,Fuel:100s}", "{PushX:1.5d}", "{PushZ:-2.5d,Fuel:5s}", "{Fuel:-5s}", "{Fuel:40000s}", "{Fuel:70000}", "{Fuel:3b}", "{Fuel:3.9f}", "{PushX:\"a\",Fuel:\"b\"}", "{PushX:1f,PushZ:2f}",
        "{PushX:1,PushZ:2}", "{PushX:1e300d,PushZ:-1e300d,Fuel:1s}", "{PushX:NaNd}", "{Fuel:0s,PushX:3d,PushZ:4d}");
    add(e, new String[] {"MinecartFurnace"}, "1", "{PushX:1.5d,PushZ:-2.5d,Fuel:100s}", "{Fuel:1s}", "{Fuel:0s,PushX:3d}", "{Fuel:-5s,PushX:3d}", "{Fuel:100s}", "{Fuel:100s,PushX:3d,PushZ:4d}");
    add(e, new String[] {"MinecartFurnace"}, "5", "{Fuel:100s,PushX:3d,PushZ:4d}", "{Fuel:3s}", "{Fuel:-3s}");
    add(e, new String[] {"MinecartTNT"}, "0", "{TNTFuse:80}", "{TNTFuse:0}", "{TNTFuse:-1}", "{TNTFuse:-5}", "{TNTFuse:2147483647}", "{TNTFuse:-2147483648}", "{TNTFuse:5s}", "{TNTFuse:5b}", "{TNTFuse:5.7d}", "{TNTFuse:\"7\"}", "{TNTFuse:100000L}");
    add(e, new String[] {"MinecartTNT"}, "1", "{TNTFuse:80}", "{TNTFuse:1}", "{TNTFuse:0}", "{TNTFuse:-1}", "{TNTFuse:2}");
    add(e, new String[] {"MinecartTNT"}, "3", "{TNTFuse:80}", "{TNTFuse:3}", "{TNTFuse:2}", "{TNTFuse:-1}");
    add(e, new String[] {"MinecartHopper"}, "0", "{TransferCooldown:5}", "{TransferCooldown:-1}", "{TransferCooldown:-5}", "{TransferCooldown:0}", "{TransferCooldown:2147483647}", "{TransferCooldown:5s}", "{TransferCooldown:5.5d}", "{TransferCooldown:\"3\"}",
        "{Enabled:0b}", "{Enabled:1b}", "{Enabled:2b}", "{Enabled:256}", "{Enabled:0b,TransferCooldown:3}", "{Items:[{Slot:0b,id:1s,Count:3b,Damage:0s}]}", "{Items:[{Slot:4b,id:1s,Count:3b,Damage:0s}]}", "{Items:[{Slot:5b,id:1s,Count:3b,Damage:0s}]}",
        "{Items:[{Slot:-1b,id:1s,Count:3b,Damage:0s}]}", "{Items:[{Slot:0b,id:1s,Count:100b,Damage:0s}]}", "{Items:[{Slot:0b,id:1s,Count:0b,Damage:0s}]}", "{Items:[{Slot:0b,id:1s,Count:-3b,Damage:-1s}]}", "{Items:[{Slot:0b,id:0s,Count:1b,Damage:0s}]}",
        "{Items:[{Slot:0b,id:1s,Count:1b,Damage:0s},{Slot:0b,id:2s,Count:1b,Damage:0s}]}");
    add(e, new String[] {"MinecartHopper"}, "1", "{TransferCooldown:5}", "{TransferCooldown:1}", "{TransferCooldown:0}", "{TransferCooldown:-1}", "{Enabled:0b,TransferCooldown:3}");
    add(e, new String[] {"MinecartChest"}, "0", "{Items:[{Slot:0b,id:1s,Count:3b,Damage:0s}]}", "{Items:[{Slot:26b,id:1s,Count:3b,Damage:0s}]}", "{Items:[{Slot:27b,id:1s,Count:3b,Damage:0s}]}", "{Items:[{Slot:-1b,id:1s,Count:3b,Damage:0s}]}",
        "{Items:[{Slot:0b,id:1s,Count:100b,Damage:0s}]}", "{Items:[{Slot:0b,id:1s,Count:0b,Damage:0s}]}", "{Items:[{Slot:0b,id:1s,Count:-3b,Damage:-1s}]}", "{Items:[{Slot:0b,id:1s,Count:1b,Damage:0s},{Slot:0b,id:2s,Count:1b,Damage:0s}]}",
        "{Items:[{id:1s,Count:3b,Damage:0s}]}", "{Items:{}}", "{Items:5}", "{Items:[]}", "{Items:[{Slot:0b,id:99999s,Count:1b,Damage:0s}]}");
    add(e, new String[] {"MinecartSpawner"}, "0", "{SpawnData:{id:\"Zombie\"},EntityId:\"Pig\"}", "{EntityId:\"Pig\"}", "{EntityId:\"Pig\",Delay:5s}", "{EntityId:\"Pig\",Delay:-1s}", "{EntityId:\"Pig\",Delay:-5s}", "{EntityId:\"Pig\",Delay:40000}", "{EntityId:\"Pig\",MinSpawnDelay:1s,MaxSpawnDelay:2s}",
        "{EntityId:\"Pig\",MinSpawnDelay:-5s,MaxSpawnDelay:-6s}", "{EntityId:\"Pig\",MinSpawnDelay:0s,MaxSpawnDelay:0s}", "{EntityId:\"Pig\",SpawnCount:0s}", "{EntityId:\"Pig\",SpawnCount:-3s}", "{EntityId:\"Pig\",SpawnCount:70000}", "{EntityId:\"Pig\",MaxNearbyEntities:-1s,RequiredPlayerRange:-4s,SpawnRange:0s}",
        "{EntityId:\"Pig\",MaxNearbyEntities:3b,RequiredPlayerRange:7b,SpawnRange:9b}", "{EntityId:\"NoSuchMob\"}", "{EntityId:\"\"}", "{EntityId:5}", "{SpawnPotentials:[{Type:\"Cow\",Weight:3}],EntityId:\"Pig\"}", "{SpawnPotentials:[{Type:\"Cow\",Weight:3,Properties:{Health:2s}}]}",
        "{SpawnPotentials:[{Type:\"Cow\",Weight:0}]}", "{SpawnPotentials:[{Type:\"Cow\",Weight:-3}]}", "{SpawnPotentials:[{Type:\"Cow\"}]}", "{SpawnPotentials:[{Weight:3}]}", "{SpawnPotentials:[]}", "{SpawnData:{id:\"Zombie\",Health:3s}}", "{SpawnData:{}}", "{SpawnData:5}", "{SpawnData:{id:\"Zombie\"},EntityId:\"Pig\",SpawnPotentials:[{Type:\"Cow\",Weight:1}]}");
    add(e, new String[] {"MinecartSpawner"}, "1", "{EntityId:\"Pig\",Delay:5s}", "{EntityId:\"Pig\",Delay:1s}", "{EntityId:\"Pig\",Delay:-1s}", "{EntityId:\"Pig\",Delay:0s}");
    add(e, new String[] {"MinecartCommandBlock"}, "0", "{Command:\"say hi\",LastOutput:\"out\"}", "{Command:\"say hi\"}", "{LastOutput:\"out\"}", "{Command:\"\"}", "{Command:5}", "{Command:\"x\",SuccessCount:7}", "{Command:\"x\",TrackOutput:0b}", "{Command:\"x\",TrackOutput:1b,LastOutput:\"o\"}",
        "{Command:\"x\",CustomName:\"N\"}", "{Command:\"say é§\"}", "{Command:\"x\",LastOutput:\"\"}", "{LastOutput:5}", "{TrackOutput:0b,LastOutput:\"y\"}");
    add(e, new String[] {"MinecartCommandBlock"}, "1", "{Command:\"say hi\",LastOutput:\"out\"}", "{Command:\"x\",TrackOutput:0b,LastOutput:\"o\"}");
    add(e, new String[] {"FallingSand"}, "0", "{TileID:12,Data:1b,Time:5b}", "{Tile:12b,Data:1b,Time:5b}", "{Tile:12b,TileID:13}", "{TileID:0}", "{TileID:-1}", "{TileID:4096}", "{TileID:100000}", "{TileID:12s}", "{TileID:12b}", "{TileID:12.9d}", "{TileID:\"12\"}", "{Tile:300b}",
        "{Tile:-4b}", "{Tile:12s}", "{TileID:12,Data:-1b}", "{TileID:12,Data:16b}", "{TileID:12,Data:255b}", "{TileID:12,Data:300}", "{TileID:12,Data:5s}", "{TileID:12,Time:0b}", "{TileID:12,Time:-5b}", "{TileID:12,Time:-1b}", "{TileID:12,Time:127b}", "{TileID:12,Time:300}", "{TileID:12,Time:200s}",
        "{TileID:12,DropItem:0b}", "{TileID:12,DropItem:1b}", "{TileID:12,DropItem:2b}", "{TileID:12,DropItem:256}", "{TileID:12,HurtEntities:1b}", "{TileID:12,HurtEntities:0b}", "{TileID:12,HurtEntities:2b}", "{TileID:12,HurtEntities:256}",
        "{TileID:12,FallHurtMax:5}", "{TileID:12,FallHurtMax:-5}", "{TileID:12,FallHurtMax:0}", "{TileID:12,FallHurtMax:2147483647}", "{TileID:12,FallHurtMax:5s}", "{TileID:12,FallHurtMax:5.5d}", "{TileID:12,FallHurtAmount:2.5f}", "{TileID:12,FallHurtAmount:-2.5f}",
        "{TileID:12,FallHurtAmount:0f}", "{TileID:12,FallHurtAmount:3}", "{TileID:12,FallHurtAmount:3.5d}", "{TileID:12,FallHurtAmount:1e40d}", "{TileID:12,FallHurtAmount:NaNf}", "{TileID:12,FallHurtMax:7,FallHurtAmount:3f,HurtEntities:1b}", "{TileID:12,HurtEntities:1b}", "{TileID:12,FallHurtAmount:3f}",
        "{TileID:12,TileEntityData:{id:\"Chest\",x:0,y:0,z:0}}", "{TileID:54,TileEntityData:{id:\"Chest\",x:0,y:0,z:0,Items:[]}}", "{TileID:54,TileEntityData:{id:\"Chest\",Items:[{Slot:0b,id:1s,Count:1b,Damage:0s}]}}", "{TileID:12,TileEntityData:{}}", "{TileID:12,TileEntityData:5}", "{TileID:12,TileEntityData:{a:1b}}",
        "{TileID:145,Data:2b,Time:5b}", "{TileID:116,Data:2b}", "{TileID:50,Data:1b}", "{TileID:12,Time:5b,DropItem:0b,HurtEntities:1b,FallHurtMax:9,FallHurtAmount:0.5f,TileEntityData:{x:1}}");
    add(e, new String[] {"FallingSand"}, "1", "{TileID:12,Time:5b}", "{TileID:12,Time:0b}", "{TileID:12,Time:-1b}", "{TileID:12,Time:127b}", "{TileID:0}", "{TileID:12,Time:1b}", "{TileID:12,Time:5b,HurtEntities:1b,FallHurtAmount:2f}", "{TileID:12,Time:5b,DropItem:0b}");
    add(e, new String[] {"FallingSand"}, "3", "{TileID:12,Time:5b}", "{TileID:12,Time:1b}", "{TileID:12,Time:-1b}", "{TileID:12,Time:127b}", "{TileID:0}");
    add(e, new String[] {"PrimedTnt"}, "0", "{Fuse:80b}", "{Fuse:0b}", "{Fuse:-1b}", "{Fuse:-128b}", "{Fuse:127b}", "{Fuse:200}", "{Fuse:255}", "{Fuse:256}", "{Fuse:-129}", "{Fuse:100000}", "{Fuse:5s}", "{Fuse:5.7d}", "{Fuse:\"5\"}", "{Fuse:1L}", "{}", "{Fuse:80b,Motion:[0.0d,0.0d,0.0d]}");
    add(e, new String[] {"PrimedTnt"}, "1", "{Fuse:80b}", "{Fuse:1b}", "{Fuse:0b}", "{Fuse:-1b}", "{Fuse:2b}", "{Fuse:-128b}", "{Fuse:127b}", "{Fuse:200}", "{Fuse:256}");
    add(e, new String[] {"PrimedTnt"}, "3", "{Fuse:80b}", "{Fuse:3b}", "{Fuse:2b}", "{Fuse:-1b}", "{Fuse:-128b}");
    add(e, new String[] {"FireworksRocketEntity"}, "0", "{Life:5,LifeTime:20}", "{Life:0,LifeTime:0}", "{Life:-5,LifeTime:-9}", "{Life:2147483647,LifeTime:2147483647}", "{Life:5s,LifeTime:20s}", "{Life:5.5d,LifeTime:20.5d}", "{Life:\"5\"}", "{LifeTime:20}", "{Life:5}", "{}",
        "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:2b,Explosions:[{Type:1b,Flicker:1b,Trail:1b,Colors:[16711680],FadeColors:[255]}]}}},Life:1,LifeTime:30}", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:5b}}}}", "{FireworksItem:{id:401s,Count:1b,Damage:0s}}",
        "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:-1b}}},Life:3}", "{FireworksItem:{id:1s,Count:1b,Damage:0s}}", "{FireworksItem:{id:401s,Count:0b,Damage:0s}}", "{FireworksItem:{id:401s,Count:9b,Damage:0s,tag:{Fireworks:{Flight:1b}}}}", "{FireworksItem:{}}", "{FireworksItem:5}",
        "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:200b}}}}", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:3b,Explosions:[]}}}}", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Explosions:[{Type:9b}]}}}}");
    add(e, new String[] {"FireworksRocketEntity"}, "1", "{Life:5,LifeTime:20}", "{Life:0,LifeTime:0}", "{Life:-5,LifeTime:-9}", "{Life:19,LifeTime:20}", "{Life:20,LifeTime:20}", "{FireworksItem:{id:401s,Count:1b,Damage:0s,tag:{Fireworks:{Flight:1b}}}}", "{}");
    add(e, new String[] {"FireworksRocketEntity"}, "3", "{Life:5,LifeTime:20}", "{Life:0,LifeTime:2}", "{Life:0,LifeTime:3}", "{}");
    add(e, new String[] {"EnderCrystal"}, "0", "{}", "{Health:0s}", "{Health:5s}", "{Health:-5s}", "{Health:5}", "{HealF:3f}", "{DeathTime:9s}", "{Invulnerable:1b}", "{Fire:100s}", "{Air:5s}", "{Pos:[0.5d,64.0d,0.5d]}", "{Rotation:[40f,10f]}", "{Motion:[1d,2d,3d]}", "{BeamTarget:1}", "{ShowBottom:0b}", "{ShowBottom:1b}");
    add(e, new String[] {"EnderCrystal"}, "1", "{}", "{Health:0s}", "{Health:5s}");
    add(e, new String[] {"EnderCrystal"}, "5", "{}", "{Health:0s}");
    StringBuilder out = new StringBuilder("{\"edge\":[");
    boolean first = true;
    for (String[] c : e) {
      int n = Integer.parseInt(c[2]);
      out.append(first ? "" : ",").append("[" + q(c[0]) + "," + q(c[1]) + "," + n + "," + q(run(c[0], c[1], n, 0)) + "," + q(run(c[0], c[1], n, 1)) + "," + q(run(c[0], c[1], n, 2)) + "]"); first = false;
    }
    System.out.println(out.append("]}"));
  }
}
