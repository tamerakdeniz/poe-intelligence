import { afterEach, expect, test, vi } from "vitest";
import { demo, login, identity } from "../lib/auth";
import { GET, POST } from "../app/api/workspace/route";
import { embedded } from "../lib/db";
import { save } from "../lib/store";
import { parse } from "../lib/parser";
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
test("girişsiz arşiv okunur, yazma kapalı", async () => {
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
    expect(body.characters.map((c: { id: string }) => c.id)).toContain(
      character,
    );
    expect(JSON.stringify(body)).not.toContain(demo);
    expect((await read("history", character)).status).toBe(200);
    expect((await read("records", character)).status).toBe(401);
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
  } finally {
    await db.$client.close();
    if (previous) scope.poedb = previous;
    else delete scope.poedb;
  }
});
