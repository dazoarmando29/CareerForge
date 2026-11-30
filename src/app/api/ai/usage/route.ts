import { NextResponse } from "next/server";
import { desc, gte } from "drizzle-orm";
import { db } from "@/db";
import { aiUsageRecord, userSettings } from "@/db/schema";
import { aiMonthlyBudgetUsd } from "@/lib/ai/config";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

export const runtime = "nodejs";

function monthStart(): number {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * AI usage monitoring (PROJECT_SPEC §27: API usage monitoring + spending
 * limits). Aggregates the aiUsageRecord log — never includes prompt/response
 * content (only metadata).
 */
export async function GET() {
  try {
    const since = monthStart();
    const rows = await db.select().from(aiUsageRecord).where(gte(aiUsageRecord.createdAt, since));
    const [settingsRow] = await db.select().from(userSettings).limit(1);
    const limit = settingsRow?.monthlyBudgetUsd ?? aiMonthlyBudgetUsd();

    const requests = rows.length;
    const ok = rows.filter((r) => r.status === "ok").length;
    const cached = rows.filter((r) => r.status === "cached").length;
    const errors = rows.filter((r) => r.status === "error").length;
    const promptTokens = rows.reduce((s, r) => s + r.promptTokens, 0);
    const completionTokens = rows.reduce((s, r) => s + r.completionTokens, 0);
    const costUsd = Math.round(rows.reduce((s, r) => s + r.costUsd, 0) * 100) / 100;
    const avgDurationMs =
      rows.length > 0 ? Math.round(rows.reduce((s, r) => s + r.durationMs, 0) / rows.length) : 0;

    const byFeatureMap = new Map<string, { calls: number; tokens: number; errors: number }>();
    for (const r of rows) {
      const entry = byFeatureMap.get(r.feature) ?? { calls: 0, tokens: 0, errors: 0 };
      entry.calls += 1;
      entry.tokens += r.promptTokens + r.completionTokens;
      if (r.status === "error") entry.errors += 1;
      byFeatureMap.set(r.feature, entry);
    }

    const recent = await db
      .select()
      .from(aiUsageRecord)
      .orderBy(desc(aiUsageRecord.createdAt))
      .limit(10);

    return NextResponse.json({
      month: {
        requests,
        ok,
        cached,
        errors,
        promptTokens,
        completionTokens,
        costUsd,
        avgDurationMs,
      },
      budget: {
        limitUsd: limit,
        spentUsd: costUsd,
        pct: limit > 0 ? Math.min(100, Math.round((costUsd / limit) * 100)) : 0,
      },
      byFeature: [...byFeatureMap.entries()]
        .map(([feature, v]) => ({ feature, ...v }))
        .sort((a, b) => b.calls - a.calls),
      recent: recent.map((r) => ({
        id: r.id,
        provider: r.provider,
        model: r.model,
        feature: r.feature,
        status: r.status,
        promptTokens: r.promptTokens,
        completionTokens: r.completionTokens,
        costUsd: r.costUsd,
        durationMs: r.durationMs,
        createdAt: r.createdAt,
      })),
      note: "Free/local providers (Ollama, free tiers) report ₱0 cost — requests are still counted. Costs are as reported by the provider; the budget guard blocks new AI calls once the monthly limit is reached.",
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

/** Reset usage history (e.g. at month start) — deletes log rows only. */
export async function DELETE() {
  await db.delete(aiUsageRecord);
  return NextResponse.json({ cleared: true });
}
