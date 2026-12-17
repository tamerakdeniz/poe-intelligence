import { finish } from "../../../../lib/game";
import { database } from "../../../../lib/db";

export const dynamic = "force-dynamic";

function home(path: string) {
  const url = (process.env.APP_ORIGIN || "https://poe.tamerakdeniz.com") + path;
  return new Response(
    `<!doctype html><meta charset="utf-8"><title>Bağlanıyor</title><script>location.replace(${JSON.stringify(url)})</script>`,
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      },
    },
  );
}
export async function GET(r: Request) {
  const url = new URL(r.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (url.searchParams.get("error") || !code || !state) return home("/?game=denied");
  try {
    await finish(await database(), code, state);
    return home("/?game=1");
  } catch {
    return home("/?game=failed");
  }
}
