import { test, expect, vi, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { demo } from "../lib/auth";
import { embedded, hash } from "../lib/db";
import { save, append } from "../lib/store";
import { characters, profiles, tokens } from "../lib/schema";
import { sample, encode } from "./sample";
import { parse } from "../lib/parser";
import { prices, refresh } from "../lib/market";
import { GET } from "../app/api/[...path]/route";
import { POST } from "../app/api/mcp/route";
import { rate } from "../lib/access";
const scope = globalThis as typeof globalThis & {
  poedb?: ReturnType<typeof embedded>;
};
const db = await (scope.poedb = embedded());
const key = "a".repeat(64);
const request = (path: string, auth = true) =>
  new Request("https://example.org/api/" + path, {
    headers: auth ? { Authorization: "Bearer " + key } : {},
  });
const build = parse(encode(sample));
const { character: id } = await save(db, demo, build);
afterAll(async () => {
  await db.$client.close();
  delete scope.poedb;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
test("private, scoped, expired, revoked, owner, rate, public whitelist", async () => {
  vi.stubEnv("OWNER_IDS", demo);
  expect((await GET(request("v1/characters", false))).status).toBe(401);
  await db.insert(tokens).values({
    hash: hash(key),
    scope: "character",
    owner: demo,
    expires: new Date(0),
  });
  expect((await GET(request("v1/characters"))).status).toBe(401);
  await db.update(tokens).set({ expires: new Date(Date.now() + 60000) });
  const ok = await GET(request("v1/characters"));
  expect(ok.status).toBe(200);
  expect(ok.headers.get("cache-control")).toBe("private, no-store");
  expect((await GET(request("v1/stash"))).status).toBe(401);
  const other = (await save(db, randomUUID(), build)).character;
  expect((await GET(request("v1/characters/" + other + "/stats"))).status).toBe(
    404,
  );
  await db.update(tokens).set({ revoked: new Date() });
  expect((await GET(request("v1/characters"))).status).toBe(401);
  expect(await rate(db, "test", 1)).toBe(true);
  expect(await rate(db, "test", 1)).toBe(false);
  const url = "public/characters/wynxus/latest";
  vi.stubEnv("ENABLE_PUBLIC_SHARE", "true");
  expect((await GET(request(url, false))).status).toBe(404);
  await db
    .update(characters)
    .set({ share: "wynxus" })
    .where(eq(characters.id, id));
  const share = await (await GET(request(url, false))).json();
  expect(Object.keys(share).sort()).toEqual([
    "ascendClassName",
    "className",
    "created",
    "energyShield",
    "league",
    "level",
    "life",
    "name",
    "source",
  ]);
});
test("MCP araç keşfi ve scope", async () => {
  vi.stubEnv("ENABLE_MCP", "true");
  vi.stubEnv("OWNER_IDS", demo);
  await db
    .update(tokens)
    .set({ revoked: null, expires: new Date(Date.now() + 60000) });
  const r = await POST(
    new Request("https://example.org/api/mcp", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    }),
  );
  expect(r.status).toBe(200);
  const names = (await r.json()).result.tools.map(
    (t: { name: string }) => t.name,
  );
  expect(names).toContain("analyze_upgrade");
  expect(names).not.toContain("get_stash");
});
test("askıya alınmış hesabın geçerli anahtarı REST ve MCP erişimi vermez", async () => {
  vi.stubEnv("OWNER_IDS", demo);
  vi.stubEnv("ENABLE_MCP", "true");
  const value = "b".repeat(64);
  await db.insert(tokens).values({
    owner: demo,
    hash: hash(value),
    expires: new Date(Date.now() + 60000),
    scope: "all",
  });
  const headers = { Authorization: "Bearer " + value };
  await db
    .update(profiles)
    .set({ status: "suspended" })
    .where(eq(profiles.id, demo));
  try {
    expect(
      (
        await GET(
          new Request("https://example.org/api/v1/characters", { headers }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await POST(
          new Request("https://example.org/api/mcp", {
            method: "POST",
            headers,
          }),
        )
      ).status,
    ).toBe(401);
  } finally {
    await db
      .update(profiles)
      .set({ status: "active" })
      .where(eq(profiles.id, demo));
  }
});
test("fiyat, aktif liste, soğuma, kaynak zamanı", async () => {
  vi.stubEnv("ENABLE_MARKET_WATCHLIST", "true");
  vi.stubEnv("MARKET_CONTACT", "test");
  const json = {
    core: { primary: "orb", items: [{ id: "x", name: "Target" }] },
    lines: [{ id: "x", primaryValue: 2 }],
  };
  expect(prices(json, ["Unknown"])).toEqual([]);
  const get = vi.fn(async (url: string) =>
    Response.json(url.endsWith("leagues") ? [{ id: "Test" }] : json),
  );
  vi.stubGlobal("fetch", get);
  await refresh(db, demo, id, "Test");
  expect(get).not.toHaveBeenCalled();
  await append(db, demo, id, [
    {
      name: "Target",
      kind: "watch",
      category: "SoulCores",
      price: 3,
      source: "manual",
    },
  ]);
  expect(await refresh(db, demo, id, "Test")).toContain("2 yeni");
  await refresh(db, demo, id, "Test");
  expect(get).toHaveBeenCalledTimes(2);
});
