import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { Relics } from "./relics";
import { Timeline, Constellation, Skills } from "./chronicle";
import { query } from "./client";
import { date, fmt, Button } from "./ui";
import type { Props } from "./page";
import type { Build } from "../lib/parser";
import type { Snapshot, Row } from "../lib/store";
import { ChangeReport } from "./comparison";
import { ArrowRightLeft } from "lucide-react";
import { priorities } from "../lib/analysis";
const Chart = dynamic(() => import("./chart"), { ssr: false });
export default function Details(props: Props) {
  const { view, id, history, init, selection } = props;
  const [to, setTo] = useState(selection.snapshot ?? history[0]?.id),
    [from, setFrom] = useState(
      history[history.findIndex((r) => r.id === to) + 1]?.id ??
        history.find((r) => r.id !== to)?.id,
    ),
    [filter, search] = useState(""),
    [key, metric] = useState("Level"),
    [page, turn] = useState(0);
  const h = useQuery({
    queryKey: ["older", id, page],
    enabled: page > 0 && (view === 7 || view === 8),
    queryFn: () =>
      query<Snapshot[]>({ view: "history", id, page: String(page) }),
  });
  const list = page === 0 ? history : (h.data?.value ?? []);
  const options = Array.from(
    new Map([...history, ...list].map((x) => [x.id, x])).values(),
  ).map((x) => (
    <option key={x.id} value={x.id}>
      {date(x.created)} • Lv {x.summary.level} • {x.hash.slice(0, 6)}
    </option>
  ));
  const load = (snapshot: string) =>
    query<Build>({ view: "build", id, snapshot }, init.owner, true);
  const b = useQuery({
    queryKey: ["build", id, to],
    enabled: !!to && ![6, 7].includes(view),
    queryFn: () => load(to),
  });
  const a = useQuery({
    queryKey: ["build", id, from],
    enabled: !!from && view === 8,
    queryFn: () => load(from),
  });
  const chart = useQuery({
    queryKey: ["series", id, key, page],
    enabled: view === 6,
    queryFn: () =>
      query<{ created: string; value: number | null }[]>({
        view: "series",
        id,
        key,
        page: String(page),
      }),
  });
  const goals = useQuery({
    queryKey: ["priority", id],
    enabled: view === 9 && !init.guest,
    queryFn: () => query<Row[]>({ view: "records", kind: "priority", id }),
  });
  const pager = (more: boolean) =>
    !page && !more ? null : (
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={!page}
          onClick={() => turn(page - 1)}
        >
          Yeni
        </Button>
        <Button
          variant="outline"
          disabled={!more}
          onClick={() => turn(page + 1)}
        >
          Eski
        </Button>
      </div>
    );
  if (view === 6)
    return (
      <section className="chartPanel">
        <select
          aria-label="Ölçüm"
          onChange={(e) => {
            metric(e.target.value);
            turn(0);
          }}
        >
          {[
            "Level",
            "Equipment",
            ...Object.keys(history[0]?.summary.stats ?? {}),
          ].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        {chart.isPending ? (
          <p>Ölçümler yükleniyor…</p>
        ) : chart.isError ? (
          <p>Ölçümler alınamadı.</p>
        ) : (
          <Chart metric={key} data={chart.data.value} />
        )}
        {pager(chart.data?.value.length === 50)}
      </section>
    );
  if (view === 7)
    return (
      <>
        {pager(list.length === 25)}
        {h.isFetching ? (
          <p>Yükleniyor…</p>
        ) : (
          <Timeline list={list} {...props} />
        )}
      </>
    );
  const x = b.data?.value;
  if (!x)
    return (
      <p>
        {b.isError
          ? "Ayrıntılar çevrimdışı kullanılamıyor."
          : "Veriler yükleniyor…"}
      </p>
    );

  if (view === 8) {
    return (
      <section>
        {pager(list.length === 25)}
        <div className="deltaHeading">
          <label>
            Önce
            <select
              value={from ?? ""}
              onChange={(e) => setFrom(e.target.value)}
            >
              <option value="">Önceki snapshot</option>
              {options}
            </select>
          </label>
          <ArrowRightLeft />
          <label>
            Sonra
            <select value={to} onChange={(e) => setTo(e.target.value)}>
              {options}
            </select>
          </label>
        </div>
        {a.data ? (
          <ChangeReport before={a.data.value} after={x} />
        ) : (
          <div className="compareEmpty">
            <h2>
              {a.isError
                ? "Önceki kayıt alınamadı"
                : from
                  ? "Farklar hazırlanıyor…"
                  : "İkinci ölçüm bekleniyor"}
            </h2>
            <p>
              Karşılaştırma için iki snapshot seçin. Yeni bir build aktarımında
              değişen eşyalar, beceriler, pasif düğümler ve ölçümler burada
              listelenir.
            </p>
          </div>
        )}
      </section>
    );
  }
  if (view === 5)
    return (
      <>
        {" "}
        <input
          aria-label="İstatistik ara"
          placeholder="İstatistik ara"
          onChange={(e) => search(e.target.value)}
        />
        <div className="pair stats">
          {[x.player, x.minion].map((data, i) => (
            <section key={i}>
              <h2>{i ? "Minion" : "Player"}</h2>
              {Object.entries(data)
                .filter(([k]) => k.toLowerCase().includes(filter.toLowerCase()))
                .map(([k, v]) => (
                  <div key={k} className="line">
                    {k}
                    <b>{fmt(v)}</b>
                  </div>
                ))}
            </section>
          ))}
        </div>
      </>
    );
  if (view === 4) return <Constellation x={x} />;
  if (view === 3) return <Skills x={x} />;
  return (
    <>
      <select
        aria-label="Snapshot"
        value={to}
        onChange={(e) => setTo(e.target.value)}
      >
        {options}
      </select>
      <Relics
        x={x}
        to={to}
        setTo={setTo}
        goals={goals.data?.value[0]?.data.note?.split("|") ?? priorities}
        {...props}
      />
    </>
  );
}
