import { DurableObject } from "cloudflare:workers";
import adapterWorker from "./dist/_worker.js";
import type { AiChatDailySpendAdmission } from "./pages/api/_ai-chat-types";

export { aiChatDailySpendCapObjectName } from "./pages/api/_ai-chat-admission";
export type { AiChatDailySpendAdmission } from "./pages/api/_ai-chat-types";

interface AdmissionRow extends Record<string, SqlStorageValue> {
  allowed: number;
  count: number;
}

const DAILY_COUNTER_ID = 1;

/**
 * Exact paid-call admission counter. One object is addressed per UTC day and
 * each object stores exactly one counter row.
 */
export class AiChatDailySpendCap extends DurableObject<Cloudflare.Env> {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS daily_admission_counter (
        id INTEGER PRIMARY KEY CHECK (id = ${DAILY_COUNTER_ID}),
        count INTEGER NOT NULL CHECK (count > 0),
        last_admission_allowed INTEGER NOT NULL CHECK (last_admission_allowed IN (0, 1))
      )
    `);
  }

  admit(limit: number): AiChatDailySpendAdmission {
    if (!Number.isSafeInteger(limit) || limit <= 0) {
      throw new RangeError("limit must be a positive safe integer");
    }

    // SQLite evaluates all SET expressions against the pre-update row. This
    // single conditional mutation therefore records whether this call claimed
    // a slot and returns the resulting count without an awaited read/modify/
    // write sequence. A denied call writes only the result flag; count stays
    // unchanged.
    const row = this.ctx.storage.sql
      .exec<AdmissionRow>(
        `
          INSERT INTO daily_admission_counter (id, count, last_admission_allowed)
          VALUES (?, 1, 1)
          ON CONFLICT (id) DO UPDATE SET
            count = count + CASE WHEN count < ? THEN 1 ELSE 0 END,
            last_admission_allowed = CASE WHEN count < ? THEN 1 ELSE 0 END
          RETURNING count, last_admission_allowed AS allowed
        `,
        DAILY_COUNTER_ID,
        limit,
        limit,
      )
      .one();

    return { allowed: row.allowed === 1, count: row.count };
  }
}

const LEGACY_HOST = "zudo-doc.takazudomodular.com";

export default {
  async fetch(request, env, ctx) {
    const { hostname, pathname } = new URL(request.url);
    if (
      hostname === LEGACY_HOST &&
      (pathname === "/mcp" ||
        pathname.startsWith("/mcp/") ||
        pathname === "/api" ||
        pathname.startsWith("/api/") ||
        pathname === "/.well-known/ai-catalog.json" ||
        pathname === "/.well-known/ai-catalog.json/")
    ) {
      return new Response(null, { status: 404 });
    }

    // The adapter still owns Assets dispatch and AsyncLocalStorage for all
    // other requests. Call its method on the original handler object.
    if (typeof adapterWorker.fetch !== "function") {
      throw new TypeError("Cloudflare adapter does not export a fetch handler");
    }
    return adapterWorker.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Cloudflare.Env>;
