// b107 path107: a villager walks a path through a closed (or open) wooden door, every door facing x hinge x approach side x wall axis,
// executed on the unchanged 1.7.10 classes (EntityVillager yv with EntityAIOpenDoor uy, BlockDoor akn, PathFinder ayg) on the VillagerProbe world double.
// Records per tick: position, onGround and the door's lower metadata. Reuses VillagerProbe's world and helpers (default-package statics).
import java.lang.reflect.*;
import java.util.*;

public class Path107Probe {
  public static void main(String[] args) throws Exception {
    aji.p();
    adb.l();
    sun.misc.Unsafe u = MobMoveProbe.unsafe();
    VillagerProbe.World world = (VillagerProbe.World) u.allocateInstance(VillagerProbe.World.class);
    MobMoveProbe.set(world, "s", new Random(2));
    MobMoveProbe.set(world, "C", new qi());
    for (Field f : ahb.class.getDeclaredFields())
      if (f.getType() == List.class && !java.lang.reflect.Modifier.isStatic(f.getModifiers())) { f.setAccessible(true); f.set(world, new ArrayList()); }
    MobMoveProbe.set(world, "t", u.allocateInstance(aqq.class));
    MobMoveProbe.set(world, "A", new wc(world));
    for (int axis = 0; axis < 2; axis++) for (int facing = 0; facing < 4; facing++) for (int hinge = 0; hinge < 2; hinge++) for (int dir = 0; dir < 2; dir++) for (int open = 0; open < 2; open++) {
      VillagerProbe.reset();
      // axis 0: wall along z at x = 66, door (66, 0|1, 64), walker moves along x. axis 1: wall along x at z = 66, door (64, 0|1, 66), walker moves along z.
      int dx = axis == 0 ? 66 : 64, dz = axis == 0 ? 64 : 66;
      for (int t = 56; t <= 72; t++) for (int y = 0; y <= 3; y++) VillagerProbe.World.cells.put(VillagerProbe.key(axis == 0 ? 66 : t, y, axis == 0 ? t : 66), new int[] {1, 0});
      VillagerProbe.World.cells.put(VillagerProbe.key(dx, 0, dz), new int[] {64, facing | (open == 1 ? 4 : 0)});
      VillagerProbe.World.cells.put(VillagerProbe.key(dx, 1, dz), new int[] {64, 8 | hinge});
      double from = dir == 0 ? 62.5 : 69.5, to = dir == 0 ? 69.5 : 62.5;
      double sx = axis == 0 ? from : 64.5, sz = axis == 0 ? 64.5 : from, gx = axis == 0 ? to : 64.5, gz = axis == 0 ? 64.5 : to;
      yv e = VillagerProbe.villager(world, 1, sx, sz, 4);
      StringBuilder out = new StringBuilder(), doors = new StringBuilder();
      int lead = 0;
      while (!MobMoveProbe.b(e, "D")) { VillagerProbe.tick(e); lead++; row(out, doors, e, dx, dz); }
      boolean ok = e.m().a(gx, 0.0, gz, 0.6);
      for (int i = lead; i < 120; i++) { VillagerProbe.tick(e); row(out, doors, e, dx, dz); }
      System.out.println("{\"case\":\"door107\",\"axis\":" + axis + ",\"facing\":" + facing + ",\"hinge\":" + hinge + ",\"dir\":" + dir + ",\"open\":" + open
        + ",\"start\":[" + sx + "," + sz + "],\"goal\":[" + gx + "," + gz + "],\"door\":[" + dx + "," + dz + "],\"lead\":" + lead + ",\"pathFound\":" + ok
        + ",\"upperMeta\":" + VillagerProbe.World.cell(dx, 1, dz)[1] + ",\"doorMeta\":[" + doors + "],\"aux\":" + VillagerProbe.strings(VillagerProbe.World.aux)
        + ",\"sounds\":" + VillagerProbe.strings(VillagerProbe.World.sounds) + ",\"ticks\":[" + out + "]}");
    }
    blocks(world);
  }
  // Rails and trapdoors: a villager walks along x across one block (or a row of them, z 60..68) at (66, 0, 64), [original id, metadata] pairs.
  static final int[][] BLOCKS = {{66, 0}, {66, 1}, {66, 6}, {27, 0}, {27, 8}, {28, 0}, {157, 0}, {96, 0}, {96, 1}, {96, 4}, {96, 5}, {96, 8}, {96, 12}, {50, 0}};
  static void blocks(VillagerProbe.World world) throws Exception {
    for (int[] b : BLOCKS) for (int dir = 0; dir < 2; dir++) for (int wide = 0; wide < 2; wide++) {
      VillagerProbe.reset();
      for (int z = wide == 1 ? 60 : 64; z <= (wide == 1 ? 68 : 64); z++) VillagerProbe.World.cells.put(VillagerProbe.key(66, 0, z), new int[] {b[0], b[1]});
      double sx = dir == 0 ? 62.5 : 69.5, gx = dir == 0 ? 69.5 : 62.5;
      yv e = VillagerProbe.villager(world, 1, sx, 64.5, 4);
      StringBuilder out = new StringBuilder(), doors = new StringBuilder();
      int lead = 0;
      while (!MobMoveProbe.b(e, "D")) { VillagerProbe.tick(e); lead++; row(out, doors, e, 66, 64); }
      boolean ok = e.m().a(gx, 0.0, 64.5, 0.6);
      for (int i = lead; i < 120; i++) { VillagerProbe.tick(e); row(out, doors, e, 66, 64); }
      System.out.println("{\"case\":\"block107\",\"id\":" + b[0] + ",\"meta\":" + b[1] + ",\"dir\":" + dir + ",\"wide\":" + wide + ",\"start\":" + sx + ",\"goal\":" + gx
        + ",\"lead\":" + lead + ",\"pathFound\":" + ok + ",\"ticks\":[" + out + "]}");
    }
  }
  static void row(StringBuilder out, StringBuilder doors, yv e, int dx, int dz) throws Exception {
    if (out.length() > 0) { out.append(","); doors.append(","); }
    out.append("[").append(VillagerProbe.d(e, "s")).append(",").append(VillagerProbe.d(e, "t")).append(",").append(VillagerProbe.d(e, "u")).append("]");
    doors.append(VillagerProbe.World.cell(dx, 0, dz)[1]);
  }
}
