import { eq, lt, sql } from "drizzle-orm";
import { cache } from "./schema";
import { type DB, hash } from "./db";
import { append, records, type Entry } from "./store";
import { z } from "zod";
const categories = [
  "Currency",
  "SoulCores",
  "Runes",
  "UniqueWeapons",
  "UniqueArmours",
  "UniqueAccessories",
  "UniqueFlasks",
  "UniqueCharms",
  "UniqueJewels",
];
const line = z.object({
  id: z.union([z.number(), z.string()]),
  name: z.string().optional(),
  primaryValue: z.number().nullish(),
});
const item = z.object({ name: z.string(), id: z.string() });
export function prices(json: unknown, names: string[]) {
  const result = z
    .object({
      core: z
        .object({ primary: z.string(), items: z.array(item).optional() })
        .optional(),
      items: z.array(item).optional(),
      lines: z.array(line),
    })
    .parse(json);
  const meta = new Map(
    [...(result.core?.items ?? []), ...(result.items ?? [])].map((i) => [
      i.id,
      i.name,
    ]),
  );
  return result.lines.flatMap((i) => {
    const name = i.name || meta.get(String(i.id));
    return name && names.includes(name) && i.primaryValue != null
      ? [
          {
            name,
            price: i.primaryValue,
            unit: result.core?.primary ?? "primary",
          },
        ]
      : [];
  });
}
async function cached<T>(
  db: DB,
  key: string,
  path: string,
  select: (x: unknown) => T,
) {
  const now = Date.now(),
    until = new Date(now + 60000);
  const [lease] = await db
    .insert(cache)
    .values({ key, until })
    .onConflictDoUpdate({
      target: cache.key,
      set: { until },
      setWhere: lt(cache.until, new Date(now)),
    })
    .returning();
  const row =
    lease ?? (await db.select().from(cache).where(eq(cache.key, key)))[0];
  const old = row.data as { value: T; time: string } | null;
  if (!lease)
    return { result: old, stale: row.failures > 0 || !old, fresh: false };
  let delay = 43200;
  try {
    const r = await fetch("https://poe.ninja/poe2/api/economy/" + path, {
      headers: {
        "User-Agent": "PoEIntelligence/1.0 " + process.env.MARKET_CONTACT,
        ...(row.etag ? { "If-None-Match": row.etag } : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(9000),
    });
    const retry = r.headers.get("retry-after") || "0";
    delay = Math.max(
      delay,
      Number(retry) || (Date.parse(retry) - now) / 1000 || 0,
      Number(r.headers.get("cache-control")?.match(/max-age=(\d+)/)?.[1] ?? 0),
    );
    if (!r.ok && !(r.status === 304 && old)) throw Error();
    const result =
      r.status === 304
        ? old!
        : { value: select(await r.json()), time: new Date().toISOString() };
    const noStore = r.headers.get("cache-control")?.includes("no-store");
    await db
      .update(cache)
      .set({
        data: noStore ? null : result,
        etag: noStore
          ? null
          : (r.headers.get("etag") ?? (r.status === 304 ? row.etag : null)),
        failures: 0,
        until: new Date(now + delay * 1000),
      })
      .where(eq(cache.key, key));
    return { result, stale: false, fresh: r.status !== 304 };
  } catch {
    await db
      .update(cache)
      .set({
        failures: sql`${cache.failures}+1`,
        until: new Date(
          now + 1000 * Math.max(delay, 43200 * 2 ** Math.min(row.failures, 4)),
        ),
      })
      .where(eq(cache.key, key));
    return { result: old, stale: true, fresh: false };
  }
}
export async function refresh(
  db: DB,
  owner: string,
  id: string,
  league: string,
) {
  if (
    process.env.ENABLE_MARKET_WATCHLIST !== "true" ||
    !process.env.MARKET_CONTACT
  )
    throw Error("Piyasa kapalı");
  const seen = new Set<string>();
  const watches = (await records(db, owner, id, "watch"))
    .map((r) => r.data as Entry)
    .filter((w) => {
      const key = JSON.stringify([w.category, w.name]);
      if (seen.has(key)) return false;
      seen.add(key);
      return w.status !== "Paused";
    });
  if (!watches.length) return "Takip listesi boş";
  const leagues = await cached(db, "leagues", "leagues", (j) =>
    z.array(z.object({ id: z.string() })).parse(j),
  );
  if (!leagues.result?.value.some((x) => x.id === league))
    return (
      "Lig bulunamadı veya kaynak kapalı. " +
      (leagues.result?.value.map((l) => l.id).join(", ") ?? "")
    );
  let count = 0,
    stale = false;
  for (const category of categories) {
    const targets = watches.filter((w) => w.category === category);
    if (!targets.length) continue;
    const path =
      (category.startsWith("Unique")
        ? "stash/current/item"
        : "exchange/current") +
      "/overview?" +
      new URLSearchParams({ league, type: category });
    const response = await cached(db, hash([owner, id, path]), path, (j) =>
      prices(
        j,
        targets.map((w) => w.name),
      ),
    );
    stale ||= response.stale;
    if (!response.fresh || !response.result) continue;
    const entries: Entry[] = response.result.value.map((p) => ({
      ...p,
      kind: "price",
      source: "poe_ninja_economy",
      category,
      note: response.result!.time,
    }));
    for (const entry of [...entries])
      if (
        targets.some(
          (t) =>
            t.name === entry.name &&
            t.price != null &&
            entry.price! <= t.price &&
            (!t.unit || t.unit === entry.unit),
        )
      )
        entries.push({ ...entry, kind: "alert" });
    if (entries.length) await append(db, owner, id, entries);
    count += entries.length;
  }
  return stale
    ? "Kaynak erişilemedi. Önceki veriler gösteriliyor."
    : count + " yeni kayıt • 12 saat önbellek";
}
