import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
export const local = () =>
  process.env.NODE_ENV !== "production" &&
  !process.env.VERCEL &&
  !process.env.DATABASE_URL;
export const demo = "00000000-0000-4000-8000-000000000001";
export function allowed(id: string) {
  return (process.env.OWNER_IDS || "")
    .split(",")
    .slice(0, process.env.ENABLE_MULTI_USER === "true" ? undefined : 1)
    .includes(id);
}
function auth() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  ).auth;
}
const hostCookie = {
  httpOnly: true,
  secure: true,
  sameSite: "strict" as const,
  path: "/",
};
export async function remember(token: string, maxAge: number) {
  (await cookies()).set("__Host-poe", token, { ...hostCookie, maxAge });
}
export async function forget() {
  (await cookies()).set("__Host-poe", "", { ...hostCookie, maxAge: 0 });
}
export async function identity() {
  if (local()) return demo;
  const token = (await cookies()).get("__Host-poe")?.value;
  if (!token) return null;
  const {
    data: { user },
  } = await auth().getUser(token);
  return user?.id ?? null;
}
export async function login(
  email: string,
  password: string,
  permit?: (id: string) => Promise<boolean>,
) {
  const { data } = await auth().signInWithPassword({ email, password });
  const id = data.session?.user.id;
  if (!data.session || !id || !(permit ? await permit(id) : allowed(id)))
    return false;
  await remember(data.session.access_token, data.session.expires_in);
  return true;
}
