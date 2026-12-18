const agent = "poe-intelligence/1.0 (https://poe.tamerakdeniz.com)";
const maxBytes = 700_000;

export function poeNinjaUrl(info?: {
  account?: string;
  league?: string;
  name?: string;
}): string {
  const account = info?.account?.trim() || "";
  const league = info?.league?.trim() || "";
  const name = info?.name?.trim() || "";
  if (!account) return "https://poe.ninja/poe2/builds";
  const accountSlug = encodeURIComponent(account.replace("#", "-"));
  const leagueSlug = league.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (leagueSlug && name)
    return `https://poe.ninja/poe2/profile/${accountSlug}/${leagueSlug}/character/${encodeURIComponent(name)}`;
  return `https://poe.ninja/poe2/profile/${accountSlug}`;
}

export function extractInput(input: string): string {
  const s = input.trim();
  if (!s) return s;
  if (s.startsWith("<")) return s;
  const link = /https?:\/\/(?:www\.)?(?:pobb\.in|pastebin\.com)\/[^\s"'<>]+/i.exec(s);
  if (link) return link[0];
  const pob = /(?:^|[\s:])(e[NJ][A-Za-z0-9_-]{80,}={0,2})(?:$|[\s])/.exec(s);
  if (pob) return pob[1];
  return s;
}

export function rawUrl(input: string): string | null {
  const s = extractInput(input);
  if (!/^https?:\/\//i.test(s) && !/^(www\.)?(pobb\.in|pastebin\.com)\//i.test(s))
    return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s);
  } catch {
    throw new Error("Paylaşım bağlantısı geçersiz");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:")
    throw new Error("Yalnızca pobb.in veya pastebin.com bağlantısı desteklenir");
  const host = url.hostname.toLowerCase();
  const path = url.pathname.replace(/\/+$/, "");
  if (host === "pobb.in" || host === "www.pobb.in") {
    const m = /^\/([A-Za-z0-9_-]{4,64})(?:\/raw)?$/.exec(path);
    if (!m) throw new Error("Geçersiz pobb.in bağlantısı");
    return `https://pobb.in/${m[1]}/raw`;
  }
  if (host === "pastebin.com" || host === "www.pastebin.com") {
    const m = /^\/(?:raw\/)?([A-Za-z0-9]{4,32})$/.exec(path);
    if (!m) throw new Error("Geçersiz pastebin.com bağlantısı");
    return `https://pastebin.com/raw/${m[1]}`;
  }
  throw new Error("Yalnızca pobb.in veya pastebin.com bağlantısı desteklenir");
}

export async function resolveCode(
  input: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const cleaned = extractInput(input);
  const url = rawUrl(cleaned);
  if (!url) return cleaned;
  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: "GET",
      redirect: "error",
      headers: {
        "user-agent": agent,
        accept: "text/plain",
      },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new Error("Paylaşım bağlantısına ulaşılamadı");
  }
  if (!res.ok) throw new Error("Paylaşım bağlantısı alınamadı");
  const text = (await res.text()).trim();
  if (!text) throw new Error("Paylaşım bağlantısı boş döndü");
  if (Buffer.byteLength(text, "utf8") > maxBytes)
    throw new Error("Paylaşım verisi çok büyük");
  return text;
}
