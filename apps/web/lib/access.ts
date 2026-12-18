import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { limits, tokens } from "./schema";
import { hash, type DB } from "./db";
import { membership } from "./members";
import { allowed } from "./auth";
export const headers = {
  "Cache-Control": "private, no-store",
  Vary: "Cookie, Authorization",
};
export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers });
export async function rate(db: DB, key: string, max = 60) {
  const now = new Date(),
    until = new Date(+now + 60000);
  const [r] = await db
    .insert(limits)
    .values({ key, until, count: 1 })
    .onConflictDoUpdate({
      target: limits.key,
      set: {
        count: sql`case when ${limits.until} <= now() then 1 else ${limits.count}+1 end`,
        until: sql`case when ${limits.until} <= now() then ${until.toISOString()}::timestamptz else ${limits.until} end`,
      },
    })
    .returning();
  return r.count <= max;
}
export async function bearer(db: DB, r: Request, scope: string) {
  const value = r.headers
    .get("authorization")
    ?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!value) return null;
  const [t] = await db
    .select()
    .from(tokens)
    .where(
      and(
        eq(tokens.hash, hash(value)),
        gt(tokens.expires, new Date()),
        isNull(tokens.revoked),
      ),
    );
  if (!t || !allowed(t.owner) || (t.scope !== "all" && t.scope !== scope))
    return null;
  return (await membership(db, t.owner)).active ? t.owner : null;
}
export async function body(r: Request, max = 1000000) {
  const stream = r.body?.getReader();
  if (!stream) throw Error();
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { value, done } = await stream.read();
    if (done) break;
    length += value.length;
    if (length > max) {
      await stream.cancel();
      throw Error();
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
