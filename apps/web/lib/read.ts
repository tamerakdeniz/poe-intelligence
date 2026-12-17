import { build, history, list, records } from "./store";
import type { DB } from "./db";
import { analyze, diff, summary } from "./analysis";
import { z } from "zod";
export const args = z.object({
  id: z.string().uuid().optional(),
  from: z.string().uuid().optional(),
  to: z.string().uuid().optional(),
  page: z.coerce.number().int().min(0).max(10000).default(0),
  slot: z.string().max(80).optional(),
  text: z.string().max(16000).optional(),
});
export async function read(
  db: DB,
  owner: string,
  action: string,
  input: unknown,
) {
  const a = args.parse(input);
  const chars = await list(db, owner);
  if (action === "characters")
    return chars.map(({ id, name, league }) => ({ id, name, league }));
  const ch = a.id ? chars.find((c) => c.id === a.id) : chars[0];
  if (!ch) return null;
  const id = ch.id;
  if (action === "stash") return records(db, owner, id, "stash");
  if (action === "watchlist") return records(db, owner, id, "watch");
  if (action === "prices") return records(db, owner, id, "price");
  if (action === "progression" || action === "snapshots")
    return history(db, owner, id, a.page);
  const b = await build(db, owner, id, a.to);
  if (!b) return null;
  switch (action) {
    case "character":
      return { id, name: ch.name, league: ch.league, ...summary(b) };
    case "stats":
      return { player: b.player, minion: b.minion };
    case "equipment":
      return b.equipment;
    case "skills":
      return b.skills;
    case "passives":
      return { nodes: b.nodes, jewels: b.jewels, overrides: b.overrides };
    case "upgrade":
      return analyze(b, a.slot ?? "", a.text ?? "");
    case "diff": {
      const prev = a.from && (await build(db, owner, id, a.from));
      return prev ? diff(prev, b) : null;
    }
    default:
      return null;
  }
}
