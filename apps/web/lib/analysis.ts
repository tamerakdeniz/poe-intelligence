import type { Build } from "./parser";
import { parseItem, type Item } from "./item";
export function summary(b: Build) {
  const { level, className, ascendClassName, player, minion, engineVersion } =
    b;
  return {
    level,
    className,
    ascendClassName: ascendClassName ?? null,
    engineVersion,
    selected: b.skills[(b.main ?? 0) - 1]?.gems[0]?.name ?? null,
    stats: {
      ...Object.fromEntries(
        "Life EnergyShield Mana Spirit SpiritReserved SpiritUnreserved Armour Evasion FireResist ColdResist LightningResist ChaosResist TotalEHP EffectiveMovementSpeedMod CombinedDPS"
          .split(" ")
          .map((k) => [k, player[k] ?? null]),
      ),
      MinionDPS: minion.CombinedDPS ?? null,
      MinionLife: minion.Life ?? null,
    } as Record<string, number | null>,
  };
}
export type Summary = ReturnType<typeof summary>;
export function diff(a: Build, b: Build) {
  const index = (x: Build): Record<string, unknown> => ({
    Level: x.level,
    ...x.player,
    ...Object.fromEntries(
      Object.entries(x.minion).map(([k, v]) => ["Minion " + k, v]),
    ),
    ...Object.fromEntries(x.equipment.map((i) => [i.slot, i.raw])),
    ...Object.fromEntries(x.jewels.map((i) => ["Jewel " + i.node, i.raw])),
    ...Object.fromEntries(x.skills.map((g, i) => ["Skill " + (i + 1), g])),
    ...Object.fromEntries(x.nodes.map((n) => ["Passive " + n, true])),
  });
  const l = index(a),
    r = index(b);
  return {
    warning:
      a.engineVersion !== b.engineVersion || a.treeVersion !== b.treeVersion
        ? "Hesaplama veya ağaç sürümü değişti"
        : !a.engineVersion
          ? "Hesaplama sürümü bilinmiyor"
          : null,
    changes: Array.from(new Set([...Object.keys(l), ...Object.keys(r)]))
      .filter((k) => JSON.stringify(l[k]) !== JSON.stringify(r[k]))
      .map((key) => ({
        key,
        before: l[key] ?? null,
        after: r[key] ?? null,
        delta:
          typeof l[key] === "number" && typeof r[key] === "number"
            ? Number(r[key]) - Number(l[key])
            : null,
      })),
  };
}
export const priorities = [
  "Energy Shield",
  "Spirit",
  "Level of all Minion Skills",
  "Chaos Resistance",
  "Minion Damage",
  "Minion Life",
];
function metrics(i: Item) {
  const m: Record<string, number> = {};
  if (i.es != null) m["Energy Shield"] = i.es;
  if (i.spirit != null) m.Spirit = i.spirit;
  for (const mod of i.mods) {
    if (mod.bonded) continue;
    const s = mod.raw.replace(/\{[^{}]+\}/g, "");
    const match =
      s.match(
        /^\+([0-9]+)%? to (maximum Life|maximum Mana|maximum Energy Shield|Fire Resistance|Lightning Resistance|Cold Resistance|Chaos Resistance|Level of all Minion Skills|Spirit)$/,
      ) ?? s.match(/^(\d+)% increased (Movement Speed|Minion Damage)$/);
    if (
      match &&
      !(i.spirit != null && match[2] === "Spirit") &&
      !(i.es != null && match[2] === "maximum Energy Shield")
    ) {
      const stat =
        match[2] === "maximum Energy Shield" ? "Energy Shield" : match[2];
      m[stat] = (m[stat] ?? 0) + Number(match[1]);
    }
    const min = s.match(
      /^Minions (?:have|deal) (\d+)% increased (maximum Life|Damage)$/,
    );
    if (min)
      m[min[2] === "Damage" ? "Minion Damage" : "Minion Life"] = Number(min[1]);
  }
  return m;
}
export function analyze(
  b: Build,
  slot: string,
  text: string,
  goals = priorities,
) {
  const old = b.equipment.find((x) => x.slot === slot);
  if (!old || !text.trim()) return null;
  const candidate = parseItem(text),
    left = metrics(old),
    right = metrics(candidate);
  const changes = Object.fromEntries(
    [...new Set([...Object.keys(left), ...Object.keys(right)])].map((key) => [
      key,
      (right[key] ?? 0) - (left[key] ?? 0),
    ]),
  );
  const values = goals.map((k) => changes[k] ?? 0);
  const blocked = candidate.required != null && candidate.required > b.level;
  const compatible = candidate.base && candidate.base === old.base;
  return {
    decision: blocked
      ? "Tut"
      : !compatible || !Object.keys(right).length
        ? "Yetersiz veri"
        : values.some((v) => v > 0) && values.every((v) => v >= 0)
          ? "Tak"
          : values.some((v) => v < 0)
            ? "Tut"
            : "Yetersiz veri",
    confidence: "estimated",
    reason: blocked
      ? "Seviye yetersiz"
      : !compatible
        ? "Eşya tabanı doğrulanamadı"
        : "Yalnızca tanınan doğrudan katkılar ve hedefler karşılaştırıldı. Nitelik gereksinimleri ve koşullu etkiler bilinmiyor.",
    changes,
    dps: "unknown",
    goals,
  };
}
