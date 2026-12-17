export function parseItem(text: string) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter((x) => x && !/^-{3,}$/.test(x));
  const rarity = lines[0]?.match(/^Rarity: (.+)/i)?.[1].toUpperCase() ?? null;
  const name = rarity ? lines[1] : null;
  const base =
    rarity && ["RARE", "UNIQUE"].includes(rarity)
      ? lines[2]
      : rarity === "NORMAL"
        ? name
        : null;
  const prop = (key: string) =>
    lines
      .find((x) => x.startsWith(key + ":"))
      ?.slice(key.length + 1)
      .trim();
  const value = (key: string) => {
    const n = parseFloat(prop(key) ?? "");
    return Number.isFinite(n) ? n : null;
  };
  const boundary = lines.findIndex((x) => x.startsWith("Implicits:"));
  const mods = lines
    .slice(
      boundary >= 0 ? boundary + 1 : base && base !== name ? 3 : rarity ? 2 : 0,
    )
    .map((raw, i) => {
      const tags = Array.from(raw.matchAll(/\{([^{}]+)\}/g), (m) => m[1]);
      const clean = raw.replace(/\{[^{}]+\}/g, "");
      const match = clean.match(
        /^([+-]?\d+(?:\.\d+)?)(%?) (?:to |increased )(.+)$/,
      );
      return {
        raw,
        tags,
        bonded: clean.startsWith("Bonded:"),
        implicit: i < (value("Implicits") ?? 0),
        unparsed: !match,
        value: match ? Number(match[1]) : null,
        percent: match?.[2] === "%",
        stat: match?.[3] ?? null,
      };
    });
  return {
    name: name ?? null,
    base: base ?? null,
    rarity,
    itemLevel: value("Item Level"),
    required: value("LevelReq") ?? value("Level"),
    quality: value("Quality"),
    armour: value("Armour"),
    es: value("Energy Shield"),
    evasion: value("Evasion Rating") ?? value("Evasion"),
    spirit: value("Spirit"),
    sockets: prop("Sockets") ?? null,
    runes: lines.filter((x) => x.startsWith("Rune:")).map((x) => x.slice(6)),
    mods,
    raw: lines.join("\n"),
  };
}
export type Item = ReturnType<typeof parseItem>;
