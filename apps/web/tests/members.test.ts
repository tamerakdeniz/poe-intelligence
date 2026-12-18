import { expect, test, vi } from "vitest";
import { demo } from "../lib/auth";
import { embedded } from "../lib/db";
import {
  accept,
  changeOwnPassword,
  dropCharacter,
  roster,
  setPassword,
  wipe,
} from "../lib/members";
import { save } from "../lib/store";
import { parse } from "../lib/parser";
import { encode, sample } from "./sample";
import { GET, POST } from "../app/api/workspace/route";
const member = "00000000-0000-4000-8000-000000000099";
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
    set: () => {},
    delete: () => {},
  }),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      admin: {
        createUser: async () => ({
          data: { user: { id: member } },
          error: null,
        }),
        updateUserById: async () => ({
          data: { user: { id: member } },
          error: null,
        }),
      },
      getUser: async () => ({ data: { user: null } }),
      signInWithPassword: async ({ password }: { password: string }) =>
        password === "archive-pass" || password === "fresh-archive"
          ? {
              data: {
                user: { id: member },
                session: { access_token: "renewed", expires_in: 300 },
              },
              error: null,
            }
          : {
              data: { session: null, user: null },
              error: { message: "invalid" },
            },
    },
  }),
}));
test("talep, davet, karakter silme ve yetkisiz yönetim", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("DATABASE_URL", "postgres://unused");
  vi.stubEnv("APP_ORIGIN", "https://example.org");
  vi.stubEnv("OWNER_IDS", demo);
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test");
  const scope = globalThis as typeof globalThis & {
    poedb?: ReturnType<typeof embedded>;
  };
  const previous = scope.poedb;
  const db = await (scope.poedb = embedded());
  try {
    const denied = await GET(
      new Request("https://example.org/api/workspace?view=members"),
    );
    expect(denied.status).toBe(401);
    const requestAccess = () =>
      POST(
        new Request("https://example.org/api/workspace", {
          method: "POST",
          headers: {
            origin: "https://example.org",
            "content-type": "application/json",
          },
          body: JSON.stringify({ op: "request", email: "exile@example.org" }),
        }),
      );
    const asked = await requestAccess();
    expect(asked.status).toBe(200);
    const { pending } = await roster(db);
    expect(pending.map((row) => row.email)).toEqual(["exile@example.org"]);
    await expect(accept(db, pending[0].id, "short")).rejects.toThrow(/8/);
    await accept(db, pending[0].id, "archive-pass");
    await setPassword(db, member, "archive-pass");
    await expect(
      changeOwnPassword("exile@example.org", member, "archive-pass", "short"),
    ).rejects.toThrow(/8/);
    await expect(
      changeOwnPassword(
        "exile@example.org",
        member,
        "wrong-pass",
        "fresh-archive",
      ),
    ).rejects.toThrow(/yanlış/);
    expect(
      (
        await changeOwnPassword(
          "exile@example.org",
          member,
          "archive-pass",
          "fresh-archive",
        )
      ).access_token,
    ).toBe("renewed");
    const own = await POST(
      new Request("https://example.org/api/workspace", {
        method: "POST",
        headers: {
          origin: "https://example.org",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          op: "password",
          current: "archive-pass",
          next: "fresh-archive",
        }),
      }),
    );
    expect(own.status).toBe(401);
    const { character } = await save(db, member, parse(encode(sample)));
    await dropCharacter(db, member, character);
    const after = await roster(db);
    expect(after.characters).toEqual([]);
    await save(db, member, parse(encode(sample)));
    await wipe(db, member);
    expect((await roster(db)).characters).toEqual([]);
    await expect(wipe(db, demo)).rejects.toThrow(/Yönetici/);
    const repeated = await requestAccess();
    expect(repeated.status).toBe(asked.status);
    expect(await repeated.json()).toEqual(await asked.json());
    expect((await roster(db)).pending).toEqual([]);
  } finally {
    await db.$client.close();
    if (previous) scope.poedb = previous;
    else delete scope.poedb;
    vi.unstubAllEnvs();
  }
});
