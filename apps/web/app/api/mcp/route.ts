import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { database } from "../../../lib/db";
import { args, read } from "../../../lib/read";
import { bearer, rate, json, body, headers } from "../../../lib/access";
export async function POST(r: Request) {
  if (process.env.ENABLE_MCP !== "true" || new URL(r.url).protocol !== "https:")
    return json(null, 404);
  try {
    const db = await database();
    const who = await bearer(db, r, "character"),
      stash = await bearer(db, r, "stash");
    if (!who && !stash) return json(null, 401);
    if (!(await rate(db, (who || stash)!))) return json(null, 429);
    const data = await body(r, 40000);
    if (Array.isArray(data)) return json(null, 400);
    const server = new McpServer({ name: "poe-intelligence", version: "1" });
    const actions = {
      get_character: "character",
      get_equipment: "equipment",
      get_stats: "stats",
      get_skills: "skills",
      get_passives: "passives",
      list_snapshots: "snapshots",
      compare_snapshots: "diff",
      get_progression: "progression",
      get_stash: "stash",
      get_market_prices: "prices",
      analyze_upgrade: "upgrade",
    };
    for (const [name, action] of Object.entries(actions)) {
      const owner = action === "stash" ? stash : who;
      if (owner)
        server.registerTool(
          name,
          { inputSchema: args.shape, annotations: { readOnlyHint: true } },
          async (a) => ({
            content: [
              {
                type: "text",
                text: JSON.stringify(await read(db, owner, action, a)),
              },
            ],
          }),
        );
    }
    const transport = new WebStandardStreamableHTTPServerTransport({
      enableJsonResponse: true,
    });
    await server.connect(transport);
    const response = await transport.handleRequest(r, { parsedBody: data });
    Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
    return response;
  } catch {
    return json(null, 400);
  }
}
