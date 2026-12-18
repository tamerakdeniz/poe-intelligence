"use client";
import { useEffect, useRef, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { ArchiveNavigation, labels, collections } from "./navigation";
import { X, ChevronRight } from "lucide-react";
import { post, query } from "./client";
import { Button, Hero, Overview, Seal, date } from "./ui";
import { Members } from "./members";
import { GameLink } from "./game";
import { extractInput, poeNinjaUrl } from "../lib/pob";
import type { Snapshot } from "../lib/store";
const Details = dynamic(() => import("./details"));
const Settings = dynamic(() => import("./settings"));
type Character = {
  id: string;
  name: string;
  league: string;
  account: string;
  platform: string;
  share: string | null;
  stored?: boolean;
};
type Init = {
  owner: string;
  guest: boolean;
  local: boolean;
  admin: boolean;
  permissions: string[];
  characters: Character[];
  flags: Record<string, boolean>;
};
const empty: Init = {
  owner: "",
  guest: true,
  local: false,
  admin: false,
  permissions: [],
  characters: [],
  flags: {},
};
export type Props = {
  id: string;
  view: number;
  navigate: (n: number, slot?: string, snapshot?: string) => void;
  selection: { slot?: string; snapshot?: string };
  history: Snapshot[];
  ch: Character;
  init: Init;
  notify: (text: string) => void;
  refresh: () => void;
  busy?: boolean;
  replay?: () => void;
};
export default function Page() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
            staleTime: 300000,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <Workspace />
    </QueryClientProvider>
  );
}
function Workspace() {
  const client = useQueryClient();
  const [view, go] = useState(0),
    [selected, select] = useState(""),
    [selection, choose] = useState<Props["selection"]>({}),
    [modal, open] = useState(false),
    [gate, setGate] = useState(false),
    [account, setAccount] = useState(false),
    [members, setMembers] = useState(false),
    [game, setGame] = useState(false),
    loginDialog = useRef<HTMLDialogElement>(null),
    passwordDialog = useRef<HTMLDialogElement>(null),
    importForm = useRef<HTMLFormElement>(null),
    codeInput = useRef<HTMLTextAreaElement>(null),
    fileInput = useRef<HTMLInputElement>(null),
    [msg, notify] = useState(""),
    [busy, setBusy] = useState(false),
    [dragging, setDragging] = useState(false);
  const session = useQuery({
    queryKey: ["init"],
    queryFn: () => query<Init>({ view: "init" }),
  });
  const init = session.data?.value;
  const ch =
    init?.characters.find((x) => x.id === selected) ?? init?.characters[0];
  const id = ch?.id ?? "";
  const h = useQuery({
    queryKey: ["history", id],
    enabled: !!id,
    queryFn: () =>
      query<Snapshot[]>({ view: "history", id }, init!.owner, true),
  });
  const history = h.data?.value ?? [],
    latest = history[0],
    s = latest?.summary;
  const refresh = () => {
    void client.invalidateQueries();
  };
  const navigate = (n: number, slot?: string, snapshot?: string) => {
    go(n);
    choose({ slot, snapshot });
    open(false);
    notify("");
    window.scrollTo(0, 0);
  };
  async function submit(op: string, form: FormData) {
    setBusy(true);
    notify("");
    try {
      const response = await post(op, Object.fromEntries(form));
      if (op === "login") {
        setGate(false);
        await client.invalidateQueries();
        return;
      }
      if (op === "password") {
        setAccount(false);
        notify("Parola güncellendi.");
        return;
      }
      if (op === "request") {
        notify("Talep alındı. Parolayı yönetici onaylarken belirler.");
        return;
      }
      const result = await response.json();
      if (result.character) {
        select(result.character);
        navigate(0);
        notify(
          op === "replay"
            ? result.added
              ? "Kayıtlı kod yeniden çalıştı. Yeni snapshot kaydedildi."
              : "Kayıtlı kod yeniden çalıştı. İçerik aynı."
            : result.archive === "failed"
              ? "Snapshot kaydedildi. Ham arşive yazılamadı."
              : result.added
                ? "Snapshot kaydedildi."
                : "İçerik değişmedi. Mevcut snapshot korundu.",
        );
      } else {
        open(false);
        notify("Plan kaydedildi.");
      }
      refresh();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const el = loginDialog.current;
    if (gate && el && !el.open) el.showModal();
  }, [gate]);
  useEffect(() => {
    const el = passwordDialog.current;
    if (account && el && !el.open) el.showModal();
  }, [account]);
  const [kept, setKept] = useState<string | null>(null);
  const flag =
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("game");
  if (flag && flag !== kept) setKept(flag);
  const returnNote = kept && kept !== "1" ? "Oyun hesabı bağlanamadı." : "";
  useEffect(() => {
    if (!kept) return;
    if (new URLSearchParams(window.location.search).has("game"))
      window.history.replaceState(null, "", "/");
  }, [kept]);
  const shown = init ?? empty;
  const locked = !!init?.guest && view >= 10;
  const stale = session.data?.stale || h.data?.stale || h.isError;
  const props = {
    view,
    id,
    history,
    ch: ch!,
    init: shown,
    notify,
    refresh,
    navigate,
    selection,
    busy,
    replay:
      !shown.guest && ch?.stored
        ? () => {
            const form = new FormData();
            form.set("id", id);
            void submit("replay", form);
          }
        : undefined,
  };
  return (
    <>
      <ArchiveNavigation
        {...props}
        stale={!!stale}
        importing={modal}
        select={select}
        transfer={() => {
          if (shown.guest) {
            setGate(true);
            return;
          }
          open(!modal);
          notify("");
        }}
        signin={() => setGate(true)}
        members={() => setMembers(true)}
        game={() => setGame(true)}
        password={() => setAccount(true)}
        pending={session.isPending}
        logout={async () => {
          try {
            await post("logout");
            client.clear();
            location.reload();
          } catch (e) {
            notify((e as Error).message);
          }
        }}
      />
      <main className="wrap">
        {(msg || returnNote) && (
          <button
            role="status"
            className="notice"
            onClick={() => {
              notify("");
              setKept(null);
            }}
          >
            {msg || returnNote} <X />
          </button>
        )}
        {stale && (
          <p className="warn">
            Bağlantı yok • Eski veri, salt okunur. Yeni kayıt yapılamaz.
          </p>
        )}
        {session.isPending ? (
          <div className="skeleton" aria-busy="true" aria-label="Arşiv hazırlanıyor">
            <span />
            <span />
            <span />
          </div>
        ) : !init ? (
          <section>
            <h2>Arşiv açılamadı</h2>
            <p>{session.error?.message || "Bağlantı kurulamadı."}</p>
          </section>
        ) : locked ? (
          <section>
            <h2>Bu bölüm oturum ister</h2>
            <p>
              Kayıtlı karakterlerin ekipmanı, becerileri ve geçmişi açık.
              İçe aktarma, kayıt ve ayarlar için giriş gerekir. Yeni üyelik
              yok.
            </p>
            <Button onClick={() => setGate(true)}>Giriş yap</Button>
          </section>
        ) : init.guest && !ch ? (
          <>
            <Hero
              name="PoE Intelligence"
              sub="Path of Exile 2"
              meta="Kayıtlı karakter arşivi"
            />
            <section>
              <h2>Kayıtlı karakter yok</h2>
              <p>Arşiv boş. Karakter eklemek giriş ister.</p>
            </section>
          </>
        ) : (!ch || modal) && !stale ? (
          <>
            <Hero
              name="PoE Intelligence"
              sub="Path of Exile 2"
              meta="Karakter analizi ve gelişim geçmişi"
            />
            <section>
              <h2>Build içe aktar</h2>
              <p>
                <code>poe.ninja aç</code> ile karakter sayfanızı açıp{" "}
                <strong>Import Code for Path of Building</strong> kodunu
                kopyalayın, ardından <strong>Panodan yakala ve aktar</strong>{" "}
                düğmesine basın. <code>pobb.in</code> bağlantısı veya{" "}
                <code>.xml</code> build dosyası da bırakabilirsiniz.
              </p>
              <form
                ref={importForm}
                onSubmit={(e) => {
                  e.preventDefault();
                  submit(
                    (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                      "value",
                    ) || "import",
                    new FormData(e.currentTarget),
                  );
                }}
              >
                <div className="grid md:grid-cols-2 gap-3">
                  {Object.entries({
                    name:
                      ch?.name ??
                      (process.env.NODE_ENV === "development" && init.local
                        ? "WynxuS"
                        : ""),
                    account:
                      ch?.account ??
                      (process.env.NODE_ENV === "development" && init.local
                        ? "wynx#4956"
                        : ""),
                    league:
                      ch?.league ??
                      (process.env.NODE_ENV === "development" && init.local
                        ? "Conquerors of Wraeclast"
                        : ""),
                    platform: ch?.platform ?? "PS5",
                  }).map(([key, value]) => (
                    <label key={key}>
                      {
                        (
                          {
                            name: "Karakter",
                            account: "Hesap",
                            league: "Lig",
                            platform: "Platform",
                          } as Record<string, string>
                        )[key]
                      }
                      <input name={key} defaultValue={value} required />
                    </label>
                  ))}
                </div>
                <textarea
                  ref={codeInput}
                  placeholder="Path of Building 2 import kodu, https://pobb.in/... bağlantısı veya .xml dosyasını buraya sürükleyin"
                  rows={5}
                  name="code"
                  aria-label="Build kodu, paylaşım bağlantısı veya XML"
                  style={
                    dragging
                      ? { outline: "2px dashed currentColor", outlineOffset: 2 }
                      : undefined
                  }
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={async (e) => {
                    e.preventDefault();
                    setDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (!file) return;
                    if (file.size > 4 * 1024 * 1024) {
                      notify("Dosya 4 MiB sınırını aşıyor.");
                      return;
                    }
                    const text = await file.text();
                    if (codeInput.current) codeInput.current.value = text;
                    notify(`${file.name} yüklendi. İçe aktar'a basın.`);
                  }}
                />
                <input
                  ref={fileInput}
                  type="file"
                  accept=".xml,.txt,text/xml,application/xml,text/plain"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    if (file.size > 4 * 1024 * 1024) {
                      notify("Dosya 4 MiB sınırını aşıyor.");
                      return;
                    }
                    const text = await file.text();
                    if (codeInput.current) codeInput.current.value = text;
                    notify(`${file.name} yüklendi. İçe aktar'a basın.`);
                  }}
                />
                <div className="flex flex-wrap gap-3">
                  <Button disabled={busy} value="import">
                    İçe aktar
                  </Button>
                  <Button
                    type="button"
                    disabled={busy}
                    variant="outline"
                    onClick={async () => {
                      try {
                        const raw = (
                          await navigator.clipboard.readText()
                        ).trim();
                        if (!raw) {
                          notify(
                            "Pano boş. Önce poe.ninja'dan Import Code for Path of Building kodunu kopyalayın.",
                          );
                          return;
                        }
                        const extracted = extractInput(raw);
                        if (codeInput.current)
                          codeInput.current.value = extracted;
                        const formEl = importForm.current;
                        if (formEl) {
                          const fd = new FormData(formEl);
                          const readyToSend = [
                            "name",
                            "account",
                            "league",
                            "platform",
                          ].every((k) => String(fd.get(k) ?? "").trim());
                          if (readyToSend) {
                            fd.set("code", extracted);
                            void submit("import", fd);
                            return;
                          }
                        }
                        notify(
                          "Kod yakalandı. Eksik karakter bilgilerini doldurup İçe aktar'a basın.",
                        );
                      } catch {
                        notify(
                          "Panoya erişilemedi. Kutuya Ctrl/Cmd+V ile yapıştırın.",
                        );
                      }
                    }}
                  >
                    Panodan yakala ve aktar
                  </Button>
                  <Button
                    type="button"
                    disabled={busy}
                    variant="outline"
                    onClick={() => fileInput.current?.click()}
                  >
                    .xml dosyası seç
                  </Button>
                  <Button
                    type="button"
                    disabled={busy}
                    variant="outline"
                    onClick={() => {
                      const fd = importForm.current
                        ? new FormData(importForm.current)
                        : null;
                      const url = poeNinjaUrl({
                        account: String(fd?.get("account") ?? ""),
                        league: String(fd?.get("league") ?? ""),
                        name: String(fd?.get("name") ?? ""),
                      });
                      const w = 1040,
                        h = 780,
                        left = Math.max(
                          0,
                          Math.round(
                            window.screenX + (window.outerWidth - w) / 2,
                          ),
                        ),
                        top = Math.max(
                          0,
                          Math.round(
                            window.screenY + (window.outerHeight - h) / 2,
                          ),
                        );
                      const win = window.open(
                        url,
                        "poeninja",
                        `popup,width=${w},height=${h},left=${left},top=${top}`,
                      );
                      if (!win) {
                        notify(
                          "Tarayıcı popup pencereyi engelledi. İzin verip tekrar deneyin.",
                        );
                        return;
                      }
                      win.opener = null;
                      win.focus();
                      notify(
                        "poe.ninja açıldı. Import Code for Path of Building kodunu kopyalayıp Panodan yakala ve aktar'a basın.",
                      );
                    }}
                  >
                    poe.ninja aç
                  </Button>
                  {init.local && (
                    <Button disabled={busy} value="fixture" variant="outline">
                      WynxuS dosyasını yükle
                    </Button>
                  )}
                </div>
                <input type="hidden" name="id" value={id} />
              </form>
            </section>
          </>
        ) : h.isPending ? (
          <section className="animate-pulse">Özet yükleniyor…</section>
        ) : (
          <>
            {view !== 0 && (
              <div className="pageTitle">
                <div>
                  <small>
                    {collections.find((c) => c.views.includes(view))?.name}　/　
                    {ch?.name}
                  </small>
                  <h1>{labels[view]}</h1>
                </div>
                {s && (
                  <div className="stamp">
                    Lv {s.level} · {s.ascendClassName}
                    <p>Son aktarım · {date(latest.created)}</p>
                  </div>
                )}
              </div>
            )}
            {view === 0 && ch && s && <Overview {...props} />}
            {view === 1 && (
              <section className="characters">
                {shown.characters.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      select(c.id);
                      navigate(0);
                    }}
                  >
                    <Seal />
                    <strong>{c.name}</strong>
                    <span>{c.league}</span>
                    <small>
                      {c.account} · {c.platform}
                    </small>
                    <ChevronRight />
                  </button>
                ))}
              </section>
            )}
            <fieldset
              className={"folio view" + view}
              disabled={!!stale}
              key={view + id + latest?.id}
            >
              {view >= 2 && view <= 9 ? (
                <Details {...props} />
              ) : view === 17 ? (
                <Settings {...props} />
              ) : null}
            </fieldset>
          </>
        )}
        <footer>
          <span lang="en">PoE Intelligence</span>
          <span lang={shown.guest || shown.local || session.isPending || stale ? undefined : "en"}>
            {session.isPending
              ? "Arşiv"
              : shown.guest
                ? "Herkese açık arşiv · Salt okunur"
                : shown.local
                  ? "Yerel arşiv" + (stale ? " · Salt okunur" : "")
                  : stale
                    ? "Salt okunur"
                    : "Path of Building"}
          </span>
        </footer>
      </main>
      {gate && (
        <dialog
          className="gate"
          ref={loginDialog}
          aria-label="Giriş"
          onClose={() => setGate(false)}
          onClick={(e) => {
            if (e.target === e.currentTarget) setGate(false);
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit("login", new FormData(e.currentTarget));
            }}
          >
            <h2>Giriş</h2>
            <p>
              Arşiv bu sayfada kalır. Giriş yalnızca içe aktarma ve kayıt
              içindir.
            </p>
            <label>
              E-posta
              <input name="email" type="email" required autoComplete="username" />
            </label>
            <label>
              Parola
              <input
                type="password"
                name="password"
                required
                autoComplete="current-password"
              />
            </label>
            <div className="flex flex-wrap gap-3">
              <Button disabled={busy}>Giriş yap</Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setGate(false)}
              >
                Kapat
              </Button>
            </div>
            {msg && <p className="warn">{msg}</p>}
          </form>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit("request", new FormData(e.currentTarget));
            }}
          >
            <h2>Hesap iste</h2>
            <label>
              E-posta
              <input name="email" type="email" required />
            </label>
            <Button disabled={busy}>Talep gönder</Button>
          </form>
        </dialog>
      )}
      {account && (
        <dialog
          className="gate"
          ref={passwordDialog}
          aria-label="Parola"
          onClose={() => setAccount(false)}
          onClick={(e) => {
            if (e.target === e.currentTarget) setAccount(false);
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit("password", new FormData(e.currentTarget));
            }}
          >
            <h2>Parola</h2>
            <label>
              Mevcut parola
              <input
                name="current"
                type="password"
                required
                autoComplete="current-password"
              />
            </label>
            <label>
              Yeni parola
              <input
                name="next"
                type="password"
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
              />
            </label>
            <div className="flex flex-wrap gap-3">
              <Button disabled={busy}>Kaydet</Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAccount(false)}
              >
                Kapat
              </Button>
            </div>
            {msg && <p className="warn">{msg}</p>}
          </form>
        </dialog>
      )}
      {init?.flags.GGG_OAUTH &&
        (game || (kept === "1" && !init.guest)) && (
        <GameLink
          close={() => {
            setGame(false);
            setKept(null);
          }}
          notify={notify}
          saved={(id) => {
            select(id);
            navigate(0);
            setGame(false);
            setKept(null);
          }}
        />
      )}
      <Members
        open={members}
        close={() => setMembers(false)}
        notify={notify}
      />
    </>
  );
}
