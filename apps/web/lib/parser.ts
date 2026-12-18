import { inflateSync } from "node:zlib";
import { SaxesParser } from "saxes";
import { z } from "zod";
import { parseItem } from "./item";
type Attr = Record<string, string>;
type Node = { tag: string; a: Attr; text: string; children: Node[] };
function fail(reason: string): never {
  throw new Error(reason);
}
const all = (n: Node | undefined, tag: string) =>
  n?.children.filter((x) => x.tag === tag) ?? [];
const one = (n: Node | undefined, tag: string) => all(n, tag)[0];
const integer = (s: string) => z.coerce.number().int().nonnegative().parse(s);
const optional = (s: string) => (s == null || s === "nil" ? null : integer(s));
export function decode(input: string) {
  const s = input.trim();
  if (
    s.length > 700000 ||
    !s ||
    !/^[-_A-Za-z0-9]+={0,2}$/.test(s) ||
    (s.includes("=") && s.length % 4)
  )
    fail("Geçersiz Base64URL");
  const b = Buffer.from(s, "base64url");
  if (b.toString("base64url") !== s.replace(/=+$/, ""))
    fail("Geçersiz Base64URL");
  if (b.length > 512 * 1024) fail("Sıkıştırılmış veri çok büyük");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(
      inflateSync(b, { maxOutputLength: 4 * 1024 * 1024 }),
    );
  } catch {
    fail("zlib veya UTF-8 hatası ya da 4 MiB sınırı aşıldı");
  }
}
function xml(text: string) {
  const root: Node = { tag: "", a: {}, text: "", children: [] },
    stack = [root];
  let count = 0;
  const p = new SaxesParser();
  p.on("doctype", () => fail("DTD yasak"));
  p.on("opentag", (t) => {
    if (++count > 50000 || stack.length > 48) fail("XML sınırı");
    const n: Node = {
      tag: t.name,
      a: { ...t.attributes },
      text: "",
      children: [],
    };
    stack.at(-1)!.children.push(n);
    stack.push(n);
  });
  const append = (s: string) => {
    stack.at(-1)!.text += s;
  };
  p.on("text", append);
  p.on("cdata", append);
  p.on("closetag", () => {
    stack.pop();
  });
  try {
    p.write(text).close();
  } catch {
    fail("XML geçersiz veya güvenli değil");
  }
  return one(root, "PathOfBuilding2") ?? fail("PathOfBuilding2 bekleniyor");
}
export function parse(input: string) {
  const trimmed = input.trim();
  if (trimmed.startsWith("<") && Buffer.byteLength(trimmed, "utf8") > 4 * 1024 * 1024)
    fail("XML 4 MiB sınırını aştı");
  const root = xml(trimmed.startsWith("<") ? trimmed : decode(trimmed)),
    b = one(root, "Build") ?? fail("Build eksik");
  const format = b.a.targetVersion;
  if (format !== "0_1") fail("Desteklenmeyen Path of Building sürümü");
  const meta = z
    .object({
      level: z.coerce.number().int().min(1).max(100),
      className: z.string().min(1),
      ascendClassName: z.string().optional(),
    })
    .parse(b.a);
  const stats = (tag: string): Record<string, number | null> =>
    Object.fromEntries(
      all(b, tag).map(({ a }) => [
        a.stat,
        a.value?.trim() && Number.isFinite(+a.value) ? +a.value : null,
      ]),
    );
  const items = one(root, "Items") ?? fail("Items eksik");
  const defs = new Map<number, ReturnType<typeof parseItem>>();
  for (const n of all(items, "Item")) {
    const id = integer(n.a.id);
    if (!id || defs.has(id)) fail("Tekrarlanan veya geçersiz item ID");
    const item = parseItem(n.text);
    if (!item.rarity || !item.name) fail("Item geçersiz");
    defs.set(id, item);
  }
  let expanded = 0;
  const used = new Set<number>();
  const resolve = (n: Node) => {
    const id = integer(n.a.itemId);
    const item = defs.get(id) ?? fail("Item bulunamadı");
    used.add(id);
    expanded += item.raw.length;
    if (expanded > 400000 || used.size > 1000) fail("Item referans sınırı");
    return { id, ...item };
  };
  const weaponSet = z.coerce
    .number()
    .int()
    .min(1)
    .max(3)
    .parse(
      all(items, "ItemSet").find((n) => n.a.id === items.a.activeItemSet)?.a
        .weaponSet ??
        items.a.weaponSet ??
        "1",
    );
  if (all(items, "Item").length > 1000) fail("Item sayısı sınırı");
  const sets = all(items, "ItemSet").map((n) => ({
    id: integer(n.a.id),
    title: n.a.title ?? null,
    slots: all(n, "Slot")
      .filter((x) => integer(x.a.itemId) > 0)
      .map((x) => {
        const slot = z.string().min(1).parse(x.a.name);
        return {
          slot,
          active: x.a.active !== "false",
          weapon: slot.startsWith("Weapon ")
            ? slot.endsWith(" Swap")
              ? 2
              : Number(slot.match(/ Set (\d+)$/)?.[1] ?? 1)
            : null,
          ...resolve(x),
        };
      }),
  }));
  const set =
    sets.find((s) => s.id === Number(items.a.activeItemSet)) ??
    fail("Aktif ItemSet bulunamadı");
  if (new Set(sets.map((s) => s.id)).size !== sets.length)
    fail("Tekrarlanan ItemSet");
  const tree = one(root, "Tree"),
    spec = all(tree, "Spec")[integer(tree?.a.activeSpec ?? "1") - 1];
  if (tree && !spec) fail("Aktif pasif ağacı eksik");
  const nodes = spec?.a.nodes?.split(",").filter(Boolean).map(integer) ?? [];
  const jewels = all(one(spec, "Sockets"), "Socket")
    .filter((x) => integer(x.a.itemId) > 0)
    .map((x) => ({ node: integer(x.a.nodeId), ...resolve(x) }));
  const sk = one(root, "Skills"),
    group =
      all(sk, "SkillSet").find((x) => x.a.id === sk?.a.activeSkillSet) ?? sk;
  if (all(sk, "SkillSet").length && group === sk) fail("Aktif SkillSet eksik");
  const skills = all(group, "Skill").map((x) => ({
    attributes: x.a,
    enabled: x.a.enabled !== "false",
    gems: all(x, "Gem").map(({ a }) => ({
      name: a.nameSpec || a.skillId || null,
      level: optional(a.level),
      quality: optional(a.quality),
      enabled: a.enabled !== "false",
      support: /SupportGem/.test(a.gemId),
      attributes: a,
    })),
  }));
  const config = one(root, "Config");
  const inputs = all(
    all(config, "ConfigSet").find(
      (x) => x.a.id === config?.a.activeConfigSet,
    ) ?? config,
    "Input",
  ).map((x) => x.a);
  const player = stats("PlayerStat");
  if (
    player.Spirit != null &&
    player.SpiritUnreserved != null &&
    player.SpiritReserved == null
  )
    player.SpiritReserved = player.Spirit - player.SpiritUnreserved;
  const output = {
    source: "pob_import" as const,
    parser: "1.0",
    schema: 1,
    game: "PoE2",
    patch: null,
    engine: "PoB2",
    engineVersion: b.a.version ?? null,
    sourceTime: null,
    verification: "export",
    format,
    ...meta,
    main: optional(b.a.mainSocketGroup),
    player,
    minion: stats("MinionStat"),
    activeItemSet: set.id,
    itemSetTitle: set.title,
    unused: Array.from(defs)
      .filter(([id]) => !used.has(id))
      .map(([id, item]) => ({ id, ...item })),
    weaponSet,
    equipment: set.slots.filter((x) => !x.weapon || x.weapon === weaponSet),
    swap: set.slots.filter((x) => x.weapon && x.weapon !== weaponSet),
    alternatives: sets.filter((x) => x !== set),
    jewels,
    skills,
    nodes,
    treeVersion: spec?.a.treeVersion ?? null,
    overrides: one(spec, "Overrides")?.children.map((x) => x.a) ?? [],
    inputs,
    quests: inputs.filter((x) => x.name?.startsWith("quest")),
    calculations: all(one(root, "Calcs"), "Input").map((x) => x.a),
  };
  if (Buffer.byteLength(JSON.stringify(output)) > 2000000)
    fail("Normalize veri sınırı");
  return output;
}
export type Build = ReturnType<typeof parse>;
export function planner(input: string) {
  const plan = z.record(z.string(), z.unknown()).parse(JSON.parse(input));
  if (!Object.keys(plan).length) fail("Plan boş");
  return {
    source: "build_planner",
    verification: "unverified",
    plan,
    equipment: null,
  };
}
