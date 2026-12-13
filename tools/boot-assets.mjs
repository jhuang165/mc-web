import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// A single cacheable request for the default atlas. Keep individual URLs intact
// for the pack worker, in-place resource refresh and static-host fallbacks.
export function atlasBundle(root = fileURLToPath(new URL("../public/media/1.7.10/", import.meta.url))) {
  const files = {};
  for (const dir of ["blocks", "colormap", "entity/chest"]) {
    for (const name of readdirSync(join(root, dir)).sort()) {
      if (!/\.png(\.mcmeta)?$/.test(name)) continue;
      files[dir + "/" + name] = readFileSync(join(root, dir, name), name.endsWith(".png") ? "base64" : "utf8");
    }
  }
  const source = JSON.stringify(files);
  const hash = createHash("sha256").update(source).digest("hex").slice(0, 16);
  return { fileName: "assets/atlas-" + hash + ".json", source };
}

export default function bootAssets() {
  let bundle;
  return {
    name: "boot-assets",
    apply: "build",
    config() {
      bundle = atlasBundle();
      return { define: { __BOOT_ASSETS__: JSON.stringify(bundle.fileName) } };
    },
    buildStart() { this.emitFile({ type: "asset", ...bundle }); },
  };
}
