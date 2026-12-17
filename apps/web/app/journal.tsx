import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import Papa from "papaparse";
import { query, post } from "./client";
import { Button, date } from "./ui";
import type { Props } from "./page";
import type { Row, Entry } from "../lib/store";
import type { Build } from "../lib/parser";
import { priorities } from "../lib/analysis";
const groups: Record<number, string[]> = {
  10: ["stash", "tab"],
  11: ["trade", "currency"],
  12: ["price"],
  13: ["watch", "price"],
  14: ["quest"],
  15: ["goal", "priority"],
  16: ["alert", "note", "planner"],
};
const statuses: Record<string, string[]> = {
  watch: ["Active", "Paused"],
  quest: ["Unknown", "Pending", "Completed"],
  trade: ["Unsold", "Sold", "Cancelled", "Purchased"],
  stash: ["Keep", "Sell", "Disenchant", "Moved"],
  goal: ["Pending", "Completed"],
};
export default function Journal({
  id,
  view,
  refresh,
  notify,
  init,
  history,
}: Props) {
  const [filter, search] = useState(""),
    [edit, select] = useState<Entry>(),
    [bulk, setBulk] = useState(""),
    [kind, choose] = useState(groups[view][0]);
  const q = useQuery({
    queryKey: ["records", id],
    queryFn: () => query<Row[]>({ view: "records", id }),
  });
  const config = useQuery({
    queryKey: ["build", id, history[0]?.id],
    enabled: view === 14,
    queryFn: () =>
      query<Build>({ view: "build", id, snapshot: history[0]?.id }),
  });
  const rows = q.data?.value ?? [];
  const shown = rows.filter(
    (x) =>
      groups[view].includes(x.data.kind) &&
      JSON.stringify(x.data).toLowerCase().includes(filter.toLowerCase()),
  );
  async function save(rows: object[]) {
    try {
      await post("record", { id, rows });
      refresh();
      notify("Kaydedildi");
      select(undefined);
      setBulk("");
    } catch (e) {
      notify((e as Error).message);
    }
  }
  const watch = kind === "watch",
    stash = kind === "stash";
  const trends = new Map<string, number[]>();
  for (const { data: d } of rows)
    if (d.kind === "price" || d.kind === "currency") {
      const key = d.name + " " + (d.unit ?? "");
      const amount = d.kind === "price" ? d.price : d.qty;
      if (amount != null) trends.set(key, [...(trends.get(key) ?? []), amount]);
    }
  const wealth = new Map<string, number>();
  for (const { data: d } of rows)
    if (d.kind === "currency" && !wealth.has(d.name))
      wealth.set(d.name, d.qty ?? 0);
  return (
    <>
      {[11, 12].includes(view) && (
        <section>
          <h2>Değer geçmişi</h2>
          <p>
            {trends.size
              ? "Eskiden yeniye"
              : "Henüz fiyat veya bakiye ölçümü yok."}
          </p>
          {Array.from(trends)
            .filter(([k]) =>
              view === 11 ? wealth.has(k.trim()) : !wealth.has(k.trim()),
            )
            .map(([k, v]) => (
              <div key={k} className="line">
                {k}
                <b>
                  {v.slice(0, 12).reverse().join(" → ")}{" "}
                  {v.length > 1 ? " (Δ " + (v[0] - v[1]).toFixed(2) + ")" : ""}
                </b>
              </div>
            ))}
        </section>
      )}
      {view === 11 && (
        <section>
          <h2>Son bakiyeler</h2>
          {Array.from(wealth).map(([name, qty]) => (
            <div key={name} className="line">
              {name}
              <b>{qty}</b>
            </div>
          ))}
          <p>
            Para birimleri ayrı tutulur. Satışlar bakiyeyi otomatik değiştirmez.
          </p>
        </section>
      )}
      {view === 14 && (
        <section>
          <h2>Path of Building ödül ayarları • Tamamlanma bilinmiyor</h2>
          {config.data?.value.quests.map((x) => (
            <p key={x.name}>
              {x.name} • {x.string ?? x.boolean}
            </p>
          ))}
        </section>
      )}
      {view === 15 && (
        <section>
          <h2>Yükseltme öncelikleri</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save([
                {
                  kind: "priority",
                  name: "Öncelikler",
                  note: new FormData(e.currentTarget).getAll("goal").join("|"),
                },
              ]);
            }}
          >
            {priorities.map((g) => (
              <label key={g}>
                <input type="checkbox" name="goal" value={g} defaultChecked />
                {g}
              </label>
            ))}
            <Button>Öncelikleri kaydet</Button>
          </form>
        </section>
      )}
      {[12, 13].includes(view) && (
        <section className="market">
          <small>THE EXCHANGE</small>
          <h2>poe.ninja</h2>
          <p>
            PoE 2 •{" "}
            {init.flags.MARKET_WATCHLIST
              ? "Manuel yenileme • 12 saat önbellek"
              : "Canlı fiyat bağlantısı kapalı"}
          </p>
          <Button
            disabled={!init.flags.MARKET_WATCHLIST}
            onClick={async () => {
              try {
                notify(await (await post("refresh", { id })).json());
                refresh();
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            Fiyatları yenile
          </Button>
        </section>
      )}
      {![12, 16].includes(view) && (
        <section>
          <h2>
            {
              (
                {
                  10: "Stash kaydı",
                  11: "İşlem defteri",
                  13: "Fiyat alarmı",
                  14: "Görev günlüğü",
                  15: "Hedef ekle",
                } as Record<number, string>
              )[view]
            }
          </h2>
          <form
            key={kind + JSON.stringify(edit)}
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              save([
                {
                  ...Object.fromEntries([...form].filter(([, v]) => v !== "")),
                  kind,
                  favorite: form.has("favorite"),
                },
              ]);
            }}
          >
            <div className="grid sm:grid-cols-2 gap-3">
              {[10, 11].includes(view) && (
                <select
                  aria-label="Kayıt türü"
                  value={kind}
                  onChange={(e) => {
                    choose(e.target.value);
                    select(undefined);
                  }}
                >
                  {groups[view].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              )}
              <input
                name="name"
                placeholder="Ad"
                required
                defaultValue={
                  edit?.name ?? (watch ? "Soul Core of Tacati" : "")
                }
              />
              {statuses[kind] && (
                <select
                  aria-label="Durum"
                  name="status"
                  defaultValue={edit?.status}
                >
                  {statuses[kind].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              )}
              {watch ? (
                <select
                  aria-label="Kategori"
                  name="category"
                  defaultValue={edit?.category}
                >
                  {[
                    "SoulCores",
                    "Currency",
                    "Runes",
                    "UniqueWeapons",
                    "UniqueArmours",
                    "UniqueAccessories",
                    "UniqueFlasks",
                    "UniqueCharms",
                    "UniqueJewels",
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              ) : (
                <input
                  name="category"
                  placeholder={stash ? "Stash Tab" : "Kategori / Act"}
                  list="tabs"
                  defaultValue={edit?.category}
                />
              )}
              <datalist id="tabs">
                {[
                  "Currency Stash Tab",
                  "Merchant's Tab",
                  "Map Stash Tab",
                  ...rows
                    .filter((x) => x.data.kind === "tab")
                    .map((x) => x.data.name),
                ].map((s, i) => (
                  <option key={i}>{s}</option>
                ))}
              </datalist>
              {["stash", "trade", "currency", "goal"].includes(kind) && (
                <input
                  name="qty"
                  type="number"
                  step="any"
                  placeholder="Adet / Bakiye"
                  defaultValue={edit?.qty}
                />
              )}
              {(watch || stash || kind === "trade" || kind === "goal") && (
                <>
                  <input
                    name="price"
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Fiyat / Hedef"
                    defaultValue={edit?.price}
                  />
                  <input
                    name="unit"
                    placeholder="Para birimi"
                    defaultValue={edit?.unit}
                  />
                </>
              )}
            </div>
            <textarea
              placeholder="Not veya eşya metni"
              name="note"
              defaultValue={edit?.note}
            />
            {stash && (
              <label>
                <input
                  name="favorite"
                  type="checkbox"
                  defaultChecked={edit?.favorite}
                />{" "}
                Favori
              </label>
            )}
            <Button>Kaydet</Button>
          </form>
          {stash && (
            <details>
              <summary>JSON / CSV içe aktar</summary>
              <textarea
                value={bulk}
                onChange={(e) => setBulk(e.target.value)}
                placeholder="name,category,qty,note"
              />
              <Button
                onClick={() => {
                  try {
                    const result = Papa.parse(bulk, {
                      header: true,
                      skipEmptyLines: true,
                    });
                    if (!bulk.trim().startsWith("[") && result.errors.length)
                      throw Error();
                    const data = bulk.trim().startsWith("[")
                      ? JSON.parse(bulk)
                      : result.data;
                    save(data.map((x: object) => ({ ...x, kind: "stash" })));
                  } catch {
                    notify("Geçersiz JSON veya CSV");
                  }
                }}
              >
                Aktar
              </Button>
            </details>
          )}
        </section>
      )}
      <section className="ledger">
        <div className="sectionHead">
          <h2>
            {view === 12
              ? "Fiyat gözlemleri"
              : view === 16
                ? "Gelen kayıtlar"
                : "Kayıt geçmişi"}
          </h2>
          <small>{shown.length} kayıt</small>
        </div>
        <input
          value={filter}
          placeholder="Geçmişte ara"
          onChange={(e) => search(e.target.value)}
        />
        {!shown.length && (
          <p>{q.isPending ? "Yükleniyor…" : "Kayıt bulunamadı."}</p>
        )}
        {shown.map(({ id: key, created, data: d }) => (
          <article key={key} className="tradeRow">
            <div className="line">
              <b>
                {d.favorite ? "★ " : ""}
                {d.name}
              </b>
              <time dateTime={created}>{date(created)}</time>
            </div>
            <p>
              {[d.category, d.status, d.qty != null ? "Adet " + d.qty : null]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {d.price != null && (
              <span className="quote">
                {d.price} {d.unit}
              </span>
            )}
            <em>
              {d.kind} / {d.source}
            </em>
            {d.note && <pre>{d.note}</pre>}
            {["stash", "trade", "quest", "goal", "currency", "watch"].includes(
              d.kind,
            ) && (
              <button
                onClick={() => {
                  select(d);
                  choose(d.kind);
                  window.scrollTo(0, 0);
                }}
              >
                Yeni durum ekle
              </button>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
