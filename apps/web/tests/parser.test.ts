import { readFileSync, existsSync } from "node:fs";
import { describe, test, expect } from "vitest";
import { decode, parse, planner } from "../lib/parser";
import { extractInput, poeNinjaUrl, rawUrl, resolveCode } from "../lib/pob";
import { encode, sample } from "./sample";
const file = "../../fixtures/wynxus-pob-import.txt";
describe.skipIf(!existsSync(file))("WynxuS", () => {
  test("gerçek PoB2 verisi", () => {
    const code = readFileSync(file, "utf8");
    expect(Buffer.byteLength(decode(code))).toBe(41852);
    const x = parse(code);
    expect(x).toEqual(parse(code));
    expect(x).toMatchObject({
      level: 71,
      className: "Witch",
      ascendClassName: "Infernalist",
      activeItemSet: 1,
      weaponSet: 1,
      main: 5,
      format: "0_1",
      treeVersion: "1_0",
      player: {
        Life: 1374,
        EnergyShield: 1217,
        Mana: 968,
        Spirit: 359,
        SpiritReserved: 109,
        SpiritUnreserved: 250,
        Armour: 896,
        Evasion: 645,
        ChaosResist: 13,
        FireResist: 75,
        ColdResist: 75,
        LightningResist: 75,
        CombinedDPS: 0,
        TotalEHP: 4713.4358497045,
        EffectiveMovementSpeedMod: 1.248,
      },
      minion: {
        Life: 1377,
        CombinedDPS: 3663.1964488616,
        TotalDPS: 3423.4688308583,
      },
    });
    expect(x.equipment.map((i) => [i.slot, i.name])).toEqual([
      ["Weapon 1", "Hypnotic Crack"],
      ["Weapon 2", "Paradox Charm"],
      ["Helmet", "Plague Peak"],
      ["Body Armour", "Soul Mantle"],
      ["Gloves", "Behemoth Grasp"],
      ["Boots", "Invasion League"],
      ["Amulet", "Fate Charm"],
      ["Ring 1", "Dragon Grip"],
      ["Ring 2", "Evergrasping Ring"],
      ["Belt", "Umbilicus Immortalis"],
      ["Charm 1", "Floral Staunching Charm of the Doctor"],
      ["Charm 2", "Sprouting Dousing Charm of the Medic"],
      ["Flask 1", "Seething Transcendent Life Flask of the Bountiful"],
      ["Flask 2", "Simmering Ultimate Mana Flask of the Practitioner"],
    ]);
    expect(x.equipment[0]).toMatchObject({
      spirit: 148,
      runes: ["Primate Idol"],
      base: "Rattling Sceptre",
    });
    expect(x.equipment[2].mods[0].raw).toBe(
      "{enchant}{rune}Bonded: +20 to maximum Life",
    );
    expect(x.jewels).toMatchObject([
      { id: 1, node: 29123, name: "Cataclysm Shine", base: "Sapphire" },
    ]);
    expect(x.nodes).toHaveLength(100);
    expect(x.nodes).toContain(29123);
    expect(x.skills.map((g) => g.gems[0].name)).toEqual([
      "Summon Infernal Hound",
      "Skeletal Warrior",
      "Enfeeble",
      "Skeletal Arsonist",
      "Raging Spirits",
      "Flame Wall",
      "Pain Offering",
      "Unearth",
      "Elemental Weakness",
      "Convalescence",
    ]);
    expect(x.skills.flatMap((g) => g.gems)).toHaveLength(45);
    expect(x.skills[3].gems[0]).toMatchObject({ level: 14, quality: 20 });
    expect(x.skills[0].gems[1]).toMatchObject({
      support: true,
      name: "Meat Shield II",
    });
    expect(x.quests.length).toBeGreaterThan(0);
  });
});
test("aktif, boş ve alternatif yuvalar", () => {
  const x = parse(encode(sample));
  expect(x.equipment).toMatchObject([
    { name: "Örnek", mods: [{ tags: ["rune"] }] },
  ]);
  expect(x.alternatives[0].slots[0].name).toBe("Boots");
  expect(planner('{"plan":1}').equipment).toBeNull();
});
test.each([
  "!",
  "AAAA",
  encode("<a>"),
  encode("<!DOCTYPE x><x/>"),
  encode("x".repeat(4194305)),
  encode(sample.replace("0_1", "9")),
  encode(sample.replace('activeItemSet="2"', "")),
  encode(sample.replace('Item id="2"', 'Item id="1"')),
  encode(sample.replace('itemId="1"', 'itemId="8"')),
])("bozuk girdi %#", (s) => expect(() => parse(s)).toThrow());
test("aktif silah grubu ve kullanılmayan eşya", () => {
  const code = sample
    .replace(
      '<ItemSet id="2">',
      '<ItemSet id="2" weaponSet="2"><Slot name="Weapon 1" itemId="1"/><Slot name="Weapon 1 Swap" itemId="2"/>',
    )
    .replace("</Items>", '<Item id="3">Rarity: NORMAL\nStash</Item></Items>');
  const x = parse(encode(code));
  expect(x.swap.map((i) => i.id)).toEqual([1]);
  expect(x.equipment.map((i) => i.id)).toEqual([2, 1]);
  expect(x.unused.map((i) => i.id)).toEqual([3]);
});
test.skipIf(!existsSync(file))(
  "gerçek XML ile tam veri karşılaştırması",
  async () => {
    const input = readFileSync(file, "utf8");
    const b = parse(input);
    const { execFileSync } = await import("node:child_process");
    const reference = JSON.parse(
      execFileSync("python3", ["tests/reference.py", file], {
        encoding: "utf8",
      }),
    );
    const { SpiritReserved, ...stats } = b.player;
    expect(SpiritReserved).toBe(109);
    expect({
      stats,
      minion: b.minion,
      nodes: b.nodes,
      equipment: b.equipment.map((x) => [x.slot, x.id, x.raw]),
      jewels: b.jewels.map((x) => [x.node, x.id, x.raw]),
      skills: b.skills.map((x) =>
        x.gems.map((g) => [g.name, g.level, g.quality, g.enabled]),
      ),
      quests: b.quests,
    }).toEqual(reference);
    if (process.env.WRITE_LOCAL_REPORT === "1") {
      const { writeFileSync } = await import("node:fs");
      writeFileSync(
        "../../fixtures/wynxus.normalized.json",
        JSON.stringify(b, null, 2),
        { mode: 0o600 },
      );
    }
  },
);
test("ham XML ve paylaşım bağlantısı desteği", async () => {
  const fromXml = parse('<?xml version="1.0" encoding="UTF-8"?>\n' + sample);
  expect(fromXml).toEqual(parse(encode(sample)));
  expect(() => parse("<!DOCTYPE x><PathOfBuilding2/>")).toThrow();
  expect(() => parse("<" + "x".repeat(4 * 1024 * 1024))).toThrow();

  expect(rawUrl("https://pobb.in/eQVFNoqVZrza")).toBe(
    "https://pobb.in/eQVFNoqVZrza/raw",
  );
  expect(rawUrl("https://www.pobb.in/eQVFNoqVZrza/raw/")).toBe(
    "https://pobb.in/eQVFNoqVZrza/raw",
  );
  expect(rawUrl("pobb.in/eQVFNoqVZrza")).toBe(
    "https://pobb.in/eQVFNoqVZrza/raw",
  );
  expect(rawUrl("https://pastebin.com/AbCd1234")).toBe(
    "https://pastebin.com/raw/AbCd1234",
  );
  expect(rawUrl("https://pastebin.com/raw/AbCd1234")).toBe(
    "https://pastebin.com/raw/AbCd1234",
  );
  expect(rawUrl(encode(sample))).toBeNull();
  expect(rawUrl(sample)).toBeNull();
  expect(() => rawUrl("https://evil.example.com/abc")).toThrow();
  expect(() => rawUrl("https://pobb.in/a/b/c")).toThrow();

  const encoded = encode(sample);
  expect(
    extractInput(`Import Code for Path of Building\n\n${encoded}\n`),
  ).toBe(encoded);
  expect(
    extractInput("Build linki: https://pobb.in/eQVFNoqVZrza kontrol"),
  ).toBe("https://pobb.in/eQVFNoqVZrza");
  expect(
    poeNinjaUrl({
      account: "wynx#4956",
      league: "Conquerors of Wraeclast",
      name: "WynxuS",
    }),
  ).toBe(
    "https://poe.ninja/poe2/profile/wynx-4956/conquerorsofwraeclast/character/WynxuS",
  );
  expect(poeNinjaUrl({ account: "wynx#4956" })).toBe(
    "https://poe.ninja/poe2/profile/wynx-4956",
  );
  expect(poeNinjaUrl()).toBe("https://poe.ninja/poe2/builds");

  const fetched = await resolveCode("https://pobb.in/eQVFNoqVZrza", async (url) => {
    expect(url).toBe("https://pobb.in/eQVFNoqVZrza/raw");
    return new Response(encoded, { status: 200 });
  });
  expect(parse(fetched)).toEqual(fromXml);
  await expect(
    resolveCode("https://pobb.in/eQVFNoqVZrza", async () => new Response("", { status: 404 })),
  ).rejects.toThrow();
});
