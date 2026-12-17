import { archiveCode } from "../../../lib/archive";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { cookies } from "next/headers";
import { z } from "zod";
import { eq, and, sql, count } from "drizzle-orm";
import { local, identity, login } from "../../../lib/auth";
import { database, hash } from "../../../lib/db";
import { json, body, headers, rate } from "../../../lib/access";
import {
  list,
  save,
  history,
  build,
  series,
  records,
  append,
  record,
  profile,
  backup,
  restore,
  own,
} from "../../../lib/store";
import { tokens, characters, snapshots } from "../../../lib/schema";
import { parse, planner } from "../../../lib/parser";
import { refresh } from "../../../lib/market";
const flag = (key: string) => process.env["ENABLE_" + key] === "true";
const flags = () =>
  Object.fromEntries(
    [
      "PUBLIC_SHARE",
      "MCP",
      "MARKET_WATCHLIST",
      "SCHEDULES",
      "RAW_IMPORT_STORAGE",
      "MULTI_USER",
      "GGG_OAUTH",
    ].map((k) => [k, k !== "GGG_OAUTH" && flag(k)]),
  );
export async function GET(r: Request) {
  try {
    const owner = await identity();
    if (!owner) return json(null, 401);
    const db = await database(),
      q = new URL(r.url).searchParams;
    const view = q.get("view");
    if (view === "init") {
      const info = { owner, local: local(), flags: flags() };
      try {
        return json({ ...info, characters: await list(db, owner) });
      } catch {
        return json({ ...info, unavailable: true }, 503);
      }
    }
    if (view === "tokens")
      return json(
        await db
          .select({
            hash: tokens.hash,
            scope: tokens.scope,
            expires: tokens.expires,
            revoked: tokens.revoked,
          })
          .from(tokens)
          .where(eq(tokens.owner, owner)),
      );
    if (view === "usage") {
      const [stats] = await db
        .select({
          total: count(),
          bytes: sql<number>`pg_database_size(current_database())::float8`,
        })
        .from(snapshots)
        .where(eq(snapshots.owner, owner));
      return json({
        ...stats,
        limit: Number(process.env.DB_LIMIT_MB || 500),
        thresholds: (process.env.WARN_AT || "50,70,85").split(",").map(Number),
      });
    }
    const id = z.string().uuid().parse(q.get("id"));
    const page = z.coerce.number().int().min(0).max(10000).parse(q.get("page"));
    if (view === "history") return json(await history(db, owner, id, page));
    if (view === "series")
      return json(
        await series(
          db,
          owner,
          id,
          z.string().max(60).parse(q.get("key")),
          page,
        ),
      );
    if (view === "records")
      return json(await records(db, owner, id, q.get("kind") || undefined));
    if (view === "build")
      return json(
        (await build(
          db,
          owner,
          id,
          z
            .string()
            .uuid()
            .optional()
            .parse(q.get("snapshot") || undefined),
        )) ?? null,
      );
    return json(null, 404);
  } catch {
    return json(null, 503);
  }
}
export async function POST(r: Request) {
  const origin = r.headers.get("origin");
  if (
    !origin ||
    origin !== (process.env.APP_ORIGIN || new URL(r.url).origin) ||
    !r.headers.get("content-type")?.startsWith("application/json")
  )
    return json(null, 403);
  try {
    const data = await body(r, 4200000);
    const op = z.string().parse(data.op);
    if (op === "logout") {
      (await cookies()).delete("__Host-poe");
      return json(true);
    }
    if (op === "login" && !local()) {
      if (!(await rate(await database(), "login", 15))) return json(null, 429);
      return (await login(
        z.string().email().parse(data.email),
        z.string().max(256).parse(data.password),
      ))
        ? json(true)
        : json(null, 401);
    }
    const owner = await identity();
    if (!owner) return json(null, 401);
    const db = await database();
    if (!(await rate(db, "write:" + owner, 40))) return json(null, 429);
    if (op === "import" || (op === "fixture" && local())) {
      const code =
        op === "fixture"
          ? await readFile(
              process.cwd() + "/../../fixtures/wynxus-pob-import.txt",
              "utf8",
            )
          : z.string().max(700000).parse(data.code);
      let b;
      try {
        b = parse(code);
      } catch (e) {
        return json(
          {
            error:
              e instanceof z.ZodError
                ? "PoB şeması geçersiz"
                : (e as Error).message.slice(0, 100),
          },
          422,
        );
      }
      const saved = await save(db, owner, b, profile.parse(data));
      const archive =
        saved.added && !local()
          ? await archiveCode(owner, saved.character, b, code)
          : "off";
      return json({ ...saved, archive });
    }
    if (op === "preview" || op === "restore")
      return json(await restore(db, owner, data.archive, op === "restore"));
    const id = z.string().uuid().parse(data.id);
    if (
      !(
        await db
          .select({ id: characters.id })
          .from(characters)
          .where(own(owner, id))
      ).length
    )
      return json(null, 403);
    if (op === "backup") {
      const archive = await backup(db, owner);
      const raw = JSON.stringify(archive);
      await append(db, owner, id, [
        {
          kind: "backup",
          name: archive.checksum,
          source: "derived",
          qty: Buffer.byteLength(raw),
        },
      ]);
      return new Response(data.gzip ? new Uint8Array(gzipSync(raw)) : raw, {
        headers: {
          ...headers,
          "Content-Type": data.gzip ? "application/gzip" : "application/json",
        },
      });
    }
    if (op === "record") {
      const rows = z.array(record).min(1).max(250).parse(data.rows);
      if (
        rows.some(
          (x) =>
            x.source !== "manual" ||
            ["backup", "alert", "price"].includes(x.kind),
        )
      )
        return json(null, 400);
      await append(db, owner, id, rows);
      return json(true);
    }
    if (op === "planner") {
      const p = planner(z.string().max(79000).parse(data.code));
      await append(db, owner, id, [
        {
          name: "Build Planner",
          kind: "planner",
          source: "build_planner",
          note: JSON.stringify(p.plan),
        },
      ]);
      return json(true);
    }
    if (op === "refresh") {
      const ch = (await list(db, owner)).find((c) => c.id === id)!;
      return json(await refresh(db, owner, id, ch.league));
    }
    if (op === "share") {
      if (!flag("PUBLIC_SHARE") && data.slug) return json(null, 403);
      await db
        .update(characters)
        .set({
          share: data.slug
            ? z
                .string()
                .regex(/^[a-z0-9-]{2,60}$/)
                .parse(data.slug)
            : null,
        })
        .where(own(owner, id));
      return json(true);
    }
    if (op === "token") {
      const value = randomBytes(32).toString("hex");
      await db
        .insert(tokens)
        .values({
          owner,
          hash: hash(value),
          scope: z.enum(["character", "all", "stash"]).parse(data.scope),
          expires: new Date(Date.now() + 30 * 86400000),
        });
      return json(value);
    }
    if (op === "revoke") {
      await db
        .update(tokens)
        .set({ revoked: new Date() })
        .where(
          and(
            eq(tokens.owner, owner),
            eq(tokens.hash, z.string().parse(data.hash)),
          ),
        );
      return json(true);
    }
    return json(null, 404);
  } catch {
    return json(
      { error: "İşlem tamamlanamadı. Girdiyi ve bağlantıyı kontrol edin." },
      400,
    );
  }
}
