import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { query, post } from "./client";
import { Button, date, fmt } from "./ui";
import type { Props } from "./page";
import type { Row } from "../lib/store";
type Token = {
  hash: string;
  expires: string;
  scope: string;
  revoked: string | null;
};
export default function Settings({
  view,
  id,
  ch,
  init,
  history,
  notify,
  refresh,
}: Props) {
  const [archive, select] = useState<unknown>(),
    [preview, show] = useState(""),
    [token, reveal] = useState("");
  const usage = useQuery({
    queryKey: ["usage"],
    enabled: view === 19,
    queryFn: () =>
      query<{
        bytes: number;
        total: number;
        limit: number;
        thresholds: number[];
      }>({ view: "usage" }),
  }).data?.value;
  const tokens = useQuery({
    queryKey: ["tokens"],
    enabled: view === 18,
    queryFn: () => query<Token[]>({ view: "tokens" }),
  });
  const backup = useQuery({
    queryKey: ["backup", id],
    enabled: view !== 18,
    queryFn: () => query<Row[]>({ view: "records", id, kind: "backup" }),
  }).data?.value[0];
  const last = <p>Son yedek üretimi • {backup ? date(backup.created) : "—"}</p>;
  async function action(op: string, data: object = {}) {
    try {
      const r = await post(op, { ...data, id });
      if (op === "backup") {
        const url = URL.createObjectURL(await r.blob()),
          a = document.createElement("a");
        a.href = url;
        a.download = "poe-backup.json" + ("gzip" in data ? ".gz" : "");
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
      } else if (op === "token") reveal(await r.json());
      else if (op === "preview") {
        show(JSON.stringify(await r.json(), null, 2));
        return;
      } else {
        notify("İşlem tamamlandı");
        show("");
        reveal("");
      }
      refresh();
    } catch (e) {
      notify((e as Error).message);
    }
  }
  if (view === 17)
    return (
      <>
        <section>
          <h2>Özel veri yedeği</h2>
          {last}
          <div className="flex gap-3 my-4">
            <Button onClick={() => action("backup")}>JSON indir</Button>
            <Button onClick={() => action("backup", { gzip: true })}>
              JSON.gz indir
            </Button>
          </div>
        </section>
        <section>
          <h2>Geri yükleme</h2>
          <p>JSON veya JSON.gz · En fazla 4,1 MB açılmış veri</p>
          <input
            aria-label="Yedek seç"
            type="file"
            accept=".json,.gz"
            onChange={async (e) => {
              show("");
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const stream = f.name.endsWith(".gz")
                  ? f.stream().pipeThrough(new DecompressionStream("gzip"))
                  : f.stream();
                const reader = stream.getReader(),
                  chunks: Uint8Array<ArrayBuffer>[] = [];
                let length = 0;
                while (true) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  length += value.length;
                  if (length > 4100000) {
                    await reader.cancel();
                    throw Error();
                  }
                  chunks.push(new Uint8Array(value));
                }
                const data = JSON.parse(await new Blob(chunks).text());
                select(data);
                await action("preview", { archive: data });
              } catch {
                notify("Dosya geçersiz veya 4,1 MB sınırını aşıyor");
              }
            }}
          />
          {preview && (
            <>
              <pre>{preview}</pre>
              <Button onClick={() => action("restore", { archive })}>
                Birleştir ve geri yükle
              </Button>
            </>
          )}
        </section>
      </>
    );
  if (view === 18)
    return (
      <>
        <section>
          <h2>Salt okunur erişim • 30 gün</h2>
          <p>/api/v1/characters • MCP {init.flags.MCP ? "etkin" : "kapalı"}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              action(
                "token",
                Object.fromEntries(new FormData(e.currentTarget)),
              );
            }}
          >
            <select aria-label="Yetki" name="scope">
              <option>character</option>
              <option>stash</option>
              <option>all</option>
            </select>
            <Button>Anahtar oluştur</Button>
          </form>
          {token && <pre>Yalnızca bir kez gösterilir • {token}</pre>}
          {tokens.data?.value.map((t) => (
            <div className="line" key={t.hash}>
              {t.scope} • {date(t.expires)}
              <button
                disabled={!!t.revoked}
                onClick={() => action("revoke", { hash: t.hash })}
              >
                {t.revoked ? "İptal edildi" : "İptal et"}
              </button>
            </div>
          ))}
        </section>
        <section>
          <h2>Herkese açık özet</h2>
          <p>{ch.share ? "Paylaşım açık" : "Paylaşım kapalı"}</p>
          <Button
            disabled={!init.flags.PUBLIC_SHARE && !ch.share}
            onClick={() =>
              action("share", { slug: ch.share ? null : ch.name.toLowerCase() })
            }
          >
            {ch.share
              ? "Paylaşımı kapat"
              : "Adı, ligi ve temel savunmayı paylaş"}
          </Button>
        </section>
      </>
    );
  const mb = (usage?.bytes ?? 0) / 1e6;
  return (
    <>
      <section>
        <h2>Sistem kullanımı</h2>
        {usage && (
          <>
            <p>
              Veritabanı • {fmt(mb)} / {usage.limit} MB • {usage.total} snapshot
            </p>
            <progress max={usage.limit} value={mb} />
            <p className="warn">
              {usage.thresholds
                .filter((n) => mb >= (usage.limit * n) / 100)
                .map((n) => "%" + n + " eşiği geçildi ")
                .join("")}
            </p>
          </>
        )}
        {last}
        <p>
          Son Path of Building aktarımı • {history[0] && date(history[0].created)}
        </p>
        <p>Sağlayıcı faturası, trafik ve önbellek ölçümleri alınmıyor.</p>
      </section>
      <section>
        <h2>Modüller</h2>
        {Object.entries(init.flags).map(([k, v]) => (
          <div key={k} className="line">
            {k}
            <b>{v ? "Açık" : "Kapalı"}</b>
          </div>
        ))}
      </section>
    </>
  );
}
