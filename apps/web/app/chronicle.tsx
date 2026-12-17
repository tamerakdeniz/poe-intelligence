import { useState } from "react";
import {
  History,
  BookOpen,
  GitCompare,
  Orbit,
  Gem,
  Search,
} from "lucide-react";
import { Button, date, fmt, Portrait } from "./ui";
import type { Props } from "./page";
import type { Snapshot } from "../lib/store";
import type { Build } from "../lib/parser";
import { post } from "./client";
export function Timeline({
  list,
  id,
  navigate,
  notify,
  refresh,
  init,
}: { list: Snapshot[] } & Pick<
  Props,
  "id" | "navigate" | "notify" | "refresh" | "init"
>) {
  const [selection, pick] = useState(""),
    [note, write] = useState("");
  const active = list.find((x) => x.id === selection) ?? list[0];
  const previous = list[list.indexOf(active) + 1];
  if (!active) return <section>Bu sayfada başka kayıt yok.</section>;
  return (
    <div className="pair">
      <section>
        <h2>
          <History />
          Kayıt dizini
        </h2>
        <div className="timeline">
          {list.map((r, i) => {
            const before = list[i + 1]?.summary;
            const delta = r.summary.level - (before?.level ?? r.summary.level);
            return (
              <button
                key={r.id}
                aria-pressed={r === active}
                onClick={() => {
                  pick(r.id);
                  write("");
                }}
              >
                <small>
                  {date(r.created)} · {r.source}
                </small>
                <strong>
                  Seviye {r.summary.level} {delta !== 0 && <em>Δ {delta}</em>}
                </strong>
                <p>
                  {r.summary.selected}　/　{r.hash.slice(0, 8)}
                </p>
              </button>
            );
          })}
        </div>
      </section>
      <section key={active.id} className="reveal">
        <h2>
          <BookOpen />
          {date(active.created)}
        </h2>
        <small>
          {active.summary.className} · {active.summary.ascendClassName}
        </small>
        {["Life", "EnergyShield", "Spirit", "MinionDPS", "ChaosResist"].map(
          (key) => {
            const current = active.summary.stats[key],
              old = previous?.summary.stats[key];
            return (
              <div className="line" key={key}>
                {key}
                <b>
                  {fmt(current)}{" "}
                  {current != null && old != null && current !== old && (
                    <em>
                      {" "}
                      Δ {current > old ? "+" : ""}
                      {fmt(current - old)}
                    </em>
                  )}
                </b>
              </div>
            );
          },
        )}
        {previous && (
          <p>Farklar {date(previous.created)} kaydına göre hesaplandı.</p>
        )}
        <div className="actions">
          <Button onClick={() => navigate(8, undefined, active.id)}>
            <GitCompare />
            Farkları incele
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate(2, undefined, active.id)}
          >
            Eşyaları aç
          </Button>
        </div>
        {!init.guest && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await post("record", {
                  id,
                  rows: [{ kind: "note", name: active.id, note }],
                });
                refresh();
                notify("Not kaydedildi");
                write("");
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            <label>
              Kişisel not
              <input
                required
                placeholder="Snapshot notu"
                value={note}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <Button>Not ekle</Button>
          </form>
        )}
      </section>
    </div>
  );
}
export function Constellation({ x }: { x: Build }) {
  const [filter, set] = useState("");
  const stats = Object.entries(x.overrides[0] ?? {}).filter(([k]) =>
    k.endsWith("Nodes"),
  );
  return (
    <section className="constellation">
      <div className="sectionHead">
        <h2>
          <Orbit />
          The Constellation
        </h2>
        <small>
          {x.nodes.length} düğüm / {x.treeVersion}
        </small>
      </div>
      <p>
        Seçili düğümler kimlik numarasına göre dizilmiştir. Ağaç koordinatları
        bu kayıtta bulunmuyor.
      </p>
      {x.jewels.map((j) => (
        <details className="jewel" key={j.node}>
          <summary>
            <Gem /> #{j.node} · {j.name} / {j.base}
          </summary>
          <pre>{j.raw}</pre>
        </details>
      ))}
      <div className="actions">
        <Search />
        <input
          aria-label="Düğüm ara"
          placeholder="Düğüm numarası"
          value={filter}
          onChange={(e) => set(e.target.value)}
        />
        {stats.map(([k, v]) => (
          <em key={k}>
            {k.replace("Nodes", "")} · {v.split(",").filter(Boolean).length}
          </em>
        ))}
      </div>
      <div className="nodes">
        {x.nodes
          .filter((n) => String(n).includes(filter))
          .map((n) => {
            const a = stats
              .find(([, v]) => v.split(",").includes(String(n)))?.[0]
              .slice(0, 3);
            return (
              <span key={n} data-stat={a}>
                {x.jewels.some((j) => j.node === n) ? (
                  <Gem />
                ) : (
                  a && <small>{a}</small>
                )}
                {n}
              </span>
            );
          })}
      </div>
    </section>
  );
}
export function Skills({ x }: { x: Build }) {
  return (
    <div className="skillBook">
      {x.skills.map((g, i) => (
        <section key={i}>
          <div className="sectionHead">
            <h2>
              <Portrait name={g.gems[0]?.name} />
              {g.gems[0]?.name}
            </h2>
            {x.main === i + 1 && <em>Seçili</em>}
          </div>
          {g.gems.map((gem, j) => (
            <div className={"line " + (gem.support ? "branch" : "")} key={j}>
              <span>{gem.name}</span>
              <b>
                {gem.enabled && g.enabled
                  ? "Lv " + fmt(gem.level) + " · Q " + fmt(gem.quality)
                  : "Kapalı"}
              </b>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
