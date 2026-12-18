import { and, desc, eq, sql } from "drizzle-orm";
import {
  accounts,
  characters as c,
  profiles,
  snapshots as s,
  events as e,
} from "./schema";
import { hash, type DB } from "./db";
import { summary, type Summary } from "./analysis";
import type { Build } from "./parser";
import { z } from "zod";
export const seed = {
  account: "wynx#4956",
  platform: "PS5",
  name: "WynxuS",
  league: "Conquerors of Wraeclast",
};
export const label = z.string().trim().min(1).max(120);
export const profile = z.object({
  name: label,
  league: label,
  platform: label,
  account: label,
});
export const record = z.object({
  kind: z.enum([
    "stash",
    "tab",
    "currency",
    "trade",
    "quest",
    "goal",
    "note",
    "watch",
    "price",
    "backup",
    "planner",
    "alert",
    "priority",
  ]),
  name: label,
  status: z.string().max(80).optional(),
  category: z.string().max(80).optional(),
  unit: z.string().max(80).optional(),
  qty: z.coerce.number().optional(),
  price: z.coerce.number().nonnegative().optional(),
  note: z.string().max(80000).optional(),
  favorite: z.boolean().optional(),
  ref: z.string().max(128).optional(),
  source: z
    .enum(["manual", "build_planner", "poe_ninja_economy", "derived"])
    .default("manual"),
});
export type Entry = z.infer<typeof record>;
export type Row = { id: string; created: string; data: Entry };
export type Snapshot = {
  id: string;
  created: string;
  hash: string;
  summary: Summary;
  source: string;
};
export const own = (owner: string, id: string) =>
  and(eq(c.owner, owner), eq(c.id, id));
const roster = {
  id: c.id,
  name: c.name,
  league: c.league,
  platform: accounts.platform,
  account: accounts.name,
  share: c.share,
};
export async function list(db: DB, owner: string) {
  return db
    .select({
      ...roster,
      stored: sql<boolean>`${c.code} is not null`.as("stored"),
    })
    .from(c)
    .innerJoin(accounts, eq(accounts.id, c.account))
    .where(eq(c.owner, owner))
    .orderBy(c.name);
}
export async function keepCode(
  db: DB,
  owner: string,
  id: string,
  code: string,
) {
  await db.update(c).set({ code }).where(own(owner, id));
}
export async function keptCode(db: DB, owner: string, id: string) {
  const [row] = await db
    .select({ code: c.code })
    .from(c)
    .where(own(owner, id))
    .limit(1);
  return row?.code ?? null;
}
export async function directory(db: DB) {
  return db
    .select(roster)
    .from(c)
    .innerJoin(accounts, eq(accounts.id, c.account))
    .orderBy(c.name);
}
export async function characterOwner(db: DB, id: string) {
  const [row] = await db
    .select({ owner: c.owner })
    .from(c)
    .where(eq(c.id, id))
    .limit(1);
  return row?.owner ?? null;
}
type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
async function ensure(tx: Tx, owner: string, p: typeof seed) {
  await tx.insert(profiles).values({ id: owner }).onConflictDoNothing();
  await tx
    .insert(accounts)
    .values({ owner, name: p.account, platform: p.platform })
    .onConflictDoNothing();
  const [a] = await tx
    .select()
    .from(accounts)
    .where(
      and(
        eq(accounts.owner, owner),
        eq(accounts.name, p.account),
        eq(accounts.platform, p.platform),
      ),
    );
  await tx
    .insert(c)
    .values({ owner, account: a.id, name: p.name, league: p.league })
    .onConflictDoNothing();
  const [ch] = await tx
    .select()
    .from(c)
    .where(
      and(
        eq(c.owner, owner),
        eq(c.account, a.id),
        eq(c.name, p.name),
        eq(c.league, p.league),
      ),
    );
  return ch.id;
}
function insert(
  tx: Tx,
  owner: string,
  character: string,
  b: Build,
  created?: Date,
) {
  return tx
    .insert(s)
    .values({
      owner,
      character,
      created,
      hash: hash(b),
      payload: b,
      source: b.source,
      parser: b.parser,
      version: b.schema,
      summary: {
        ...summary(b),
        gear: Object.fromEntries(
          b.equipment.map((i) => [i.slot, hash(i.raw).slice(0, 16)]),
        ),
      },
    })
    .onConflictDoNothing()
    .returning();
}
export async function save(db: DB, owner: string, b: Build, p = seed) {
  return db.transaction(async (tx) => {
    const character = await ensure(tx, owner, p);
    const added = await insert(tx, owner, character, b);
    return { character, added: !!added.length };
  });
}
export async function history(db: DB, owner: string, id: string, page = 0) {
  return db
    .select({
      id: s.id,
      summary: sql<Summary>`${s.summary} - 'gear'`,
      created: s.created,
      source: s.source,
      hash: s.hash,
    })
    .from(s)
    .where(and(eq(s.owner, owner), eq(s.character, id)))
    .orderBy(desc(s.created), desc(s.id))
    .limit(25)
    .offset(page * 25);
}
export async function build(
  db: DB,
  owner: string,
  id: string,
  snapshot?: string,
) {
  const [r] = await db
    .select({ payload: s.payload })
    .from(s)
    .where(
      and(
        eq(s.owner, owner),
        eq(s.character, id),
        snapshot ? eq(s.id, snapshot) : undefined,
      ),
    )
    .orderBy(desc(s.created), desc(s.id))
    .limit(1);
  return r?.payload as Build | undefined;
}
export async function records(
  db: DB,
  owner: string,
  id: string,
  kind?: string,
) {
  return db
    .select({ id: e.id, created: e.created, data: e.data })
    .from(e)
    .where(
      and(
        eq(e.owner, owner),
        eq(e.character, id),
        kind ? eq(e.kind, kind) : undefined,
      ),
    )
    .orderBy(desc(e.created))
    .limit(500);
}
export async function append(
  db: DB,
  owner: string,
  character: string,
  rows: Entry[],
) {
  await db
    .insert(e)
    .values(rows.map((data) => ({ owner, character, kind: data.kind, data })));
}
export async function series(
  db: DB,
  owner: string,
  id: string,
  key: string,
  page: number,
) {
  if (key === "Equipment") {
    const points = await db
      .select({
        created: s.created,
        gear: sql<Record<string, string>>`${s.summary}->'gear'`,
      })
      .from(s)
      .where(and(eq(s.owner, owner), eq(s.character, id)))
      .orderBy(desc(s.created))
      .limit(51)
      .offset(page * 50);
    return points.slice(0, 50).map(({ created, gear }, i) => {
      const prev = points[i + 1]?.gear;
      return {
        created,
        value:
          prev && gear
            ? [...new Set([...Object.keys(prev), ...Object.keys(gear)])].filter(
                (k) => prev[k] !== gear[k],
              ).length
            : null,
      };
    });
  }
  return db
    .select({
      created: s.created,
      value:
        key === "Level"
          ? sql`${s.summary}->'level'`
          : sql`${s.summary}->'stats'->${key}::text`,
    })
    .from(s)
    .where(and(eq(s.owner, owner), eq(s.character, id)))
    .orderBy(desc(s.created))
    .limit(50)
    .offset(page * 50);
}
export async function backup(db: DB, owner: string) {
  const data = await db.transaction(
    async (tx) => ({
      version: 1,
      owner,
      created: new Date().toISOString(),
      characters: await tx
        .select({
          id: c.id,
          name: c.name,
          league: c.league,
          platform: accounts.platform,
          account: accounts.name,
        })
        .from(c)
        .innerJoin(accounts, eq(c.account, accounts.id))
        .where(eq(c.owner, owner)),
      snapshots: await tx
        .select({
          character: s.character,
          created: s.created,
          payload: s.payload,
          hash: s.hash,
        })
        .from(s)
        .where(eq(s.owner, owner)),
      records: await tx
        .select({
          character: e.character,
          created: e.created,
          data: e.data,
          id: e.id,
        })
        .from(e)
        .where(eq(e.owner, owner)),
    }),
    { isolationLevel: "repeatable read" },
  );
  return { data, checksum: hash(data) };
}
const uuid = z.string().uuid();
const base = z.object({ character: uuid, created: z.coerce.date() });
const archive = z.object({
  version: z.literal(1),
  owner: uuid,
  characters: z.array(profile.extend({ id: uuid })),
  records: z.array(base.extend({ id: uuid, data: record })),
  snapshots: z.array(
    base.extend({
      hash: z.string(),
      payload: z
        .object({
          schema: z.literal(1),
          parser: z.literal("1.0"),
          source: z.literal("pob_import"),
          level: z.number(),
          className: label,
          player: z.record(z.string(), z.number().nullable()),
          minion: z.record(z.string(), z.number().nullable()),
          equipment: z.array(
            z
              .object({
                slot: label,
                raw: z.string(),
                name: label,
                base: z.string().nullable(),
                mods: z.array(z.object({ raw: z.string() }).passthrough()),
              })
              .passthrough(),
          ),
          skills: z.array(
            z
              .object({ gems: z.array(z.object({}).passthrough()) })
              .passthrough(),
          ),
          nodes: z.array(z.number()),
          jewels: z.array(z.object({}).passthrough()),
        })
        .passthrough(),
    }),
  ),
});
export async function restore(
  db: DB,
  owner: string,
  input: unknown,
  commit = false,
) {
  const { checksum, data } = z
    .object({ checksum: z.string(), data: z.unknown() })
    .parse(input);
  const a = archive.parse(data);
  if (
    owner !== a.owner ||
    checksum !== hash(data) ||
    a.snapshots.some((x) => x.hash !== hash(x.payload))
  )
    throw Error("Yedek doğrulanamadı");
  const preview = {
    characters: a.characters.length,
    snapshots: a.snapshots.length,
    records: a.records.length,
    checksum,
  };
  if (!commit) return preview;
  return db.transaction(async (tx) => {
    const ids = new Map<string, string>();
    for (const ch of a.characters) ids.set(ch.id, await ensure(tx, owner, ch));
    let added = 0;
    for (const x of a.snapshots)
      added += (
        await insert(
          tx,
          owner,
          ids.get(x.character)!,
          x.payload as Build,
          x.created,
        )
      ).length;
    for (const x of a.records)
      await tx
        .insert(e)
        .values({
          ...x,
          character: ids.get(x.character)!,
          owner,
          kind: x.data.kind,
        })
        .onConflictDoNothing();
    return { ...preview, added };
  });
}
