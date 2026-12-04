import java.io.*;
import java.lang.reflect.*;
import java.util.*;

// Batch 109 (mpobjects109): the Chunk save and load of an item frame and a painting through the REAL 1.7.10 classes. The entity is created from an NBT compound (sg.a, as the chunk reader
// and /summon do), filed in a chunk (Chunk.addEntity), the chunk is written by the unchanged AnvilChunkLoader writer (aqk.a(apx, ahb, dh)), read back by aqk.a(ahb, dh) and loaded
// (apx.d = Chunk.onChunkLoad: addLoadedEntities). Row: case, the input compound, the compound written again after the load (sorted),
// the id of the class created, the direction field (ss.d), the TileX/Y/Z (ss.b/c/e) and the position after the load. World double: SavedOrderProbe.SW.
public class ChunkHang109Probe {
  static String esc(String s) { return s.replace("\\", "\\\\").replace("\"", "\\\""); }
  static String sorted(dh t) {
    TreeSet<String> ks = new TreeSet<>();
    for (Object k : t.c()) ks.add((String) k);
    StringBuilder b = new StringBuilder();
    for (String k : ks) b.append(k).append('=').append(t.a(k).toString()).append(';');
    return b.toString();
  }
  // a compound of the entity's own keys: id, then pairs name, value (Byte, Short, Integer, Float, String, dh)
  static dh tag(String id, Object... kv) {
    dh t = new dh(); t.a("id", id);
    for (int i = 0; i < kv.length; i += 2) {
      String k = (String) kv[i]; Object v = kv[i + 1];
      if (v instanceof Byte) t.a(k, (byte) (Byte) v); else if (v instanceof Short) t.a(k, (short) (Short) v); else if (v instanceof Integer) t.a(k, (int) (Integer) v);
      else if (v instanceof Float) t.a(k, (float) (Float) v); else if (v instanceof String) t.a(k, (String) v); else t.a(k, (dy) v);
    }
    return t;
  }
  static dh item(int id, int count, int damage) { dh t = new dh(); t.a("id", (short) id); t.a("Count", (byte) count); t.a("Damage", (short) damage); return t; }
  static void run(String name, dh tag, int cx, int cz) throws Throwable {
    aqk loader = new aqk(new File("unused-probe-path"));
    Method writer = aqk.class.getDeclaredMethod("a", apx.class, ahb.class, dh.class); writer.setAccessible(true);
    Method reader = aqk.class.getDeclaredMethod("a", ahb.class, dh.class); reader.setAccessible(true);
    SavedOrderProbe.SW w = SavedOrderProbe.world();
    apx chunk = new apx(w, cx, cz); w.chunkMap.put(SavedOrderProbe.SW.key(cx, cz), chunk);
    String tagText = tag.toString();
    sa e = sg.a(tag, w);
    if (e == null) { System.out.println("{\"case\":\"chunk-hang\",\"name\":\"" + name + "\",\"result\":\"null entity\"}"); return; }
    chunk.a(e);
    dh level = new dh(); writer.invoke(loader, chunk, w, level);
    SavedOrderProbe.SW w2 = SavedOrderProbe.world();
    apx back = (apx) reader.invoke(loader, w2, level);
    w2.chunkMap.put(SavedOrderProbe.SW.key(cx, cz), back);
    MobMoveProbe.field(ahb.class, "g").set(w2, new ArrayList());
    back.d();
    List<sa> l = SavedOrderProbe.loaded(w2);
    StringBuilder s = new StringBuilder("{\"case\":\"chunk-hang\",\"name\":\"" + name + "\",\"tag\":\"" + esc(tagText) + "\",\"loaded\":" + l.size());
    for (sa r : l) {
      dh t2 = new dh(); boolean ok = r.d(t2);
      s.append(",\"class\":\"").append(r.getClass().getSimpleName()).append("\",\"again\":\"").append(esc(sorted(t2))).append("\",\"pos\":[").append(r.s).append(",").append(r.t).append(",").append(r.u).append("]");
      if (r instanceof ss) { ss h = (ss) r; s.append(",\"dir\":").append(h.a).append(",\"tile\":[").append(h.b).append(",").append(h.c).append(",").append(h.d).append("]"); }
    }
    System.out.println(s.append("}"));
  }
  static dh painting(String art, int dir, int x, int y, int z) { return tag("Painting", "Motive", art, "Direction", (byte) dir, "TileX", x, "TileY", y, "TileZ", z); }
  static dh frame(int dir, dh item, Integer rot, Float chance) {
    dh t = tag("ItemFrame", "Direction", (byte) dir, "TileX", 3, "TileY", 64, "TileZ", 3);
    if (item != null) t.a("Item", item);
    if (rot != null) t.a("ItemRotation", (byte) (int) rot);
    if (chance != null) t.a("ItemDropChance", (float) chance);
    return t;
  }
  public static void main(String[] argv) throws Throwable {
    aji.p(); adb.l();
    PlantProbe.unsafe = MobMoveProbe.unsafe();
    for (int d = 0; d < 4; d++) run("painting-dir" + d, painting("Pigscene", d, 3, 64, 3), 0, 0);
    run("painting-negative-chunk", painting("Pigscene", 2, -5, 70, -20), -1, -2);
    run("painting-unknown-art", painting("Nope", 1, 3, 64, 3), 0, 0);
    run("painting-bad-direction", painting("Pigscene", 9, 3, 64, 3), 0, 0);
    run("painting-no-motive", tag("Painting", "Direction", (byte) 1, "TileX", 3, "TileY", 64, "TileZ", 3), 0, 0);
    for (int d = 0; d < 4; d++) run("frame-dir" + d, frame(d, item(276, 1, 5), d, 1.0f), 0, 0);
    run("frame-empty", frame(0, null, null, null), 0, 0);
    run("frame-rot-7", frame(1, item(1, 3, 0), 7, 0.5f), 0, 0);
    run("frame-rot-neg", frame(1, item(1, 3, 0), -1, 1.0f), 0, 0);
    run("frame-count-0", frame(1, item(1, 0, 0), 2, 1.0f), 0, 0);
    run("frame-map", frame(2, item(358, 1, 7), 0, null), 0, 0);
  }
}
