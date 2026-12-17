import { createHash, randomBytes } from "node:crypto";
import { parseItem } from "./item";
import type { Build } from "./parser";

const agent = "poe-intelligence/1.0 (https://poe.tamerakdeniz.com)";
export const realms = ["poe2", "sony", "xbox"] as const;
export type Realm = (typeof realms)[number];
type Fetch = typeof fetch;
type Token = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};
type Mod = { description?: string };
type Property = { name?: string; values?: unknown[] };
export type OfficialItem = {
  name?: string;
  typeLine?: string;
  baseType?: string;
  rarity?: string;
  ilvl?: number;
  inventoryId?: string;
  x?: number;
  support?: boolean;
  properties?: Property[];
  implicitMods?: Array<string | Mod>;
  explicitMods?: Array<string | Mod>;
  enchantMods?: string[];
  runeMods?: string[];
  socketedItems?: OfficialItem[];
};
export type OfficialCharacter = {
  name?: string;
  class?: string;
  league?: string | null;
  level?: number;
  equipment?: OfficialItem[];
  skills?: OfficialItem[];
  jewels?: OfficialItem[];
  passives?: { hashes?: number[] };
  metadata?: { version?: string };
};

export function ready() {
  return Boolean(
    process.env.APP_ORIGIN &&
      process.env.GGG_CLIENT_ID &&
      process.env.GGG_CLIENT_SECRET,
  );
}
export function callbackUrl() {
  if (!ready()) throw Error("Oyun bağlantısı tanımlı değil");
  return process.env.APP_ORIGIN!.replace(/\/$/, "") + "/api/ggg/callback";
}
export function authorizeUrl(state: string, verifier: string) {
  const url = new URL("https://www.pathofexile.com/oauth/authorize");
  url.searchParams.set("client_id", process.env.GGG_CLIENT_ID!);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "account:profile account:characters");
  url.searchParams.set("state", state);
  url.searchParams.set("redirect_uri", callbackUrl());
  url.searchParams.set(
    "code_challenge",
    createHash("sha256").update(verifier).digest("base64url"),
  );
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}
export function newVerifier() {
  return randomBytes(32).toString("base64url");
}
export function newState() {
  return randomBytes(24).toString("base64url");
}
async function form(body: URLSearchParams, fetchImpl: Fetch) {
  const res = await fetchImpl("https://www.pathofexile.com/oauth/token", {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
      "user-agent": agent,
    },
    body,
  });
  if (!res.ok) throw Error("Oyun hesabı onaylanamadı");
  const data = (await res.json()) as Partial<Token>;
  if (!data.access_token || !data.refresh_token || !data.expires_in)
    throw Error("Oyun hesabı onaylanamadı");
  return data as Token;
}
export function exchange(code: string, verifier: string, fetchImpl: Fetch) {
  return form(
    new URLSearchParams({
      client_id: process.env.GGG_CLIENT_ID!,
      client_secret: process.env.GGG_CLIENT_SECRET!,
      grant_type: "authorization_code",
      code,
      redirect_uri: callbackUrl(),
      code_verifier: verifier,
    }),
    fetchImpl,
  );
}
export function refresh(token: string, fetchImpl: Fetch) {
  return form(
    new URLSearchParams({
      client_id: process.env.GGG_CLIENT_ID!,
      client_secret: process.env.GGG_CLIENT_SECRET!,
      grant_type: "refresh_token",
      refresh_token: token,
    }),
    fetchImpl,
  );
}
export async function api<T>(
  path: string,
  access: string,
  fetchImpl: Fetch,
): Promise<T> {
  const res = await fetchImpl("https://api.pathofexile.com" + path, {
    headers: {
      authorization: "Bearer " + access,
      accept: "application/json",
      "user-agent": agent,
    },
  });
  if (res.status === 401) throw Error("Oturum yenilenmeli");
  if (res.status === 429) throw Error("Oyun sunucusu meşgul. Biraz sonra tekrar dene.");
  if (res.status === 404) throw Error("Karakter yok");
  if (!res.ok) throw Error("Oyun verisi alınamadı");
  return res.json() as Promise<T>;
}
function textOf(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map((row) =>
      typeof row === "string"
        ? row
        : row && typeof row === "object" && "description" in row
          ? String(row.description ?? "")
          : "",
    )
    .filter(Boolean);
}
function property(item: OfficialItem, name: string) {
  const row = item.properties?.find((p) => p.name === name);
  const cell = row?.values?.[0];
  const raw = Array.isArray(cell) ? String(cell[0] ?? "") : "";
  const n = parseFloat(raw ?? "");
  return Number.isFinite(n) ? n : null;
}
function itemText(item: OfficialItem) {
  const implicit = textOf(item.implicitMods);
  const name = item.name || item.typeLine || item.baseType || "Item";
  const base = item.baseType && item.baseType !== name ? item.baseType : "";
  return [
    "Rarity: " + (item.rarity || "Normal"),
    name,
    base,
    item.ilvl ? "Item Level: " + item.ilvl : "",
    "Implicits: " + implicit.length,
    ...implicit,
    ...textOf(item.explicitMods),
    ...textOf(item.enchantMods),
    ...textOf(item.runeMods),
  ]
    .filter(Boolean)
    .join("\n");
}
const slotNames: Record<string, string> = {
  Weapon: "Weapon 1",
  Weapon1: "Weapon 1",
  Weapon2: "Weapon 2",
  Offhand: "Weapon 2",
  Helm: "Helmet",
  Helmet: "Helmet",
  BodyArmour: "Body Armour",
  Gloves: "Gloves",
  Boots: "Boots",
  Amulet: "Amulet",
  Ring: "Ring 1",
  Ring2: "Ring 2",
  Ring3: "Ring 3",
  Belt: "Belt",
  Flask: "Flask 1",
  Flask1: "Flask 1",
  Flask2: "Flask 2",
  Charm: "Charm 1",
  Charm2: "Charm 2",
};
function gem(item: OfficialItem, support: boolean) {
  return {
    name: item.typeLine || item.name || item.baseType || null,
    level: property(item, "Level"),
    quality: property(item, "Quality"),
    enabled: true,
    support,
    attributes: {},
  };
}
export function platformOf(realm: string) {
  if (realm === "sony") return "PS5";
  if (realm === "xbox") return "Xbox";
  return "PC";
}
export function fromOfficial(character: OfficialCharacter): Build {
  const used = new Set<string>();
  const equipment = (character.equipment ?? []).map((item, index) => {
    let slot = slotNames[item.inventoryId ?? ""] ?? item.inventoryId ?? "Item";
    if (used.has(slot)) slot = slot + " " + (index + 1);
    used.add(slot);
    const parsed = parseItem(itemText(item));
    return {
      id: index + 1,
      slot,
      active: true,
      weapon: slot.startsWith("Weapon 1") ? 1 : slot.startsWith("Weapon 2") ? 2 : null,
      ...parsed,
    };
  });
  const skills = (character.skills ?? []).map((item) => ({
    attributes: {},
    enabled: true,
    gems: [
      gem(item, false),
      ...(item.socketedItems ?? []).map((support) => gem(support, true)),
    ],
  }));
  const jewels = (character.jewels ?? []).map((item, index) => ({
    node: item.x ?? index + 1,
    id: 1000 + index,
    ...parseItem(itemText(item)),
  }));
  const output = {
    source: "ggg_api" as const,
    parser: "ggg-1",
    schema: 1,
    game: "PoE2",
    patch: null,
    engine: "GGG",
    engineVersion: character.metadata?.version ?? null,
    sourceTime: null,
    verification: "official",
    format: "ggg",
    level: Math.min(100, Math.max(1, character.level ?? 1)),
    className: character.class || "Exile",
    ascendClassName: undefined,
    main: skills.length ? 1 : null,
    player: {},
    minion: {},
    activeItemSet: 1,
    itemSetTitle: null,
    unused: [],
    weaponSet: 1,
    equipment,
    swap: [],
    alternatives: [],
    jewels,
    skills,
    nodes: character.passives?.hashes ?? [],
    treeVersion: character.metadata?.version ?? null,
    overrides: [],
    inputs: [],
    quests: [],
    calculations: [],
  };
  if (Buffer.byteLength(JSON.stringify(output)) > 2000000)
    throw Error("Karakter verisi çok büyük");
  return output as unknown as Build;
}
