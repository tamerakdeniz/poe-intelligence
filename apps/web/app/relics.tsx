import { useRef, useState } from "react";
import {
  Anvil,
  ArrowRightLeft,
  Check,
  Copy,
  Gem,
  Hourglass,
  Shield,
} from "lucide-react";
import type { Props } from "./page";
import type { Build } from "../lib/parser";
import { parseItem, type Item } from "../lib/item";
import { analyze } from "../lib/analysis";
import { Button, date, fmt, Seal } from "./ui";
const slots = [
  "Weapon 1",
  "Weapon 2",
  "Helmet",
  "Body Armour",
  "Gloves",
  "Boots",
  "Amulet",
  "Ring 1",
  "Ring 2",
  "Belt",
  "Charm 1",
  "Charm 2",
  "Flask 1",
  "Flask 2",
  "Jewel",
  "Ring 3",
];
function icon(slot: string) {
  const index = slots.indexOf(slot.split(" Swap")[0].split(" Set ")[0]);
  return index < 0 ? (
    <Gem />
  ) : (
    <i
      aria-hidden
      className="relicArt"
      style={{
        backgroundPosition:
          ((index % 4) * 100) / 3 +
          "% " +
          (Math.floor(index / 4) * 100) / 3 +
          "%",
      }}
    />
  );
}
function describe(i: Item) {
  return [
    ["Item Level", i.itemLevel],
    ["Gerekli seviye", i.required],
    ["Quality", i.quality],
    ["Armour", i.armour],
    ["Evasion", i.evasion],
    ["Energy Shield", i.es],
    ["Spirit", i.spirit],
    ["Sockets", i.sockets],
    ["Rune", i.runes.join(" · ") || null],
  ].filter((x) => x[1] != null);
}
function ItemInspector({ item, slot }: { item: Item; slot: string }) {
  return (
    <div className="inspection" data-rarity={item.rarity}>
      <div className="relicName">
        {icon(slot)}
        <div>
          <small lang="en">
            {item.rarity} · {slot}
          </small>
          <h2>{item.name ?? "Aday modifier’lar"}</h2>
          <p>{item.base}</p>
        </div>
      </div>
      <dl>
        {describe(item).map(([label, n]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
      <div className="mods">
        {item.mods.map((m, i) => (
          <div key={i} data-mod={m.tags[0]}>
            <small lang="en">
              {[m.implicit ? "Implicit" : "Explicit", ...m.tags].join(" · ")}
            </small>
            <span>{m.raw.replace(/\{[^{}]+\}/g, "")}</span>
          </div>
        ))}
      </div>
      <details>
        <summary>Ham Path of Building metni</summary>
        <pre>{item.raw}</pre>
      </details>
    </div>
  );
}
function formatAllItems(
  activeItemSet: number,
  list: Array<Item & { slot: string; node?: number }>,
) {
  const header = `ItemSet ${activeItemSet}`;
  const blocks = list.map((i) => {
    const label = "node" in i && i.node != null ? `Jewel #${i.node}` : i.slot;
    const body = i.raw?.trim()
      ? i.raw.trim()
      : [
          `Rarity: ${i.rarity}`,
          i.name,
          i.base,
          ...describe(i).map(([k, v]) => `${k}: ${v}`),
          ...i.mods.map((m) => m.raw.replace(/\{[^{}]+\}/g, "")),
        ]
          .filter(Boolean)
          .join("\n");
    return `=== ${label} ===\n${body}`;
  });
  return `${header}\n\n${blocks.join("\n\n")}`;
}
export function Relics({
  x,
  view,
  history,
  selection,
  navigate,
  notify,
  to,
  setTo,
  goals,
}: { x: Build; to: string; setTo: (v: string) => void; goals: string[] } & Pick<
  Props,
  "view" | "history" | "selection" | "navigate" | "notify"
>) {
  const items = [
    ...x.equipment,
    ...x.jewels.map((j) => ({ ...j, slot: "Jewel", node: j.node })),
  ];
  const [selected, pick] = useState(selection.slot ?? ""),
    [text, write] = useState(""),
    [copied, setCopied] = useState(false);
  const tag = (i: (typeof items)[number]) =>
    "node" in i ? "Jewel #" + i.node : i.slot;
  const item = items.find((i) => tag(i) === selected) ?? items[0];
  const ref = useRef<HTMLElement>(null);
  const candidate = parseItem(text);
  if (!item) return <section>Bu kayıtta takılı eşya yok.</section>;
  const report = analyze(x, item.slot, text, goals);
  const gained = candidate.mods.filter(
    (m) => !item.mods.some((n) => m.raw === n.raw),
  );
  const lost = item.mods.filter(
    (m) => !candidate.mods.some((n) => m.raw === n.raw),
  );
  if (view === 9)
    return (
      <>
        <section className="forge">
          <div className="sectionHead">
            <h2>
              <Anvil />
              Yuva karşılaştırması
            </h2>
            <select
              aria-label="Ekipman yuvası"
              value={tag(item)}
              onChange={(e) => pick(e.target.value)}
            >
              {x.equipment.map((i) => (
                <option key={i.slot}>{i.slot}</option>
              ))}
            </select>
          </div>
          <div className="pair">
            <div>
              <small>01　Takılı</small>
              <ItemInspector item={item} slot={item.slot} />
            </div>
            <div>
              <small>02　Aday</small>
              <textarea
                rows={5}
                placeholder="Aday eşya metni veya modifier"
                value={text}
                onChange={(e) => write(e.target.value)}
              />
              {text ? (
                <ItemInspector item={candidate} slot={item.slot} />
              ) : (
                <p>
                  Path of Building eşya metnini yapıştırarak mevcut yuvadaki katkıları
                  karşılaştırın.
                </p>
              )}
            </div>
          </div>
        </section>
        {report && (
          <section className="reveal">
            <div className="sectionHead">
              <h2>
                <ArrowRightLeft />
                {report.decision}
              </h2>
              <small>{report.confidence} · DPS bilinmiyor</small>
            </div>
            <p>{report.reason}</p>
            {Object.entries(report.changes).map(([k, n]) => (
              <div className="line" key={k}>
                {k}
                <b>
                  Δ {n > 0 ? "+" : ""}
                  {fmt(n)}
                </b>
              </div>
            ))}
            <div className="pair">
              <div>
                <h3>− Çıkan etkiler</h3>
                {lost.map((m, i) => (
                  <p key={i}>{m.raw}</p>
                ))}
              </div>
              <div>
                <h3>+ Eklenen etkiler</h3>
                {gained.map((m, i) => (
                  <p key={i}>{m.raw}</p>
                ))}
              </div>
            </div>
          </section>
        )}
      </>
    );
  return (
    <div className="relicLayout">
      <section className="armory">
        <div className="sectionHead">
          <h2>
            <Shield />
            ItemSet {x.activeItemSet}
            <button
              type="button"
              aria-label="Tüm eşyaları özellikleriyle kopyala"
              title="Tüm eşyaları özellikleriyle kopyala"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    formatAllItems(x.activeItemSet, items),
                  );
                  setCopied(true);
                  notify(
                    `ItemSet ${x.activeItemSet} içindeki ${items.length} eşya tüm özellikleriyle panoya kopyalandı.`,
                  );
                  window.setTimeout(() => setCopied(false), 2000);
                } catch {
                  notify("Panoya kopyalanamadı.");
                }
              }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
          </h2>
          <small>
            {x.equipment.length} eşya · {x.jewels.length} jewel
          </small>
        </div>
        <div className="sockets">
          <Seal />
          {items.map((i) => (
            <button
              key={tag(i)}
              title={i.name ?? tag(i)}
              data-slot={slots.indexOf(i.slot.replace(/ Swap| Set \d+$/, ""))}
              data-rarity={i.rarity}
              aria-pressed={item === i}
              aria-label={tag(i) + " · " + i.name}
              onClick={() => {
                pick(tag(i));
                if (matchMedia("(max-width: 900px)").matches)
                  requestAnimationFrame(() => {
                    ref.current?.focus({ preventScroll: true });
                    ref.current?.scrollIntoView({ block: "start" });
                  });
              }}
            >
              {icon(i.slot)}
              <span>{tag(i)}</span>
            </button>
          ))}
        </div>
        <p className="hint">Simgeler yuva türünü temsil eder.</p>
        <details>
          <summary>Yuva dizini</summary>
          {items.map((i) => (
            <button className="line" key={tag(i)} onClick={() => pick(tag(i))}>
              {tag(i)} <b>{i.name}</b>
            </button>
          ))}
        </details>
      </section>
      <section
        tabIndex={-1}
        aria-label="Eşya incelemesi"
        ref={ref}
        className="inspector"
        key={tag(item) + to}
      >
        <ItemInspector item={item} slot={item.slot} />
        <div className="actions">
          {item.slot !== "Jewel" && (
            <Button onClick={() => navigate(9, item.slot, to)}>
              <Anvil />
              Adayla karşılaştır
            </Button>
          )}
          <Button variant="outline" onClick={() => navigate(8, undefined, to)}>
            <ArrowRightLeft />
            Snapshot farkı
          </Button>
        </div>
        <h3>
          <Hourglass /> Yuva geçmişi
        </h3>
        {history.map((row) => (
          <button
            key={row.id}
            aria-pressed={row.id === to}
            className="line"
            onClick={() => {
              pick(tag(item));
              setTo(row.id);
            }}
          >
            {date(row.created)}
            <b>{row.hash.slice(0, 8)}</b>
          </button>
        ))}
      </section>
    </div>
  );
}
