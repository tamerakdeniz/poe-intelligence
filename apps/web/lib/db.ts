import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { local } from "./auth";
import { createHash } from "node:crypto";
import { Stable } from "./stable";
export const hash = (v: unknown) =>
  createHash("sha256").update(Stable(v)).digest("hex");
function remote() {
  return drizzle(
    postgres(process.env.DATABASE_URL!, {
      prepare: false,
      max: 2,
      idle_timeout: 10,
      connect_timeout: 6,
      ssl: "require",
    }),
  );
}
export async function embedded(path?: string) {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const db = drizzle(new PGlite(path));
  await migrate(db, { migrationsFolder: "./drizzle" });
  return db;
}
export type DB =
  Awaited<ReturnType<typeof embedded>> | ReturnType<typeof remote>;
const scope = globalThis as typeof globalThis & { poedb?: Promise<DB> };
export function database() {
  if (!local() && !process.env.DATABASE_URL) throw Error("DB yapılandırılmadı");
  return (scope.poedb ??= local()
    ? embedded(
        process.env.LOCAL_DIR === "memory"
          ? undefined
          : process.env.LOCAL_DIR || ".local-poe",
      )
    : Promise.resolve(remote()));
}
