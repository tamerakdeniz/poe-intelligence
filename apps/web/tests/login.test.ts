import { afterEach, expect, test, vi } from "vitest";
import { demo, login, identity } from "../lib/auth";
import { POST } from "../app/api/workspace/route";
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
