"use client";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { query, post } from "./client";
import { Button, date } from "./ui";
const powers = ["characters", "journal"] as const;
const labels: Record<(typeof powers)[number], string> = {
  characters: "Karakter",
  journal: "Kayıt",
};
type Roster = {
  pending: { id: string; email: string; created: string }[];
  users: {
    id: string;
    email: string | null;
    role: string;
    status: string;
    permissions: string[];
    characters: number;
  }[];
  characters: { id: string; owner: string; name: string; league: string }[];
};
export function Members({
  open,
  close,
  notify,
}: {
  open: boolean;
  close: () => void;
  notify: (text: string) => void;
}) {
  const client = useQueryClient();
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<"talepler" | "üyeler" | "veriler">("talepler");
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  const password = (key: string) => (
    <input
      type="password"
      autoComplete="new-password"
      placeholder="Parola"
      value={passwords[key] ?? ""}
      onChange={(e) =>
        setPasswords({ ...passwords, [key]: e.target.value })
      }
    />
  );
  useEffect(() => {
    const el = dialog.current;
    if (open && el && !el.open) el.showModal();
  }, [open]);
  const list = useQuery({
    queryKey: ["members"],
    enabled: open,
    queryFn: () => query<Roster>({ view: "members" }),
  });
  const data = list.data?.value;
  async function run(body: object, done: string) {
    try {
      await post("members", body);
      await client.invalidateQueries({ queryKey: ["members"] });
      notify(done);
    } catch (e) {
      notify((e as Error).message);
    }
  }
  if (!open) return null;
  return (
    <dialog className="gate members" ref={dialog} aria-label="Üyeler" onClose={close}>
      <form
        onSubmit={(e) => e.preventDefault()}
        onClick={(e) => e.stopPropagation()}
      >
        <h2>Üyeler</h2>
        <div className="flex flex-wrap gap-3">
          {(["talepler", "üyeler", "veriler"] as const).map((name) => (
            <Button
              key={name}
              type="button"
              variant={tab === name ? "default" : "outline"}
              onClick={() => setTab(name)}
            >
              {name}
            </Button>
          ))}
        </div>
        {list.isPending ? (
          <p>Üyeler hazırlanıyor…</p>
        ) : tab === "talepler" ? (
          <ul>
            {(data?.pending ?? []).map((row) => (
              <li key={row.id}>
                <strong>{row.email}</strong>
                <small>{date(row.created)}</small>
                {password(row.id)}
                <Button
                  type="button"
                  onClick={() =>
                    run(
                      {
                        action: "accept",
                        request: row.id,
                        password: passwords[row.id] ?? "",
                      },
                      "Hesap açıldı. Giriş bu parolayla yapılır.",
                    )
                  }
                >
                  Kabul
                </Button>
                <Button type="button" variant="outline" onClick={() => run({ action: "reject", request: row.id }, "Talep reddedildi")}>
                  Reddet
                </Button>
              </li>
            ))}
            {!data?.pending.length && <li>Bekleyen talep yok.</li>}
          </ul>
        ) : tab === "üyeler" ? (
          <ul>
            {(data?.users ?? []).map((user) => (
              <li key={user.id}>
                <strong>{user.email || "E-postasız profil"}</strong>
                <small>
                  {user.role === "admin" ? "Yönetici" : "Üye"} · {user.status === "active" ? "Açık" : "Askıda"} · {user.characters} karakter
                </small>
                {user.role !== "admin" && (
                  <>
                    {powers.map((power) => (
                      <label key={power}>
                        <input
                          type="checkbox"
                          checked={user.permissions.includes(power)}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...user.permissions, power]
                              : user.permissions.filter((x) => x !== power);
                            void run(
                              { action: "grant", user: user.id, permissions: next },
                              "Yetki güncellendi",
                            );
                          }}
                        />
                        {labels[power]}
                      </label>
                    ))}
                    {password(user.id)}
                    <Button
                      type="button"
                      onClick={() =>
                        run(
                          {
                            action: "password",
                            user: user.id,
                            password: passwords[user.id] ?? "",
                          },
                          "Parola kaydedildi. Giriş bu parolayla yapılır.",
                        )
                      }
                    >
                      Parola kaydet
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        run(
                          {
                            action: user.status === "active" ? "suspend" : "restore",
                            user: user.id,
                          },
                          user.status === "active" ? "Üye askıya alındı" : "Üye açıldı",
                        )
                      }
                    >
                      {user.status === "active" ? "Askıya al" : "Aç"}
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <ul>
            {(data?.users ?? [])
              .filter((user) => user.role !== "admin")
              .map((user) => (
                <li key={user.id}>
                  <strong>{user.email || user.id}</strong>
                  {(data?.characters ?? [])
                    .filter((ch) => ch.owner === user.id)
                    .map((ch) => (
                      <span key={ch.id}>
                        {ch.name} · {ch.league}
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            run(
                              { action: "drop", user: user.id, character: ch.id },
                              "Karakter silindi",
                            )
                          }
                        >
                          Karakteri sil
                        </Button>
                      </span>
                    ))}
                  <Button
                    type="button"
                    onClick={() =>
                      run({ action: "wipe", user: user.id }, "Üyenin verisi temizlendi")
                    }
                  >
                    Veriyi temizle
                  </Button>
                </li>
              ))}
          </ul>
        )}
        <Button type="button" variant="outline" onClick={() => dialog.current?.close()}>
          Kapat
        </Button>
      </form>
    </dialog>
  );
}
