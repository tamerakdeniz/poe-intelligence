import { and, eq, sql } from "drizzle-orm";
import { createClient } from "@supabase/supabase-js";
import {
  accounts,
  characters as c,
  events as e,
  powers,
  profiles,
  requests,
  snapshots as s,
  tokens,
} from "./schema";
import { allowed } from "./auth";
import type { DB } from "./db";

const memberPowers = powers.slice(0, 3);
function adminAuth() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  ).auth.admin;
}
function userAuth() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  ).auth;
}
function passwordOf(value: string) {
  const password = value.trim();
  if (password.length < 8 || password.length > 72)
    throw Error("Parola 8 ile 72 karakter arasında olmalı");
  return password;
}
export async function membership(db: DB, id: string) {
  const [row] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, id))
    .limit(1);
  const admin = allowed(id) || row?.role === "admin";
  return {
    admin,
    active: admin || row?.status === "active",
    email: row?.email ?? "",
    status: row?.status ?? (admin ? "active" : "missing"),
    permissions: admin ? [...powers] : (row?.permissions ?? []),
  };
}
export async function ask(db: DB, email: string) {
  const [known] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1);
  if (known) throw Error("Bu adresin üyeliği var");
  const [existing] = await db
    .select()
    .from(requests)
    .where(eq(requests.email, email))
    .limit(1);
  if (existing?.status === "pending") return;
  if (existing?.status === "accepted") throw Error("Bu adresin üyeliği var");
  if (existing)
    await db
      .update(requests)
      .set({ status: "pending", created: new Date() })
      .where(eq(requests.id, existing.id));
  else await db.insert(requests).values({ email });
}
export async function roster(db: DB) {
  const pending = await db
    .select({ id: requests.id, email: requests.email, created: requests.created })
    .from(requests)
    .where(eq(requests.status, "pending"))
    .orderBy(requests.created);
  const users = await db
    .select({
      id: profiles.id,
      email: profiles.email,
      role: profiles.role,
      status: profiles.status,
      permissions: profiles.permissions,
      characters: sql<number>`count(${c.id})::int`,
    })
    .from(profiles)
    .leftJoin(c, eq(c.owner, profiles.id))
    .groupBy(profiles.id)
    .orderBy(profiles.email);
  const chars = await db
    .select({ id: c.id, owner: c.owner, name: c.name, league: c.league })
    .from(c)
    .orderBy(c.name);
  return { pending, users, characters: chars };
}
export async function accept(db: DB, request: string, password: string) {
  const [row] = await db
    .select()
    .from(requests)
    .where(and(eq(requests.id, request), eq(requests.status, "pending")))
    .limit(1);
  if (!row) throw Error("Talep yok");
  const { data, error } = await adminAuth().createUser({
    email: row.email,
    password: passwordOf(password),
    email_confirm: true,
  });
  if (error || !data.user) throw Error("Hesap açılamadı");
  await db
    .insert(profiles)
    .values({
      id: data.user.id,
      email: row.email,
      role: "member",
      status: "active",
      permissions: [...memberPowers],
    })
    .onConflictDoUpdate({
      target: profiles.id,
      set: { email: row.email, status: "active" },
    });
  await db
    .update(requests)
    .set({ status: "accepted" })
    .where(eq(requests.id, request));
}
export async function changeOwnPassword(
  email: string,
  id: string,
  current: string,
  next: string,
) {
  if (!email) throw Error("E-posta yok");
  const password = passwordOf(next);
  const client = userAuth();
  const signed = await client.signInWithPassword({ email, password: current });
  if (signed.error || signed.data.user?.id !== id || !signed.data.session)
    throw Error("Mevcut parola yanlış");
  const updated = await adminAuth().updateUserById(id, {
    password,
    email_confirm: true,
  });
  if (updated.error) throw Error("Parola kaydedilemedi");
  const again = await client.signInWithPassword({ email, password });
  if (!again.data.session) throw Error("Parola kaydedildi. Yeniden giriş yapın.");
  return again.data.session;
}
export async function setPassword(db: DB, id: string, password: string) {
  if (allowed(id)) throw Error("Yönetici parolası buradan değişmez");
  const [row] = await db
    .select({ id: profiles.id, role: profiles.role })
    .from(profiles)
    .where(and(eq(profiles.id, id), eq(profiles.role, "member")))
    .limit(1);
  if (!row) throw Error("Üye bulunamadı");
  const { error } = await adminAuth().updateUserById(id, {
    password: passwordOf(password),
    email_confirm: true,
  });
  if (error) throw Error("Parola kaydedilemedi");
}
export async function reject(db: DB, request: string) {
  await db
    .update(requests)
    .set({ status: "rejected" })
    .where(and(eq(requests.id, request), eq(requests.status, "pending")));
}
export async function grant(db: DB, id: string, permissions: string[]) {
  const chosen = powers.filter((p) => permissions.includes(p));
  const rows = await db
    .update(profiles)
    .set({ permissions: [...chosen] })
    .where(and(eq(profiles.id, id), eq(profiles.role, "member")))
    .returning();
  if (!rows.length) throw Error("Üye bulunamadı");
}
export async function suspend(db: DB, id: string, status: "active" | "suspended") {
  if (allowed(id)) throw Error("Yönetici askıya alınamaz");
  const rows = await db
    .update(profiles)
    .set({ status })
    .where(and(eq(profiles.id, id), eq(profiles.role, "member")))
    .returning();
  if (!rows.length) throw Error("Üye bulunamadı");
}
export async function dropCharacter(db: DB, owner: string, id: string) {
  if (allowed(owner)) throw Error("Yönetici arşivi buradan silinmez");
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ account: c.account })
      .from(c)
      .where(and(eq(c.owner, owner), eq(c.id, id)))
      .limit(1);
    if (!row) throw Error("Karakter yok");
    await tx.delete(e).where(and(eq(e.owner, owner), eq(e.character, id)));
    await tx.delete(s).where(and(eq(s.owner, owner), eq(s.character, id)));
    await tx.delete(c).where(and(eq(c.owner, owner), eq(c.id, id)));
    const [left] = await tx
      .select({ id: c.id })
      .from(c)
      .where(eq(c.account, row.account))
      .limit(1);
    if (!left)
      await tx.delete(accounts).where(eq(accounts.id, row.account));
  });
}
export async function wipe(db: DB, owner: string) {
  if (allowed(owner)) throw Error("Yönetici arşivi buradan silinmez");
  await db.transaction(async (tx) => {
    await tx.delete(e).where(eq(e.owner, owner));
    await tx.delete(s).where(eq(s.owner, owner));
    await tx.delete(c).where(eq(c.owner, owner));
    await tx.delete(accounts).where(eq(accounts.owner, owner));
    await tx.delete(tokens).where(eq(tokens.owner, owner));
  });
}
