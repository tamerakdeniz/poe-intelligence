import { archiveCode } from "../../../lib/archive";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { z } from "zod";
import { eq, and, sql, count } from "drizzle-orm";
import { allowed, local, identity, login, remember, forget } from "../../../lib/auth";
import {
  accept,
  ask,
  changeOwnPassword,
  dropCharacter,
  grant,
  membership,
  reject,
  roster,
  setPassword,
  suspend,
  wipe,
} from "../../../lib/members";
import { database, hash } from "../../../lib/db";
import { json, body, headers, rate } from "../../../lib/access";
import {
  list,
  directory,
  characterOwner,
  save,
  keepCode,
  keptCode,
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
import { extractInput, resolveCode } from "../../../lib/pob";
import { refresh } from "../../../lib/market";
import { capture, listGame, start } from "../../../lib/game";
import { ready, realms } from "../../../lib/ggg";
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
    ].map((k) => [k, k === "GGG_OAUTH" ? ready() : flag(k)]),
  );
const guestRead = new Set(["history", "series", "build"]);
function readCode(code: string) {
  try {
    return parse(code);
  } catch (e) {
    return e instanceof z.ZodError
      ? "Path of Building şeması geçersiz"
      : (e as Error).message.slice(0, 100);
  }
}
export async function GET(r: Request) {
  try {
    const session = await identity();
    const db = await database(),
      q = new URL(r.url).searchParams;
    const view = q.get("view");
    if (view === "init") {
      if (!session) {
        const ip = (
          r.headers.get("x-forwarded-for")?.split(",")[0] || "local"
        ).slice(0, 64);
        if (!(await rate(db, "public:init:" + ip, 120))) return json(null, 429);
        const characters = (await directory(db)).map((row) => ({
          ...row,
          share: null,
        }));
        return json({
          owner: "",
          guest: true,
          admin: false,
          permissions: [],
          local: false,
          flags: {},
          characters,
        });
      }
      const info = {
        owner: session,
        guest: false,
        local: local(),
        flags: flags(),
      };
      try {
        const access = await membership(db, session);
        return json({
          ...info,
          admin: access.admin,
          permissions: access.permissions,
          characters: await list(db, session),
        });
      } catch {
        return json({ ...info, unavailable: true }, 503);
      }
    }
    if (!session && !guestRead.has(view || "")) return json(null, 401);
    if (view === "members" && session) {
      if (!(await membership(db, session)).admin) return json(null, 403);
      return json(await roster(db));
    }
    if (view === "tokens" && session) {
      return json(
        await db
          .select({
            hash: tokens.hash,
            scope: tokens.scope,
            expires: tokens.expires,
            revoked: tokens.revoked,
          })
          .from(tokens)
          .where(eq(tokens.owner, session)),
      );
    }
    if (view === "usage" && session) {
      const [stats] = await db
        .select({
          total: count(),
          bytes: sql<number>`pg_database_size(current_database())::float8`,
        })
        .from(snapshots)
        .where(eq(snapshots.owner, session));
      return json({
        ...stats,
        limit: Number(process.env.DB_LIMIT_MB || 500),
        thresholds: (process.env.WARN_AT || "50,70,85").split(",").map(Number),
      });
    }
    const id = z.string().uuid().parse(q.get("id"));
    const page = z.coerce.number().int().min(0).max(10000).parse(q.get("page"));
    const owner = session ?? (await characterOwner(db, id));
    if (!owner) return json(null, 404);
    if (!session) {
      const ip = (
        r.headers.get("x-forwarded-for")?.split(",")[0] || "local"
      ).slice(0, 64);
      if (!(await rate(db, "public:read:" + ip, 180))) return json(null, 429);
    }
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
      await forget();
      return json(true);
    }
    if (op === "login" && !local()) {
      if (!(await rate(await database(), "login", 15))) return json(null, 429);
      return (await login(
        z.string().email().parse(data.email),
        z.string().max(256).parse(data.password),
        async (id) => allowed(id) || (await membership(await database(), id)).active,
      ))
        ? json(true)
        : json(null, 401);
    }
    if (op === "request") {
      const db = await database();
      const ip = (r.headers.get("x-forwarded-for")?.split(",")[0] || "local").slice(0, 64);
      if (!(await rate(db, "public:request:" + ip, 8))) return json(null, 429);
      try {
        await ask(db, z.string().email().parse(data.email));
      } catch (e) {
        return json({ error: (e as Error).message.slice(0, 120) }, 422);
      }
      return json(true);
    }
    const owner = await identity();
    if (!owner) return json(null, 401);
    const db = await database();
    if (!(await rate(db, "write:" + owner, 40))) return json(null, 429);
    const access = await membership(db, owner);
    if (!local() && !access.active) return json(null, 403);
    if (op === "password") {
      if (local()) return json(null, 403);
      try {
        const session = await changeOwnPassword(
          access.email,
          owner,
          z.string().max(256).parse(data.current),
          z.string().max(256).parse(data.next),
        );
        await remember(session.access_token, session.expires_in);
      } catch (e) {
        return json({ error: (e as Error).message.slice(0, 120) }, 422);
      }
      return json(true);
    }
    if (op === "members") {
      if (!access.admin) return json(null, 403);
      const action = z
        .enum([
          "accept",
          "reject",
          "grant",
          "suspend",
          "restore",
          "drop",
          "wipe",
          "password",
        ])
        .parse(data.action);
      try {
        if (action === "accept")
          await accept(
            db,
            z.string().uuid().parse(data.request),
            z.string().parse(data.password),
          );
        if (action === "password")
          await setPassword(
            db,
            z.string().uuid().parse(data.user),
            z.string().parse(data.password),
          );
        if (action === "reject")
          await reject(db, z.string().uuid().parse(data.request));
        if (action === "grant")
          await grant(
            db,
            z.string().uuid().parse(data.user),
            z.array(z.string()).max(8).parse(data.permissions),
          );
        if (action === "suspend" || action === "restore")
          await suspend(
            db,
            z.string().uuid().parse(data.user),
            action === "suspend" ? "suspended" : "active",
          );
        if (action === "drop")
          await dropCharacter(
            db,
            z.string().uuid().parse(data.user),
            z.string().uuid().parse(data.character),
          );
        if (action === "wipe") await wipe(db, z.string().uuid().parse(data.user));
      } catch (e) {
        return json({ error: (e as Error).message.slice(0, 120) }, 422);
      }
      return json(true);
    }
    const power: Record<string, string> = {
      import: "characters",
      replay: "characters",
      fixture: "characters",
      planner: "characters",
      share: "characters",
      backup: "characters",
      preview: "characters",
      restore: "characters",
      record: "journal",
      refresh: "market",
      token: "api",
      revoke: "api",
      game: "characters",
    };
    if (
      !local() &&
      power[op] &&
      !access.admin &&
      !access.permissions.includes(power[op])
    )
      return json(null, 403);
    if (op === "game") {
      if (local()) return json(null, 403);
      const action = z.enum(["start", "list", "import"]).parse(data.action);
      try {
        if (action === "start") return json({ url: await start(db, owner) });
        if (action === "list") return json(await listGame(db, owner));
        const saved = await capture(
          db,
          owner,
          z.enum(realms).parse(data.realm),
          z.string().trim().min(1).max(120).parse(data.name),
        );
        return json({ character: saved.character, added: saved.added });
      } catch (e) {
        return json({ error: (e as Error).message.slice(0, 120) }, 422);
      }
    }
    if (op === "import" || (op === "fixture" && local())) {
      const raw =
        op === "fixture"
          ? await readFile(
              process.cwd() + "/../../fixtures/wynxus-pob-import.txt",
              "utf8",
            )
          : z.string().max(4194304).parse(data.code);
      let code: string;
      try {
        code = await resolveCode(raw);
      } catch (e) {
        return json({ error: (e as Error).message.slice(0, 120) }, 422);
      }
      const b = readCode(code);
      if (typeof b === "string") return json({ error: b }, 422);
      const saved = await save(db, owner, b, profile.parse(data));
      await keepCode(db, owner, saved.character, extractInput(raw));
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
    if (op === "replay") {
      const raw = await keptCode(db, owner, id);
      if (!raw) return json({ error: "Kayıtlı kod yok" }, 422);
      let code: string;
      try {
        code = await resolveCode(raw);
      } catch (e) {
        return json({ error: (e as Error).message.slice(0, 120) }, 422);
      }
      const b = readCode(code);
      if (typeof b === "string") return json({ error: b }, 422);
      const ch = (await list(db, owner)).find((c) => c.id === id);
      if (!ch) return json(null, 403);
      return json(
        await save(db, owner, b, {
          name: ch.name,
          account: ch.account,
          league: ch.league,
          platform: ch.platform,
        }),
      );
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
