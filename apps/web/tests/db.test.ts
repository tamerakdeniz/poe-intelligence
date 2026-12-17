import { test, expect } from "vitest";
import { embedded } from "../lib/db";
import { parse } from "../lib/parser";
import { encode, sample } from "./sample";
import {
  save,
  history,
  backup,
  restore,
  append,
  build,
  list,
  series,
} from "../lib/store";
import { diff } from "../lib/analysis";
import { demo } from "../lib/auth";
import { randomUUID } from "node:crypto";
test("eşzamanlı kayıt, izolasyon, geçmiş, geri yükleme", async () => {
  const db = await embedded(),
    b = parse(encode(sample)),
    other = randomUUID();
  const results = await Promise.all([save(db, demo, b), save(db, demo, b)]);
  expect(results.filter((x) => x.added)).toHaveLength(1);
  const id = results[0].character;
  expect(await build(db, other, id)).toBeUndefined();
  await expect(
    append(db, other, id, [{ name: "Bad", kind: "quest", source: "manual" }]),
  ).rejects.toThrow();
  const next = { ...b, level: 43 };
  await save(db, demo, next);
  expect(diff(b, next).changes).toHaveLength(1);
  const rows = await history(db, demo, id);
  expect(rows.map((x) => x.summary.level)).toEqual([43, 42]);
  expect(JSON.stringify(rows).length).toBeLessThan(2200);
  expect((await series(db, demo, id, "Life", 0))[0].value).toBe(400);
  await append(db, demo, id, [{ name: "A", kind: "stash", source: "manual" }]);
  const data = JSON.parse(JSON.stringify(await backup(db, demo)));
  expect((await restore(db, demo, data)).snapshots).toBe(2);
  await expect(restore(db, other, data, true)).rejects.toThrow();
  const target = await embedded();
  expect(await restore(target, demo, data, true)).toMatchObject({ added: 2 });
  expect(await restore(target, demo, data, true)).toMatchObject({ added: 0 });
  expect((await backup(target, demo)).data.records).toHaveLength(1);
  await expect(
    save(db, other, { ...b, parser: undefined as unknown as string }),
  ).rejects.toThrow();
  expect(await list(db, other)).toEqual([]);
  data.data.records = [];
  await expect(restore(db, demo, data)).rejects.toThrow();
  await db.$client.close();
  await target.$client.close();
}, 30000);
test("WynxuS yedeğinin bağımsız veritabanında doğrulanması", async (ctx) => {
  const { existsSync, readFileSync } = await import("node:fs");
  const file = "../../fixtures/wynxus-pob-import.txt";
  if (!existsSync(file)) return ctx.skip();
  const db = await embedded(),
    target = await embedded();
  const b = parse(readFileSync(file, "utf8"));
  await save(db, demo, b);
  const data = JSON.parse(JSON.stringify(await backup(db, demo)));
  await restore(target, demo, data, true);
  const [ch] = await list(target, demo);
  expect(await build(target, demo, ch.id)).toEqual(b);
  expect(
    (await series(target, demo, ch.id, "Equipment", 0))[0].value,
  ).toBeNull();
  const [row] = await history(target, demo, ch.id);
  console.log(
    "WynxuS bytes",
    JSON.stringify(row).length,
    JSON.stringify(b).length,
  );
  await db.$client.close();
  await target.$client.close();
}, 30000);
