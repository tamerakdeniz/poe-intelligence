import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { query, post } from "./client";
import { Button, date } from "./ui";
import type { Props } from "./page";
import type { Row } from "../lib/store";
export default function Settings({ id, notify, refresh }: Props) {
  const [archive, select] = useState<unknown>(),
    [preview, show] = useState("");
  const backup = useQuery({
    queryKey: ["backup", id],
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
      } else if (op === "preview") {
        show(JSON.stringify(await r.json(), null, 2));
        return;
      } else {
        notify("İşlem tamamlandı");
        show("");
      }
      refresh();
    } catch (e) {
      notify((e as Error).message);
    }
  }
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
}
