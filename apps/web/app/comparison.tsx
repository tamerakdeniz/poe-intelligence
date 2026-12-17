import { ArrowRightLeft } from "lucide-react";
import type { Build } from "../lib/parser";
import { diff } from "../lib/analysis";
import { fmt } from "./ui";
export function ChangeReport({
  before,
  after,
}: {
  before: Build;
  after: Build;
}) {
  const report = diff(before, after);
  const numbers = report.changes.filter((c) => c.delta != null);
  const rest = report.changes.filter((c) => c.delta == null);
  const passive = rest.filter((c) => c.key.startsWith("Passive "));
  const others = rest.filter((c) => !c.key.startsWith("Passive "));
  return (
    <div className="reveal">
      <div className="diffHeading">
        <h2>
          <ArrowRightLeft />
          {report.changes.length} değişiklik
        </h2>
        <small>
          {numbers.length} ölçüm · {passive.length} pasif · {others.length}{" "}
          diğer
        </small>
      </div>
      {report.warning && <p className="warn">{report.warning}</p>}
      {!!numbers.length && (
        <>
          <div className="changeMatrix">
            <small>Ölçüm</small>
            <small>Önce</small>
            <small>Sonra</small>
            <small>Fark</small>
          </div>
          {numbers.map((c) => (
            <div key={c.key} className="changeMatrix">
              <span>{c.key}</span>
              <b>{fmt(c.before as number)}</b>
              <b>{fmt(c.after as number)}</b>
              <strong>
                Δ {c.delta! > 0 ? "+" : ""}
                {fmt(c.delta)}
              </strong>
            </div>
          ))}
        </>
      )}
      {!!passive.length && (
        <article className="diff">
          <h3>Pasif düğümler</h3>
          {passive.map((c) => (
            <span key={c.key}>
              {c.after ? "+ Eklendi" : "− Çıktı"} #{c.key.slice(8)}　
            </span>
          ))}
        </article>
      )}
      {others.map((c) => (
        <article className="diff" key={c.key}>
          <b>
            {c.key} ·{" "}
            {c.after == null
              ? "Çıktı"
              : c.before == null
                ? "Eklendi"
                : "Değişti"}
          </b>
          <div className="pair">
            {[c.before, c.after].map((v, i) => (
              <div key={i}>
                <small>{i ? "Sonra" : "Önce"}</small>
                {v && typeof v === "object" && "gems" in v ? (
                  <>
                    {(v as Build["skills"][number]).gems.map((g, j) => (
                      <p key={j}>
                        {g.name} · Lv {fmt(g.level)} · Q {fmt(g.quality)} ·{" "}
                        {g.enabled ? "Etkin" : "Kapalı"}
                      </p>
                    ))}
                    <details>
                      <summary>Tüm özellikler</summary>
                      <pre>{JSON.stringify(v, null, 2)}</pre>
                    </details>
                  </>
                ) : (
                  <pre>{v == null ? "—" : String(v)}</pre>
                )}
              </div>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}
