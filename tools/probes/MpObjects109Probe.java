import java.lang.invoke.*;
import java.util.*;

// Batch 109 (mpobjects109): the order in which the REAL World.updateEntities (ahb.h, unchanged) calls onUpdate on mobs, boats, minecarts and riders. The world double is SavedOrderProbe.SW
// (a map-backed World with real chunks); entities are added with the real ahb.d (spawnEntityInWorld, through findSpecial as SavedOrderProbe.scenario3 does) so each joins loadedEntityList
// at the end and is filed in its chunk. The instrumented classes only subclass the real EntityCow (wh), EntityBoat (xi) and EntityMinecartEmpty (xs) and log from h() (onUpdate), then
// call super.h(); AI is switched off as EntityListProbe's cow does. `mw` is an allocated EntityPlayerMP shell that logs from h() only.
// Output: one JSON line per scenario: the per-tick list of onUpdate calls in the order ahb.h made them.
public class MpObjects109Probe {
  static List<String> log = new ArrayList<>();
  static class Cow extends wh { String n; Cow(ahb w, String n) { super(w); this.n = n; } protected void bn() {} public void h() { log.add(n); super.h(); } }
  static class Boat extends xi { String n; Boat(ahb w, String n) { super(w, 0.5, 70, 0.5); this.n = n; } public void h() { log.add(n); super.h(); } }
  static class Cart extends xs { String n; Cart(ahb w, String n) { super(w, 0.5, 70, 0.5); this.n = n; } public void h() { log.add(n); super.h(); } }
  static class Pl extends mw { String n; Pl() { super(null, null, null, null); } public void h() { log.add(n); } public void ab() { log.add(n + ".ab"); } /* yz.ab (EntityPlayer.updateRidden) needs a full player; the dispatch to ab() is what ahb.a decides */ }

  static MethodHandle spawn;
  static sa make(SavedOrderProbe.SW w, String spec, int idx) throws Exception {
    String[] s = spec.split(":"); String kind = s[0], n = s[1];
    sa e;
    switch (kind) {
      case "cow": e = new Cow(w, n); break;
      case "boat": e = new Boat(w, n); break;
      case "cart": e = new Cart(w, n); PlayerStepProbe.field(sa.class, "c").setInt(e, 1); break;
      case "player": { Pl p = (Pl) PlantProbe.unsafe.allocateInstance(Pl.class); p.n = n; p.o = w; PlayerStepProbe.field(sa.class, "C").set(p, azt.a(0.0, 0.0, 0.0, 0.0, 0.0, 0.0)); EntityListProbe.Ej ej = (EntityListProbe.Ej) PlantProbe.unsafe.allocateInstance(EntityListProbe.Ej.class); EntityListProbe.Nh nh = (EntityListProbe.Nh) PlantProbe.unsafe.allocateInstance(EntityListProbe.Nh.class); nh.ej = ej; nh.b = p; p.a = nh; { te dw = new te(p); dw.a(0, Byte.valueOf((byte) 0)); PlayerStepProbe.field(sa.class, "af").set(p, dw); } /* data watcher: Entity.isSneaking reads flag 0 */ /* mountEntity sends S1B through the connection: a sink */ e = p; break; }
      default: throw new RuntimeException(kind);
    }
    if (!kind.equals("player")) PlayerStepProbe.field(sa.class, "Z").set(e, new Random(7));
    e.b(1.5 + 2.0 * idx, 70, 8.5); // setPosition: inside chunk (0, 0), apart
    return e;
  }
  // specs: "kind:name[:rides=name][:join=tick]"; the entity is spawned (ahb.d, appended) at the start of its join tick
  static void scenario(String name, int ticks, String... specs) throws Throwable {
    SavedOrderProbe.SW w = SavedOrderProbe.world();
    MobMoveProbe.field(ahb.class, "e").set(w, new ArrayList()); // loadedEntityList
    MobMoveProbe.field(ahb.class, "f").set(w, new ArrayList()); // unloadedEntityList
    MobMoveProbe.field(ahb.class, "g").set(w, new ArrayList()); // loadedTileEntityList
    MobMoveProbe.field(ahb.class, "b").set(w, new ArrayList()); // tileEntitiesToUnload
    MobMoveProbe.field(ahb.class, "a").set(w, new ArrayList()); // addedTileEntityList
    MobMoveProbe.field(ahb.class, "i").set(w, new ArrayList()); // weatherEffects
    apx ch = new apx(w, 0, 0); w.chunkMap.put(SavedOrderProbe.SW.key(0, 0), ch);
    Map<String, sa> by = new LinkedHashMap<>(); int[] join = new int[specs.length]; String[] ride = new String[specs.length]; sa[] ents = new sa[specs.length];
    for (int i = 0; i < specs.length; i++) {
      String[] s = specs[i].split(":");
      ents[i] = make(w, specs[i], i); by.put(s[1], ents[i]);
      for (int k = 2; k < s.length; k++) { if (s[k].startsWith("join=")) join[i] = Integer.parseInt(s[k].substring(5)); if (s[k].startsWith("rides=")) ride[i] = s[k].substring(6); }
    }
    MethodHandle sp = spawn;
    List<String> rows = new ArrayList<>();
    for (int t = 0; t < ticks; t++) {
      for (int i = 0; i < specs.length; i++) if (join[i] == t) { ents[i].n = true; sp.invoke(w, ents[i]); ents[i].n = false; if (ride[i] != null) ents[i].a(by.get(ride[i])); }
      log.clear();
      w.h(); // World.updateEntities, unchanged
      rows.add("[" + String.join(",", log.stream().map(x -> "\"" + x + "\"").toArray(String[]::new)) + "]");
    }
    System.out.println("{\"case\":\"mpobjects109-order\",\"name\":\"" + name + "\",\"specs\":" + Arrays.toString(Arrays.stream(specs).map(x -> "\"" + x + "\"").toArray()) + ",\"ticks\":[" + String.join(",", rows) + "]}");
  }
  public static void main(String[] args) throws Throwable {
    aji.p(); adb.l();
    PlantProbe.unsafe = MobMoveProbe.unsafe();
    spawn = MethodHandles.privateLookupIn(XpOrbProbe.XW.class, MethodHandles.lookup()).findSpecial(ahb.class, "d", MethodType.methodType(boolean.class, sa.class), XpOrbProbe.XW.class);
    scenario("mixed-join-order", 2, "cow:A", "boat:B", "cart:C", "cow:D", "boat:E", "cart:F");
    scenario("cart-before-boat", 2, "cart:C", "boat:B", "cart:D");
    scenario("late-joins", 4, "cow:A", "boat:B", "cart:C:join=1", "cow:D:join=2", "boat:E:join=2", "cow:F:join=3");
    scenario("rider-before-boat", 2, "cow:R:rides=B", "cow:X", "boat:B");
    scenario("rider-after-boat", 2, "boat:B", "cow:R:rides=B", "cow:X");
    scenario("rider-before-cart", 2, "cow:R:rides=C", "cow:X", "cart:C", "cow:Y");
    scenario("rider-two-boats", 2, "cow:R:rides=B", "boat:B", "boat:E", "cow:S:rides=E", "cow:X");
    scenario("player-rides-boat", 2, "player:P:rides=B", "cow:X", "boat:B", "cow:Y");
    scenario("player-rides-cow", 2, "player:P:rides=M", "cow:X", "cow:M", "cow:Y");
  }
}
