import { afterEach, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { demo, login, identity } from "../lib/auth";
import { GET, POST } from "../app/api/workspace/route";
import { embedded } from "../lib/db";
import { save } from "../lib/store";
import { parse } from "../lib/parser";
import * as game from "../lib/game";
import { characters, profiles } from "../lib/schema";
import { encode, sample } from "./sample";
const state = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    set: (k: string, v: string) => state.set(k, v),
    get: (k: string) => ({ value: state.get(k) }),
    delete: (k: string) => state.delete(k),
  }),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      signInWithPassword: async () => ({
        data: {
          session: {
            user: { id: demo },
            access_token: "test",
            expires_in: 300,
          },
        },
      }),
      getUser: async () => ({ data: { user: { id: demo } } }),
    },
  }),
}));
afterEach(() => vi.unstubAllEnvs());
test("izin listesi, oturum ve çıkış • Supabase test adaptörü", async () => {
  vi.stubEnv("DATABASE_URL", "mock");
  vi.stubEnv("OWNER_IDS", "");
  vi.stubEnv("APP_ORIGIN", "https://example.org");
  expect(await login("test@example.org", "x")).toBe(false);
  vi.stubEnv("OWNER_IDS", demo);
  expect(await login("test@example.org", "x")).toBe(true);
  expect(await identity()).toBe(demo);
  const logout = (origin: string) =>
    POST(
      new Request("https://example.org/api/workspace", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: '{"op":"logout"}',
      }),
    );
  expect((await logout("https://invalid.example")).status).toBe(403);
  expect((await logout("https://example.org")).status).toBe(200);
  expect(await identity()).toBeNull();
});
test("girişsiz ve askıya alınmış oturumlar arşive erişemez", async () => {
  state.clear();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("DATABASE_URL", "postgres://unused");
  vi.stubEnv("APP_ORIGIN", "https://example.org");
  vi.stubEnv("OWNER_IDS", demo);
  const scope = globalThis as typeof globalThis & {
    poedb?: ReturnType<typeof embedded>;
  };
  const previous = scope.poedb;
  const db = await (scope.poedb = embedded());
  try {
    const { character } = await save(db, demo, parse(encode(sample)));
    const read = (view: string, id?: string) =>
      GET(
        new Request(
          "https://example.org/api/workspace?view=" +
            view +
            (id ? "&id=" + id + "&page=0" : ""),
        ),
      );
    const init = await read("init");
    expect(init.status).toBe(200);
    const body = await init.json();
    expect(body.guest).toBe(true);
    expect(body.owner).toBe("");
    expect(body.characters).toEqual([]);
    expect(JSON.stringify(body)).not.toContain(demo);
    for (const view of [
      "history",
      "series",
      "build",
      "records",
      "tokens",
      "usage",
    ])
      expect((await read(view, character)).status).toBe(401);
    const write = await POST(
      new Request("https://example.org/api/workspace", {
        method: "POST",
        headers: {
          origin: "https://example.org",
          "content-type": "application/json",
        },
        body: JSON.stringify({ op: "import", code: encode(sample) }),
      }),
    );
    expect(write.status).toBe(401);
    state.set("__Host-poe", "test");
    expect((await read("history", character)).status).toBe(200);
    const list = vi
      .spyOn(game, "listGame")
      .mockRejectedValueOnce(Error("database params: private-refresh-token"));
    const failed = await POST(
      new Request("https://example.org/api/workspace", {
        method: "POST",
        headers: {
          origin: "https://example.org",
          "content-type": "application/json",
        },
        body: JSON.stringify({ op: "game", action: "list" }),
      }),
    );
    expect(list).toHaveBeenCalled();
    list.mockRestore();
    expect(failed.status).toBe(422);
    expect(await failed.text()).not.toContain("private-refresh-token");
    vi.stubEnv("OWNER_IDS", "");
    await db
      .update(profiles)
      .set({ status: "suspended" })
      .where(eq(profiles.id, demo));
    for (const view of [
      "init",
      "history",
      "series",
      "build",
      "records",
      "tokens",
      "usage",
      "members",
    ])
      expect((await read(view, character)).status).toBe(403);
    state.clear();
  } finally {
    await db.$client.close();
    if (previous) scope.poedb = previous;
    else delete scope.poedb;
  }
});
test("içe aktarılan kod saklanır ve yeniden çalışır", async () => {
  state.clear();
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("APP_ORIGIN", "https://example.org");
  const scope = globalThis as typeof globalThis & {
    poedb?: ReturnType<typeof embedded>;
  };
  const previous = scope.poedb;
  const db = await (scope.poedb = embedded());
  try {
    const session = await GET(
      new Request("https://example.org/api/workspace?view=init"),
    );
    expect((await session.json()).flags.GGG_OAUTH).toBe(false);
    const code = encode(sample);
    const send = (body: unknown) =>
      POST(
        new Request("https://example.org/api/workspace", {
          method: "POST",
          headers: {
            origin: "https://example.org",
            "content-type": "application/json",
          },
          body: JSON.stringify(body),
        }),
      );
    const imported = await send({
      op: "import",
      code,
      name: "WynxuS",
      account: "wynx#4956",
      league: "Conquerors of Wraeclast",
      platform: "PS5",
    });
    expect(imported.status).toBe(200);
    const saved = await imported.json();
    expect(saved.added).toBe(true);
    const [row] = await db
      .select({ code: characters.code })
      .from(characters)
      .where(eq(characters.id, saved.character));
    expect(row.code).toBe(code);
    const again = await send({ op: "replay", id: saved.character });
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({
      character: saved.character,
      added: false,
    });
    await db
      .update(characters)
      .set({ code: null })
      .where(eq(characters.id, saved.character));
    expect((await send({ op: "replay", id: saved.character })).status).toBe(
      422,
    );
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("DATABASE_URL", "postgres://unused");
    state.clear();
    const pub = await GET(
      new Request("https://example.org/api/workspace?view=init"),
    );
    expect(JSON.stringify(await pub.json())).not.toContain(code);
  } finally {
    await db.$client.close();
    if (previous) scope.poedb = previous;
    else delete scope.poedb;
  }
});
