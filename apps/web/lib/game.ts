import { and, eq, gt, lt } from "drizzle-orm";
import type { DB } from "./db";
import { links, oauthStates, profiles } from "./schema";
import { save, profile } from "./store";
import {
  api,
  authorizeUrl,
  callbackUrl,
  ready,
  exchange,
  fromOfficial,
  newState,
  newVerifier,
  platformOf,
  realms,
  refresh,
  type OfficialCharacter,
  type Realm,
} from "./ggg";

type Fetch = typeof fetch;
type Link = {
  owner: string;
  account: string;
  access: string;
  refresh: string;
  expires: Date;
};

async function load(db: DB, owner: string) {
  const [row] = await db
    .select()
    .from(links)
    .where(eq(links.owner, owner))
    .limit(1);
  return row ?? null;
}
async function keep(db: DB, row: Link) {
  await db.insert(profiles).values({ id: row.owner }).onConflictDoNothing();
  await db
    .insert(links)
    .values(row)
    .onConflictDoUpdate({
      target: links.owner,
      set: {
        account: row.account,
        access: row.access,
        refresh: row.refresh,
        expires: row.expires,
      },
    });
}
async function renewed(db: DB, row: Link, fetchImpl: Fetch) {
  const token = await refresh(row.refresh, fetchImpl);
  const next = {
    ...row,
    access: token.access_token,
    refresh: token.refresh_token,
    expires: new Date(Date.now() + token.expires_in * 1000),
  };
  await keep(db, next);
  return next;
}
async function authed(db: DB, owner: string, fetchImpl: Fetch) {
  const row = await load(db, owner);
  if (!row) throw Error("Oyun hesabı bağlı değil");
  if (row.expires.getTime() > Date.now() + 60_000) return row;
  return renewed(db, row, fetchImpl);
}
async function read<T>(db: DB, owner: string, path: string, fetchImpl: Fetch) {
  let row = await authed(db, owner, fetchImpl);
  try {
    return await api<T>(path, row.access, fetchImpl);
  } catch (e) {
    if ((e as Error).message !== "Oturum yenilenmeli") throw e;
    row = await renewed(db, row, fetchImpl);
    return api<T>(path, row.access, fetchImpl);
  }
}
export async function start(db: DB, owner: string) {
  callbackUrl();
  const state = newState();
  const verifier = newVerifier();
  await db.delete(oauthStates).where(lt(oauthStates.expires, new Date()));
  await db.insert(oauthStates).values({
    state,
    owner,
    verifier,
    expires: new Date(Date.now() + 10 * 60_000),
  });
  return authorizeUrl(state, verifier);
}
export async function finish(
  db: DB,
  code: string,
  state: string,
  fetchImpl: Fetch = fetch,
) {
  const [pending] = await db
    .select()
    .from(oauthStates)
    .where(and(eq(oauthStates.state, state), gt(oauthStates.expires, new Date())))
    .limit(1);
  await db.delete(oauthStates).where(eq(oauthStates.state, state));
  if (!pending) throw Error("Bağlantı süresi doldu");
  const token = await exchange(code, pending.verifier, fetchImpl);
  const profile = await api<{ name?: string }>(
    "/profile",
    token.access_token,
    fetchImpl,
  );
  await keep(db, {
    owner: pending.owner,
    account: profile.name || "Path of Exile",
    access: token.access_token,
    refresh: token.refresh_token,
    expires: new Date(Date.now() + token.expires_in * 1000),
  });
}
export async function listGame(db: DB, owner: string, fetchImpl: Fetch = fetch) {
  if (!ready()) throw Error("Oyun bağlantısı tanımlı değil");
  const row = await authed(db, owner, fetchImpl);
  const characters: {
    name: string;
    className: string;
    level: number;
    league: string;
    realm: Realm;
  }[] = [];
  let denied = false;
  for (const realm of realms) {
    try {
      const body = await read<{
        characters?: { name: string; class?: string; level?: number; league?: string | null }[];
      }>(db, owner, "/character/" + realm, fetchImpl);
      for (const character of body.characters ?? []) {
        if (!character.name) continue;
        characters.push({
          name: character.name,
          className: character.class || "Exile",
          level: character.level ?? 1,
          league: character.league || "Path of Exile 2",
          realm,
        });
      }
    } catch (e) {
      const message = (e as Error).message;
      if (message === "Karakter yok" || message === "Oyun verisi alınamadı") continue;
      if (message === "Oturum yenilenmeli") denied = true;
      else throw e;
    }
  }
  if (!characters.length && denied) throw Error("Oyun bağlantısı yenilenemedi. Tekrar bağlan.");
  return { account: row.account, characters };
}
export async function capture(
  db: DB,
  owner: string,
  realm: Realm,
  name: string,
  fetchImpl: Fetch = fetch,
) {
  const row = await authed(db, owner, fetchImpl);
  const body = await read<{ character?: OfficialCharacter }>(
    db,
    owner,
    "/character/" + realm + "/" + encodeURIComponent(name),
    fetchImpl,
  );
  const character = body.character;
  if (!character?.name) throw Error("Karakter yok");
  return save(db, owner, fromOfficial(character), profile.parse({
    name: character.name,
    league: character.league || "Path of Exile 2",
    platform: platformOf(realm),
    account: row.account,
  }));
}
