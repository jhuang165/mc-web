// Vite supplies the content-hashed filename only in production builds.
export async function bootAssets(url = typeof __BOOT_ASSETS__ === "undefined" ? null : import.meta.env.BASE_URL + __BOOT_ASSETS__) {
  if (!url) return null;
  try {
    const response = await fetch(url);
    if (response.ok) return await response.json();
  } catch { /* Missing or malformed bundle. The normal per-file loader can recover. */ }
  return null;
}
