import io.netty.buffer.Unpooled;
import java.lang.reflect.Field;

// Batch 109 console109 evidence on the unchanged 1.7.10 classes (no class is patched or shipped): the bytes of each entity packet whose first field is the entity id, written by the real
// packet's b(et) with the id field set by reflection (the other fields keep their defaults, so the numbers are the packet's base row plus the id's own width).
//   fw S0EPacketSpawnObject, fz S0FPacketSpawnMob, ga S10PacketSpawnPainting, fx S11PacketSpawnExperienceOrb, gc S0BPacketAnimation: the id goes through et.b(int) (a VarInt);
//   hy S12PacketEntityVelocity, hw S1CPacketEntityMetadata, hx S1BPacketAttachEntity, hz S04PacketEntityEquipment, in S1DPacketEntityEffect, il S20PacketEntityProperties,
//   gt S19PacketEntityStatus (hq): the id goes through writeInt (4 bytes whatever the id).
public class Console109Probe {
  static int size(Object packet, int id) throws Exception {
    Field f = packet.getClass().getDeclaredField("a");
    f.setAccessible(true);
    f.setInt(packet, id);
    if (packet instanceof ga) { Field t = ga.class.getDeclaredField("f"); t.setAccessible(true); t.set(packet, ""); } // the empty-title painting (C[16])
    if (packet instanceof fz) { Field w = fz.class.getDeclaredField("l"); w.setAccessible(true); w.set(packet, new te(null)); } // an empty DataWatcher (its list is the 127 end byte)
    et buf = new et(Unpooled.buffer());
    packet.getClass().getMethod("b", et.class).invoke(packet, buf);
    return buf.readableBytes() + 1 - 1; // the packet body; the frame adds the packet id VarInt (1 byte for every 1.7.10 id)
  }
  public static void main(String[] args) throws Exception {
    int[] ids = { 0, 1, 127, 128, 16383, 16384, 2097151, 2097152, 268435455, 268435456, Integer.MAX_VALUE };
    Object[][] kinds = { { "S0E", fw.class }, { "S0F", fz.class }, { "S10", ga.class }, { "S11", fx.class }, { "S0B", gc.class }, { "S12", hy.class }, { "S1C", hw.class }, { "S1B", hx.class }, { "S04", hz.class }, { "S1D", in.class } };
    for (Object[] k : kinds) {
      StringBuilder sb = new StringBuilder("{\"packet\":\"" + k[0] + "\",\"class\":\"" + ((Class<?>) k[1]).getName() + "\",\"bodies\":{");
      for (int i = 0; i < ids.length; i++) {
        Object p = ((Class<?>) k[1]).getConstructor().newInstance();
        String r;
        try { r = String.valueOf(size(p, ids[i])); } catch (Throwable t) { r = "\"" + (t.getCause() != null ? t.getCause() : t).getClass().getSimpleName() + "\""; }
        sb.append(i > 0 ? "," : "").append("\"").append(ids[i]).append("\":").append(r);
      }
      System.out.println(sb.append("}}"));
    }
  }
}
