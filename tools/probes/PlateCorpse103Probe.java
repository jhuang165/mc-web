// b103 spcopy103: pressure plates under a dying player, executed over the real World/Chunk entity lists and the original plate classes.
// amu = BlockPressurePlate (wooden: EnumMobType.everything, stone: EnumMobType.mobs), aol = BlockPressurePlateWeighted (gold 15, iron 150).
// The player is an EntityPlayerMP (mw) instance allocated without a constructor, added with Chunk.addEntity and placed by its bounding box.
// Only the plate-relevant state exists: the plate path reads class, bounding box and doesEntityNotTriggerPressurePlate, never health/deathTime.
// "dying" = isDead false (deathTime 1..19); "dead" = isDead true then World.updateEntities' own removal step Chunk.removeEntity (bytecode-read order).
import java.lang.reflect.*;
import java.util.*;

public class PlateCorpse103Probe {
  static sun.misc.Unsafe unsafe;
  static class PW extends RedstoneProbe.W {
    public List a(Class c, azt box) { return a(c, box, (sj) null); }
    public List b(sa e, azt box) { return a(e, box, (sj) null); }
  }
  static PW world() throws Exception {
    RedstoneProbe.W base = RedstoneProbe.world(1);
    PW w = (PW) unsafe.allocateInstance(PW.class);
    for (Class<?> c = RedstoneProbe.W.class; c != null; c = c.getSuperclass())
      for (Field f : c.getDeclaredFields()) {
        if (Modifier.isStatic(f.getModifiers())) continue;
        f.setAccessible(true); f.set(w, f.get(base));
      }
    return w;
  }
  static Object player(Class<?> cls, double x, double y, double z) throws Exception {
    sa e = (sa) unsafe.allocateInstance(cls);
    RedstoneProbe.field(sa.class, "s").setDouble(e, x); RedstoneProbe.field(sa.class, "t").setDouble(e, y); RedstoneProbe.field(sa.class, "u").setDouble(e, z);
    RedstoneProbe.field(sa.class, "C").set(e, azt.a(x - 0.3, y, z - 0.3, x + 0.3, y + 1.8, z + 0.3));
    return e;
  }
  static String q(String s) { return "\"" + s + "\""; }
  public static void main(String[] a) throws Exception {
    java.lang.reflect.Field uf = sun.misc.Unsafe.class.getDeclaredField("theUnsafe"); uf.setAccessible(true); unsafe = (sun.misc.Unsafe) uf.get(null); RedstoneProbe.unsafe = unsafe;
    aji.p(); adb.l();
    String[] names = {"wooden", "stone", "gold", "iron"};
    int[] ids = {72, 70, 147, 148};
    StringBuilder out = new StringBuilder("[");
    Class<?>[] kinds = {mw.class, yq.class, we.class}; String[] kindNames = {"player", "mob", "bat"};
    for (int kd = 0; kd < 3; kd++) for (int k = 0; k < 4; k++) for (int count = 1; count <= 2; count++) {
      PW w = world();
      aji plate = aji.e(ids[k]);
      for (int fx = 1; fx <= 5; fx++) for (int fz = 1; fz <= 5; fz++) w.raw(fx, 0, fz, aji.e(1), 0);
      w.raw(3, 1, 3, plate, 0);
      List<sa> ps = new ArrayList<>();
      for (int i = 0; i < count; i++) { sa p = (sa) player(kinds[kd], 3.5, 1, 3.5); w.e(0, 0).a(p); ps.add(p); }
      StringBuilder row = new StringBuilder();
      row.append("{\"entity\":").append(q(kindNames[kd])).append(",\"plate\":").append(q(names[k])).append(",\"block\":").append(q(plate.getClass().getName())).append(",\"count\":").append(count);
      // Collision press (Entity.func_145775_I -> onEntityCollidedWithBlock) by the first player, then the scheduled updateTick polls.
      row.append(",\"listAll\":").append(w.b((sa) null, azt.a(3.1, 1, 3.1, 3.9, 1.25, 3.9)).size()).append(",\"listPlayers\":").append(w.a(yz.class, azt.a(3.1, 1, 3.1, 3.9, 1.25, 3.9)).size());
      plate.a((ahb) w, 3, 1, 3, ps.get(0));
      row.append(",\"pressed\":").append(w.e(3, 1, 3));
      // The player is dying (isDead false): the update tick re-polls getEntitiesWithinAABB over the chunk lists.
      plate.a((ahb) w, 3, 1, 3, new Random(1));
      row.append(",\"whileDying\":").append(w.e(3, 1, 3));
      // The last tick of the death: Entity.isDead true, then World.updateEntities removes it from the chunk list (apx.b).
      for (sa p : ps) { RedstoneProbe.field(sa.class, "K").setBoolean(p, true); w.e(0, 0).b(p); }
      plate.a((ahb) w, 3, 1, 3, new Random(1));
      row.append(",\"afterRemoval\":").append(w.e(3, 1, 3)).append("}");
      out.append(out.length() > 1 ? "," : "").append(row);
    }
    System.out.println(out.append("]"));
  }
}
