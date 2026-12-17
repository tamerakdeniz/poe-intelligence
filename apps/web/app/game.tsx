"use client";
import { useEffect, useRef, useState } from "react";
import { post } from "./client";
import { Button } from "./ui";

type Row = {
  name: string;
  className: string;
  level: number;
  league: string;
  realm: "poe2" | "sony" | "xbox";
};
const platforms = { poe2: "PC", sony: "PS5", xbox: "Xbox" };
export function GameLink({
  open,
  close,
  notify,
  saved,
}: {
  open: boolean;
  close: () => void;
  notify: (text: string) => void;
  saved: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [account, setAccount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const el = dialog.current;
    if (open && el && !el.open) el.showModal();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    let stop = false;
    setRows(null);
    setNote("");
    post("game", { action: "list" })
      .then((r) => r.json())
      .then((body) => {
        if (stop) return;
        setAccount(body.account ?? "");
        setRows(body.characters ?? []);
      })
      .catch((e) => {
        if (!stop) setNote((e as Error).message);
      });
    return () => {
      stop = true;
    };
  }, [open]);
  async function begin() {
    setBusy(true);
    try {
      const body = await (await post("game", { action: "start" })).json();
      location.assign(body.url);
    } catch (e) {
      notify((e as Error).message);
      setBusy(false);
    }
  }
  async function take(row: Row) {
    setBusy(true);
    try {
      const body = await (
        await post("game", { action: "import", name: row.name, realm: row.realm })
      ).json();
      notify("Karakter arşive alındı.");
      saved(body.character);
    } catch (e) {
      notify((e as Error).message);
      setBusy(false);
    }
  }
  if (!open) return null;
  return (
    <dialog
      className="gate"
      ref={dialog}
      aria-label="Oyun hesabı"
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <h2>Oyun hesabı</h2>
      <p>
        Path of Exile kendi sitesinde izin ister. Onaydan sonra karakterler
        burada listelenir. Hesap adı yazılmaz.
      </p>
      {account && <p>{account}</p>}
      {note && <p className="warn">{note}</p>}
      {rows === null && !note && <p>Karakterler alınıyor…</p>}
      {rows && !rows.length && <p>Bu hesapta karakter görünmüyor.</p>}
      {rows && rows.length > 0 && (
        <ul>
          {rows.map((row) => (
            <li key={row.realm + row.name}>
              <strong>{row.name}</strong>
              <small>
                Lv {row.level} · {row.className} · {platforms[row.realm]} ·{" "}
                {row.league}
              </small>
              <Button disabled={busy} onClick={() => take(row)}>
                Arşive al
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy} onClick={begin}>
          Path of Exile hesabını bağla
        </Button>
        <Button type="button" variant="outline" onClick={close}>
          Kapat
        </Button>
      </div>
    </dialog>
  );
}
