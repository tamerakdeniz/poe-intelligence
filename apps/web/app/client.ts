import { get, set } from "idb-keyval";
export async function post(op: string, data: object = {}) {
  const r = await fetch("/api/workspace", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, ...data }),
  });
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => null))?.error ||
        "İstek reddedildi • " + r.status,
    );
  return r;
}
export async function query<T>(
  params: Record<string, string>,
  owner = "",
  fallback = false,
): Promise<{ value: T; stale: boolean }> {
  const url = "/api/workspace?" + new URLSearchParams(params);
  const key = owner + url;
  try {
    const r = await fetch(url);
    if (r.status === 403) return Promise.reject(Error("Erişim izni yok"));
    if (r.status === 401) return Promise.reject(Error("Giriş gerekli"));
    if (r.status === 503 && params.view === "init") {
      const session = await r.json();
      if (session?.owner) {
        const cached = await get("init:" + session.owner);
        if (cached) return { value: cached as T, stale: true };
      }
    }
    if (!r.ok) throw Error("Veri alınamadı");
    const value = await r.json();
    if (params.view === "init")
      await set("init:" + value.owner, value).catch(() => {});
    if (fallback) await set(key, value).catch(() => {});
    return { value, stale: false };
  } catch (e) {
    const value = fallback ? await get(key) : undefined;
    if (value !== undefined) return { value, stale: true };
    throw e;
  }
}
