import { createClient } from "@supabase/supabase-js";
import { hash } from "./db";
import type { Build } from "./parser";
export async function archiveCode(
  owner: string,
  character: string,
  b: Build,
  code: string,
) {
  if (process.env.ENABLE_RAW_IMPORT_STORAGE !== "true") return "off";
  try {
    const client = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const result = await client.storage
      .from("private-imports")
      .upload(
        [owner, character, hash(b) + ".zlib"].join("/"),
        Buffer.from(code.trim(), "base64url"),
        { upsert: false, contentType: "application/octet-stream" },
      );
    return result.error ? "failed" : "saved";
  } catch {
    return "failed";
  }
}
