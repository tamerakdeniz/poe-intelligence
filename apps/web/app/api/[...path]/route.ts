import { database } from "../../../lib/db";
import { json, bearer, rate } from "../../../lib/access";
import { read } from "../../../lib/read";
import { characters as c, snapshots as s } from "../../../lib/schema";
import { eq, and, desc } from "drizzle-orm";
import type { Summary } from "../../../lib/analysis";
export async function GET(r: Request) {
  const url = new URL(r.url),
    [, , version, resource, id, part] = url.pathname.split("/");
  if (url.pathname === "/api/v1/health") return json({ ok: true });
  try {
    if (
      version === "public" &&
      process.env.ENABLE_PUBLIC_SHARE === "true" &&
      /^\/api\/public\/characters\/[a-z0-9-]+\/latest$/.test(url.pathname)
    ) {
      const db = await database();
      const [row] = await db
        .select({
          name: c.name,
          league: c.league,
          summary: s.summary,
          created: s.created,
        })
        .from(c)
        .innerJoin(s, and(eq(c.owner, s.owner), eq(c.id, s.character)))
        .where(eq(c.share, id))
        .orderBy(desc(s.created))
        .limit(1);
      if (!row) return json(null, 404);
      const { level, className, ascendClassName, stats } =
        row.summary as Summary;
      return json({
        name: row.name,
        league: row.league,
        level,
        className,
        ascendClassName,
        life: stats.Life,
        energyShield: stats.EnergyShield,
        created: row.created,
        source: "pob_import",
      });
    }
    if (version !== "v1") return json(null, 404);
    if (!r.headers.has("authorization")) return json(null, 401);
    const db = await database();
    const action =
      resource === "characters"
        ? id
          ? part || "character"
          : "characters"
        : resource === "market"
          ? id
          : resource;
    const owner = await bearer(
      db,
      r,
      action === "stash" ? "stash" : "character",
    );
    if (!owner) return json(null, 401);
    if (!(await rate(db, owner))) return json(null, 429);
    const data = await read(db, owner, action, {
      ...Object.fromEntries(url.searchParams),
      ...(resource === "characters" && id ? { id } : {}),
    });
    return json(data, data ? 200 : 404);
  } catch {
    return json(null, 400);
  }
}
