import { useRef } from "react";
import {
  Crown,
  BookOpen,
  Anvil,
  LayoutGrid,
  UserRound,
  Shield,
  Sparkles,
  Network,
  ChartNoAxesCombined,
  ChartSpline,
  History,
  Columns2,
  ArrowUpCircle,
  Package,
  Coins,
  Globe,
  Star,
  ScrollText,
  Target,
  Bell,
  Database,
  KeyRound,
  Activity,
  Upload,
  Menu,
  X,
  LogOut,
  ChevronDown,
} from "lucide-react";
import { Button, Seal } from "./ui";
import type { Props } from "./page";

export const labels = [
  "Genel bakış",
  "Karakterler",
  "Ekipman",
  "Beceriler",
  "Pasif ağacı",
  "İstatistikler",
  "Gelişim",
  "Geçmiş",
  "Karşılaştır",
  "Yükseltme",
  "Envanter",
  "Ticaret",
  "Ekonomi",
  "Takip listesi",
  "Görevler",
  "Hedefler",
  "Bildirimler",
  "Yedekler",
  "API ve MCP",
  "Sistem",
];
const icons = [
  LayoutGrid,
  UserRound,
  Shield,
  Sparkles,
  Network,
  ChartNoAxesCombined,
  ChartSpline,
  History,
  Columns2,
  ArrowUpCircle,
  Package,
  Coins,
  Globe,
  Star,
  ScrollText,
  Target,
  Bell,
  Database,
  KeyRound,
  Activity,
];
export const collections = [
  { name: "Sürgün", mark: Crown, views: [0, 1, 2, 3, 4, 5] },
  { name: "Kronikler", mark: BookOpen, views: [6, 7, 8] },
  { name: "Demirhane", mark: Anvil, views: [9] },
  { name: "Yedekler", mark: Database, views: [17] },
];
export function ArchiveNavigation({
  view,
  init,
  id,
  navigate,
  stale,
  importing,
  transfer,
  logout,
  password,
  signin,
  members,
  game,
  select,
  pending,
}: Pick<Props, "view" | "init" | "id" | "navigate"> & {
  stale: boolean;
  importing: boolean;
  transfer: () => void;
  logout: () => void;
  password: () => void;
  signin: () => void;
  members: () => void;
  game: () => void;
  select: (id: string) => void;
  pending?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const group = collections.find((c) => c.views.includes(view))!;
  const link = (i: number) => {
    const Icon = icons[i];
    return (
      <button
        key={i}
        data-view={i}
        aria-current={i === view && !importing ? "page" : undefined}
        onClick={() => {
          dialog.current?.close();
          navigate(i);
        }}
      >
        <Icon />
        {labels[i]}
      </button>
    );
  };
  return (
    <>
      <header>
        <div className="wrap mast">
          <button
            className="mobile"
            aria-label="Menü"
            onClick={() => dialog.current?.showModal()}
          >
            <Menu />
          </button>
          <button
            className="brand"
            lang="en"
            title="PoE Intelligence"
            onClick={() => navigate(0)}
          >
            <Seal />
            <span>
              The Ashen Archive<small>A Wraeclast Intelligence System</small>
            </span>
          </button>
          <nav aria-label="Koleksiyonlar">
            {collections.map((c) => (
              <button
                key={c.name}
                data-section={c.name}
                aria-pressed={group === c}
                onClick={() => navigate(c.views[0])}
              >
                <c.mark />
                {c.name}
              </button>
            ))}
          </nav>
          <div className="tools">
            {!pending && init.admin && (
              <Button variant="outline" onClick={members}>
                Üyeler
              </Button>
            )}
            {!pending && init.guest ? (
              <Button onClick={signin}>Giriş</Button>
            ) : !pending ? (
              <>
                {!init.local && (
                  <Button
                    variant="outline"
                    disabled={!init.flags.GGG_OAUTH}
                    title={
                      init.flags.GGG_OAUTH ? undefined : "Geliştirici izni yok"
                    }
                    onClick={game}
                  >
                    Oyunu bağla
                  </Button>
                )}
                <Button
                  disabled={stale}
                  aria-expanded={importing}
                  onClick={transfer}
                >
                  {importing ? <X /> : <Upload />}Build aktar
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </header>
      <div className="index">
        <div className="wrap">
          <nav aria-label="Bölüm">{group.views.map(link)}</nav>
          <span className="mobile">
            {group.name} / {labels[view]}
          </span>
          <div className="identity">
            {id && (
              <label>
                <span className="signal" />
                <select
                  aria-label="Karakter"
                  value={id}
                  onChange={(e) => {
                    select(e.target.value);
                    navigate(0);
                  }}
                >
                  {init.characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <ChevronDown />
              </label>
            )}
            {!init.local && !init.guest && (
              <>
                <button type="button" onClick={password}>
                  Parola
                </button>
                <button type="button" aria-label="Çıkış" onClick={logout}>
                  <LogOut />
                  Çıkış
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      <dialog ref={dialog} aria-label="Arşiv dizini">
        <button
          className="close"
          aria-label="Kapat"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <Seal />
        {collections.map((c) => (
          <nav key={c.name}>
            <small>{c.name}</small>
            {c.views.map(link)}
          </nav>
        ))}
      </dialog>
    </>
  );
}
