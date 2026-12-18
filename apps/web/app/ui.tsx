import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import {
  Flame,
  Shield,
  Wind,
  Snowflake,
  Zap,
  Skull,
  TriangleAlert,
  History,
  ChevronRight,
  Swords,
  Orbit,
  Droplet,
  HeartPulse,
  Clock3,
  ShieldHalf,
  Activity,
  Footprints,
} from "lucide-react";
import type { Props } from "./page";
import type { Build } from "../lib/parser";
import { query } from "./client";
export function Button({
  variant,
  className,
  ...props
}: React.ComponentProps<"button"> & { variant?: "default" | "outline" }) {
  return (
    <button
      className={[
        "action",
        variant === "outline" ? "outlineBtn" : "gold",
        className,
      ].join(" ")}
      {...props}
    />
  );
}
export const fmt = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
export const date = (v: string) =>
  new Date(v).toLocaleString("tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export function Seal() {
  return (
    <svg
      className="seal"
      aria-hidden
      viewBox="0 0 60 66"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    >
      <circle cx="30" cy="33" r="21" />
      <circle cx="30" cy="33" r="25" strokeDasharray="1 3" />
      <path d="M30 2 49 33 30 64 11 33Z M3 22h54L30 56Z M30 4v58 M1 33h58" />
      <path d="M15 49 30 12 45 49 30 36Z" fill="#0d0d0e" strokeWidth="2" />
      <path d="M30 23 34 34 30 39 26 34Z" fill="currentColor" />
    </svg>
  );
}
export function Hero({
  name,
  sub,
  meta,
  level,
  children,
  infernal = true,
}: {
  name: string;
  sub: string;
  meta: string;
  level?: number;
  children?: React.ReactNode;
  infernal?: boolean;
}) {
  return (
    <div className="hero">
      {infernal ? (
        <Image
          src="/ashen.webp"
          fill
          sizes="(max-width: 700px) 115vw, (max-width: 1700px) 80vw, 1300px"
          alt=""
          loading="eager"
          fetchPriority="high"
        />
      ) : (
        <Seal />
      )}
      <div className="caption">
        <div className="eyebrow">
          <span className="gemMark" />
          {sub}
        </div>
        <h1>{name}</h1>
        <div className="role">
          {level && <span className="level">Seviye {level}</span>}
          {infernal && <Flame />}
          {meta}
        </div>
        {children}
      </div>
      <i className="corner" />
    </div>
  );
}
const vitals = [
  ["Life", "Life", HeartPulse, "#f46752"],
  ["EnergyShield", "Energy Shield", Shield, "#8ddddf"],
  ["Mana", "Mana", Droplet, "#78a9ed"],
  ["Spirit", "Spirit", Orbit, "#efd095"],
] as const;
function Instrument({ n }: { n: number }) {
  const Icon = vitals[n][2];
  return (
    <span className="instrument">
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r="46" stroke="#9a7748" strokeWidth=".65" />
        <circle
          cx="50"
          cy="50"
          r="42"
          strokeDasharray="1 4.077"
          strokeWidth="5"
          opacity=".8"
        />
        <circle cx="50" cy="50" r="36" strokeWidth="1" />
        <path
          d="M50 1 55 8 50 15 45 8Z M50 99 55 92 50 85 45 92Z"
          fill="currentColor"
        />
        <path d="M3 50 50 3 97 50 50 97Z" strokeWidth=".55" opacity=".65" />
      </svg>
      <Icon />
    </span>
  );
}
const resistances = [
  ["Fire", Flame, "#f07a54"],
  ["Cold", Snowflake, "#78c6e8"],
  ["Lightning", Zap, "#eec562"],
  ["Chaos", Skull, "#c09aec"],
] as const;
export const minions = [
  "Summon Infernal Hound",
  "Skeletal Warrior",
  "Skeletal Arsonist",
  "Raging Spirits",
];
export function Portrait({ name }: { name: string | null }) {
  const i = minions.indexOf(name ?? "");
  return i < 0 ? (
    <span className="portrait">
      <Orbit />
    </span>
  ) : (
    <span
      className="portrait"
      style={{
        backgroundImage: "url(/legion.webp)",
        backgroundPosition:
          (i % 2) * 100 + "% " + Math.floor(i / 2) * 100 + "%",
      }}
    />
  );
}
export function Overview({
  id,
  history,
  ch,
  init,
  navigate,
  replay,
  busy,
}: Props) {
  const latest = history[0],
    s = latest.summary,
    v = s.stats;
  const panel = useRef<HTMLElement>(null);
  const [visible, show] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          show(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    if (panel.current) observer.observe(panel.current);
    return () => observer.disconnect();
  }, []);
  const skills = useQuery({
    enabled: visible,
    queryKey: ["build", id, latest.id],
    queryFn: () =>
      query<Build>(
        { view: "build", id, snapshot: latest.id },
        init.owner,
        true,
      ),
  });
  const b = skills.data?.value;
  const legion = b?.skills.filter((g) =>
    minions.includes(g.gems[0]?.name ?? ""),
  );
  const missed = resistances.filter(
    ([k]) => v[k + "Resist"] != null && v[k + "Resist"]! < 75,
  );
  return (
    <div className="overview reveal">
      <Hero
        name={ch.name}
        level={s.level}
        sub={ch.league}
        meta={[s.className, s.ascendClassName].filter(Boolean).join("   /   ")}
        infernal={s.ascendClassName === "Infernalist"}
      >
        <div className="snapshot">
          <Clock3 />
          Son aktarım · {date(latest.created)}{" "}
          <span lang="en">
            {latest.source === "ggg_api" ? "Path of Exile" : "Path of Building"}
          </span>
          <span>{ch.platform}</span>
          {replay && (
            <button
              type="button"
              className="replay"
              disabled={busy}
              onClick={replay}
            >
              Kodu yenile
            </button>
          )}
        </div>
      </Hero>
      <div className="vitals" lang="en">
        {vitals.map(([k, label, , tone], n) => (
          <div key={k} style={{ "--tone": tone } as React.CSSProperties}>
            <Instrument n={n} />
            <div>
              <small>{label}</small>
              <strong>{fmt(v[k])}</strong>
              {n === 3 && (
                <p>
                  {fmt(v.SpiritUnreserved)} boş · {fmt(v.SpiritReserved)}{" "}
                  ayrıldı
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="split">
        <section className="resistance">
          <div className="sectionHead">
            <h2>
              <ShieldHalf />
              Dirençler
            </h2>
            <small>Hedef 75%</small>
          </div>
          {resistances.map(([name, I, tone]) => {
            const value = v[name + "Resist"];
            return (
              <div
                key={name}
                className="res"
                style={{ "--tone": tone } as React.CSSProperties}
              >
                <I />
                <span>{name}</span>
                <div className="scale">
                  <div
                    style={{
                      width:
                        Math.max(0, Math.min(100, ((value ?? 0) / 75) * 100)) +
                        "%",
                    }}
                  />
                </div>
                <b>{value == null ? "—" : fmt(value) + "%"}</b>
              </div>
            );
          })}
          {missed.map(([k]) => (
            <p className="warn" key={k}>
              <TriangleAlert />
              {k} Resistance · Hedefin {fmt(75 - v[k + "Resist"]!)} puan altında
            </p>
          ))}
        </section>
        <section ref={panel} className="legion">
          <div className="sectionHead">
            <h2>
              <Swords />
              The Legion
            </h2>
            <button onClick={() => navigate(3)}>
              Becerileri incele <ChevronRight />
            </button>
          </div>
          {legion?.map((g, i) => (
            <details key={i}>
              <summary>
                <Portrait name={g.gems[0].name} />
                <strong>{g.gems[0].name}</strong>
                <span>Lv {fmt(g.gems[0].level)}</span>
                <span
                  className="links"
                  aria-label={g.gems.length - 1 + " destek"}
                >
                  {g.gems.slice(1).map((gem, j) => (
                    <i
                      key={j}
                      className={gem.enabled && g.enabled ? "on" : ""}
                    />
                  ))}
                </span>
                <small data-current={s.selected === g.gems[0].name}>
                  {!g.enabled || !g.gems[0].enabled
                    ? "Kapalı"
                    : s.selected === g.gems[0].name
                      ? "Seçili"
                      : "Etkin"}
                </small>
                <ChevronRight />
              </summary>
              <div className="support">
                {g.gems.slice(1).map((gem, j) => (
                  <p key={j}>
                    {gem.name} · Lv {fmt(gem.level)} · Q {fmt(gem.quality)}{" "}
                    {!gem.enabled && "· Kapalı"}
                  </p>
                ))}
              </div>
            </details>
          ))}
          {!legion?.length && (
            <p>
              {skills.isPending
                ? "Gem grupları yükleniyor…"
                : skills.isError
                  ? "Beceri kaydı alınamadı."
                  : "Bu kayıtta bilinen lejyon becerisi yok."}
            </p>
          )}
          <div className="dps">
            <span>{s.selected ?? "Seçili beceri"} · Minion DPS</span>
            <b>{fmt(v.MinionDPS)}</b>
          </div>
        </section>
      </div>
      <section className="readings">
        {(
          [
            ["Armour", Shield, v.Armour],
            ["Evasion", Wind, v.Evasion],
            ["Total EHP", Activity, v.TotalEHP],
            [
              "Movement Speed",
              Footprints,
              v.EffectiveMovementSpeedMod == null
                ? null
                : (v.EffectiveMovementSpeedMod - 1) * 100,
            ],
            ["Minion Life", Skull, v.MinionLife],
            ["Player DPS", Swords, v.CombinedDPS],
          ] as const
        ).map(([k, I, n]) => (
          <div key={k}>
            <I />
            <p>{k}</p>
            <b>
              {fmt(n)}
              {k === "Movement Speed" && n != null ? "%" : ""}
            </b>
          </div>
        ))}
      </section>
      <button className="historyLink" onClick={() => navigate(7)}>
        <History />
        Snapshot geçmişi <ChevronRight />
      </button>
    </div>
  );
}
