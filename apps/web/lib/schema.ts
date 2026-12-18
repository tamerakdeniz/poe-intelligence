import {
  pgTable,
  uuid,
  text,
  timestamp,
  jsonb,
  integer,
  unique,
  index,
  foreignKey,
} from "drizzle-orm/pg-core";
const id = () => uuid().primaryKey().defaultRandom();
const owner = () => uuid("owner_id").notNull();
const created = () =>
  timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
export const powers = ["characters", "journal", "market", "api"] as const;
export const profiles = pgTable("profiles", {
  id: id(),
  email: text(),
  role: text().notNull().default("member"),
  status: text().notNull().default("active"),
  permissions: jsonb().$type<string[]>().notNull().default(["characters", "journal", "market"]),
  preferences: jsonb().notNull().default({}),
});
export const requests = pgTable("access_requests", {
  id: id(),
  email: text().notNull().unique(),
  created: created(),
  status: text().notNull().default("pending"),
});
export const accounts = pgTable(
  "game_accounts",
  {
    id: id(),
    owner: owner().references(() => profiles.id),
    name: text().notNull(),
    platform: text().notNull(),
  },
  (t) => [unique().on(t.owner, t.name, t.platform), unique().on(t.owner, t.id)],
);
export const characters = pgTable(
  "characters",
  {
    id: id(),
    owner: owner(),
    account: uuid().notNull(),
    name: text().notNull(),
    league: text().notNull(),
    share: text().unique(),
    code: text("import_code"),
  },
  (t) => [
    unique().on(t.owner, t.id),
    unique().on(t.account, t.name, t.league),
    foreignKey({
      columns: [t.owner, t.account],
      foreignColumns: [accounts.owner, accounts.id],
    }),
  ],
);
export const snapshots = pgTable(
  "character_snapshots",
  {
    id: id(),
    owner: owner(),
    character: uuid("character_id").notNull(),
    hash: text("content_hash").notNull(),
    source: text().notNull(),
    created: created(),
    summary: jsonb().notNull(),
    parser: text().notNull(),
    version: integer().notNull(),
    payload: jsonb().notNull(),
  },
  (t) => [
    unique().on(t.character, t.hash, t.source),
    index("history").on(t.owner, t.character, t.created),
    foreignKey({
      columns: [t.owner, t.character],
      foreignColumns: [characters.owner, characters.id],
    }),
  ],
);
// Typed event collections keep manual edits and movements append-only.
export const events = pgTable(
  "records",
  {
    id: id(),
    owner: owner(),
    character: uuid().notNull(),
    kind: text().notNull(),
    created: created(),
    data: jsonb().notNull(),
  },
  (t) => [
    index("records_by_kind").on(t.owner, t.character, t.kind, t.created),
    foreignKey({
      columns: [t.owner, t.character],
      foreignColumns: [characters.owner, characters.id],
    }),
  ],
);
export const tokens = pgTable(
  "api_tokens",
  {
    hash: text().primaryKey(),
    owner: owner().references(() => profiles.id),
    scope: text().notNull(),
    expires: timestamp({ withTimezone: true }).notNull(),
    revoked: timestamp({ withTimezone: true }),
  },
  (t) => [index("tokens_owner").on(t.owner)],
);
export const links = pgTable("game_links", {
  owner: uuid("owner_id")
    .primaryKey()
    .references(() => profiles.id),
  account: text().notNull(),
  access: text("access_token").notNull(),
  refresh: text("refresh_token").notNull(),
  expires: timestamp("expires_at", { withTimezone: true }).notNull(),
});
export const oauthStates = pgTable("oauth_states", {
  state: text().primaryKey(),
  owner: uuid("owner_id").notNull(),
  verifier: text().notNull(),
  expires: timestamp("expires_at", { withTimezone: true }).notNull(),
});
export const limits = pgTable("request_limits", {
  key: text().primaryKey(),
  until: timestamp({ withTimezone: true }).notNull(),
  count: integer().notNull(),
});
export const cache = pgTable("market_cache", {
  key: text().primaryKey(),
  until: timestamp({ withTimezone: true }).notNull(),
  etag: text(),
  data: jsonb(),
  failures: integer().default(0).notNull(),
});
