import { and, eq } from "drizzle-orm";
import { json } from "../../../lib/access";
import { database } from "../../../lib/db";
import { characters as c, events as e } from "../../../lib/schema";
import { allowed } from "../../../lib/auth";
import { refresh } from "../../../lib/market";
export async function GET(r: Request) {
  if (
    process.env.ENABLE_SCHEDULES !== "true" ||
    process.env.ENABLE_MARKET_WATCHLIST !== "true" ||
    !process.env.CRON_SECRET
  )
    return json(null, 404);
  if (r.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET)
    return json(null, 401);
  const db = await database();
  const rows = await db
    .selectDistinct({ id: c.id, owner: c.owner, league: c.league })
    .from(c)
    .innerJoin(e, and(eq(e.character, c.id), eq(e.owner, c.owner)))
    .where(eq(e.kind, "watch"));
  let checked = 0;
  for (const x of rows)
    if (allowed(x.owner)) {
      await refresh(db, x.owner, x.id, x.league);
      checked++;
    }
  return json({ checked });
}
