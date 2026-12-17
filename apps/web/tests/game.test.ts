import { expect, test, vi } from "vitest";
import { embedded } from "../lib/db";
import { capture, finish, listGame, start } from "../lib/game";
import { fromOfficial } from "../lib/ggg";
import { list } from "../lib/store";
import { POST } from "../app/api/workspace/route";

const owner = "00000000-0000-4000-8000-000000000001";
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }),
}));

const character = {
  name: "WynxuS",
  class: "Witch",
  level: 71,
  league: "Dawn of the Hunt",
  equipment: [
    {
      inventoryId: "BodyArmour",
      name: "Ash Robe",
      baseType: "Silk Robe",
      rarity: "Rare",
      ilvl: 70,
      explicitMods: [{ description: "+40 to maximum Energy Shield" }],
    },
  ],
  skills: [
    {
      typeLine: "Fireball",
      properties: [{ name: "Level", values: [["12", 0]] }],
      socketedItems: [{ typeLine: "Added Fire Damage", support: true }],
    },
  ],
  jewels: [],
  passives: { hashes: [1, 2, 3] },
};

const fakeFetch: typeof fetch = async (url) => {
  const path = String(url);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status });
  if (path.includes("/oauth/token"))
    return json({ access_token: "access", refresh_token: "refresh", expires_in: 3600 });
  if (path.endsWith("/profile")) return json({ name: "exile#1234" });
  if (path.includes("/character/poe2/WynxuS")) return json({ character });
  if (path.includes("/character/poe2"))
    return json({
      characters: [
        { name: "WynxuS", class: "Witch", level: 71, league: "Dawn of the Hunt" },
      ],
    });
  if (path.includes("/character/sony") || path.includes("/character/xbox"))
    return json({ characters: [] });
  return json({}, 404);
}

test("resmi hesap bağlanır ve karakter arşive yazılır", async () => {
  vi.stubEnv("GGG_CLIENT_ID", "poe-intelligence");
  vi.stubEnv("GGG_CLIENT_SECRET", "test-secret");
  vi.stubEnv("APP_ORIGIN", "https://poe.tamerakdeniz.com");
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("DATABASE_URL", "postgres://unused");
  const build = fromOfficial(character);
  expect(build.equipment[0]?.slot).toBe("Body Armour");
  expect(build.skills[0]?.gems.map((g) => g.name)).toEqual([
    "Fireball",
    "Added Fire Damage",
  ]);
  expect(build.nodes).toEqual([1, 2, 3]);
  const db = await embedded();
  try {
    const url = new URL(await start(db, owner));
    expect(url.origin + url.pathname).toBe(
      "https://www.pathofexile.com/oauth/authorize",
    );
    expect(url.searchParams.get("client_id")).toBe("poe-intelligence");
    expect(url.searchParams.get("redirect_uri")).toBe(
      "https://poe.tamerakdeniz.com/api/ggg/callback",
    );
    await finish(db, "code", url.searchParams.get("state")!, fakeFetch);
    const listed = await listGame(db, owner, fakeFetch);
    expect(listed.account).toBe("exile#1234");
    expect(listed.characters.map((row) => row.name)).toEqual(["WynxuS"]);
    const saved = await capture(
      db,
      owner,
      "poe2",
      "WynxuS",
      fakeFetch,
    );
    expect(saved.added).toBe(true);
    expect((await list(db, owner)).map((row) => row.name)).toContain("WynxuS");
    const denied = await POST(
      new Request("https://poe.tamerakdeniz.com/api/workspace", {
        method: "POST",
        headers: {
          origin: "https://poe.tamerakdeniz.com",
          "content-type": "application/json",
        },
        body: JSON.stringify({ op: "game", action: "list" }),
      }),
    );
    expect(denied.status).toBe(401);
  } finally {
    await db.$client.close();
    vi.unstubAllEnvs();
  }
});
