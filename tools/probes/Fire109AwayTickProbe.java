import java.lang.reflect.*;
import java.util.*;

// Batch 109 fire109: the REAL WorldServer.func_147456_g (mt.g) on an instance built with Unsafe.allocateInstance (no constructor) whose
// playerEntities (ahb.h) is empty, as the Overworld is while the only player is in the Nether or End. F (activeChunkSet) is pre-filled with
// stale chunks; mt.g calls ahb.C (clear, then add the square around each player) and then loops F. s (the world Random) counts its draws.
public class Fire109AwayTickProbe {
  static class Counting extends Random { int draws; protected int next(int b) { draws++; return super.next(b); } }
  static Field field(Class<?> c, String n) throws Exception { Field f = c.getDeclaredField(n); f.setAccessible(true); return f; }
  public static void main(String[] a) throws Exception {
    Field uf = sun.misc.Unsafe.class.getDeclaredField("theUnsafe"); uf.setAccessible(true);
    sun.misc.Unsafe u = (sun.misc.Unsafe) uf.get(null);
    mt w = (mt) u.allocateInstance(mt.class);
    Counting r = new Counting();
    Set<agu> set = new HashSet<>(); for (int i = 0; i < 5; i++) set.add(new agu(i, i));
    field(ahb.class, "h").set(w, new ArrayList<>());
    field(ahb.class, "F").set(w, set);
    field(ahb.class, "s").set(w, r);
    field(ahb.class, "C").set(w, new qi());
    int before = set.size();
    Method g = mt.class.getDeclaredMethod("g"); g.setAccessible(true);
    g.invoke(w);
    System.out.println("{\"players\":0,\"activeSetBefore\":" + before + ",\"activeSetAfter\":" + set.size() + ",\"randomDraws\":" + r.draws + "}");
  }
}
