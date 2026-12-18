import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import journal from "../drizzle/meta/_journal.json";

const migration = (tag: string) => readFileSync(`drizzle/${tag}.sql`, "utf8");
const clients = ["anon", "authenticated"];
const protectedTables = ["access_requests", "oauth_states", "game_links"];

test("server-only migration protects existing rows and future tables", async () => {
  const db = new PGlite();
  const rows = async (query: string) => (await db.query(query)).rows;
  const snapshot = () =>
    Promise.all(
      [
        ...protectedTables,
        "character_snapshots",
        "characters",
        "game_accounts",
        "profiles",
      ].map((table) => rows("select * from public." + table)),
    );
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    `);
    for (const entry of journal.entries.slice(0, 4))
      await db.exec(migration(entry.tag));
    const uid = "00000000-0000-4000-8000-000000000009";
    await db.exec(`
      insert into profiles(id,role) values ('${uid}', 'admin');
      insert into access_requests(email) values ('test@example.invalid');
      insert into oauth_states values ('nonce','${uid}','verifier',now());
      insert into game_links values ('${uid}','acct','access','refresh',now());
      insert into game_accounts values ('${uid}','${uid}','acct','pc');
      insert into characters(id,owner_id,account,name,league,import_code)
        values ('${uid}','${uid}','${uid}','example','test','private');
      insert into character_snapshots(owner_id,character_id,content_hash,source,summary,parser,version,payload)
        values ('${uid}','${uid}','hash','test','{}','test',1,'{}');
      set "request.jwt.claim.sub" = '${uid}';
    `);
    const before = await snapshot();
    for (const role of clients) {
      await db.exec("set role " + role);
      for (const table of protectedTables)
        expect(await rows("select * from " + table)).toHaveLength(1);
      await db.exec("reset role");
    }
    const sql = migration("0004_server_only_rls");
    await db.exec("begin; " + sql + "\nrollback;");
    expect(await snapshot()).toEqual(before);
    expect(
      await rows(
        "select has_table_privilege('anon','game_links','SELECT') as allowed",
      ),
    ).toEqual([{ allowed: true }]);
    for (let i = 0; i < 2; i++) await db.exec("begin; " + sql + "\ncommit;");
    expect(await snapshot()).toEqual(before);
    await db.exec("create table public.future_table (id int)");
    expect(
      await rows(`select relname from pg_class
      where relnamespace='public'::regnamespace and relkind='r'
      and relname <> 'future_table' and not relrowsecurity`),
    ).toEqual([]);
    for (const role of clients) {
      expect(
        await rows(`select relname from pg_class
        where relnamespace='public'::regnamespace and relkind='r' and
        (has_table_privilege('${role}',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
         or has_any_column_privilege('${role}',oid,'SELECT,INSERT,UPDATE,REFERENCES'))`),
      ).toEqual([]);
      await db.exec("set role " + role);
      for (const table of protectedTables) {
        for (const query of [
          "select * from " + table,
          "delete from " + table,
          "insert into " + table + " default values",
          "truncate " + table,
          "update " +
            table +
            " set " +
            (table === "access_requests"
              ? "status=status"
              : "expires_at=now()"),
        ])
          await expect(db.exec(query)).rejects.toMatchObject({ code: "42501" });
        await db.exec(`reset role;
          grant select,insert,delete on ${table} to ${role};
          create policy accidental_allow on ${table} for all to ${role} using(true) with check(true);
          set role ${role};`);
        expect(await rows("select * from " + table)).toEqual([]);
        expect(await rows("delete from " + table + " returning *")).toEqual([]);
        const insert = {
          access_requests:
            "insert into access_requests(email) values ('other@example.invalid')",
          oauth_states: `insert into oauth_states values ('second','${uid}','secret',now())`,
          game_links: `insert into game_links values ('${uid}','acct','new','new',now()) on conflict do nothing`,
        }[table]!;
        await expect(db.exec(insert)).rejects.toMatchObject({ code: "42501" });
        await db.exec(`reset role; drop policy accidental_allow on ${table};
          revoke all on ${table} from ${role}; set role ${role};`);
      }
      await db.exec("reset role");
    }
    expect(await snapshot()).toEqual(before);
    await db.exec(`update access_requests set status='approved';
      update game_links set access_token='renewed';`);
    expect(
      await rows(
        "delete from oauth_states where state='nonce' returning verifier",
      ),
    ).toEqual([{ verifier: "verifier" }]);
  } finally {
    await db.close();
  }
}, 30000);
