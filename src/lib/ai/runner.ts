/**
 * Structured AI job runner (PROJECT_SPEC §30):
 * consent gate → contact redaction → budget guard → cache → timeout/retry with
 * backoff → provider fallback → Zod response validation → usage recording.
 *
 * NEVER returns fabricated content on failure: errors surface explicitly.
 */
import { createHash } from "node:crypto";
import { z } from "zod";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { aiCache, aiUsageRecord, userProfile, userSettings } from "@/db/schema";
import {
  aiMaxRetries,
  aiMonthlyBudgetUsd,
  aiTimeoutMs,
  fallbackProvider,
  primaryProvider,
  getProviderConfig,
  type ProviderName,
} from "./config";
import {
  AiCallError,
  completeWithProvider,
  extractJson,
  type AiUsage,
} from "./providers";
import { redactContactInfo } from "./prompts";

export interface AiJobOptions<T> {
  feature: string;
  system: string;
  user: string;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  /** True when resume/profile content leaves the machine (requires consent). */
  transmitsPersonalData?: boolean;
  useCache?: boolean;
  cacheTtlMs?: number;
  /** Generation cap for providers that support it (Ollama). */
  maxTokens?: number;
}

export interface AiJobResult<T> {
  data: T;
  usage: AiUsage;
  model: string;
  provider: ProviderName;
  cached: boolean;
}

export class AiJobError extends Error {
  constructor(
    message: string,
    public readonly code: AiCallError["code"] | "validation" | "no-provider"
  ) {
    super(message);
    this.name = "AiJobError";
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function monthStart(): number {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime();
}

async function budgetExceeded(): Promise<{ exceeded: boolean; spent: number; limit: number }> {
  const [settingsRow] = await db.select().from(userSettings).limit(1);
  const limit = settingsRow?.monthlyBudgetUsd ?? aiMonthlyBudgetUsd();
  const [row] = await db
    .select({ spent: sql<number>`coalesce(sum(${aiUsageRecord.costUsd}), 0)` })
    .from(aiUsageRecord)
    .where(gte(aiUsageRecord.createdAt, monthStart()));
  const spent = Number(row?.spent ?? 0);
  // Cost is only tracked when providers report it; free/local providers have
  // cost 0 and are not blocked (documented in README).
  return { exceeded: spent >= limit && spent > 0, spent, limit };
}

async function requireConsent(): Promise<void> {
  const [profile] = await db.select().from(userProfile).limit(1);
  if (!profile?.aiConsent) {
    throw new AiJobError(
      "Sending resume content to an external AI provider requires your consent. Enable it in Settings → Privacy first.",
      "consent-required"
    );
  }
}

async function maybeRedact(text: string, transmits: boolean): Promise<string> {
  if (!transmits) return text;
  const [settingsRow] = await db.select().from(userSettings).limit(1);
  const redact = settingsRow?.redactContactInfo ?? true;
  return redact ? redactContactInfo(text) : text;
}

function cacheKeyFor(feature: string, model: string, payload: string): string {
  return createHash("sha256").update(`${feature}|${model}|${payload}`).digest("hex");
}

async function recordUsage(opts: {
  provider: ProviderName;
  model: string;
  feature: string;
  usage: AiUsage;
  durationMs: number;
  status: "ok" | "error" | "cached";
  error?: string;
}): Promise<void> {
  try {
    await db.insert(aiUsageRecord).values({
      provider: opts.provider,
      model: opts.model,
      feature: opts.feature,
      promptTokens: opts.usage.promptTokens,
      completionTokens: opts.usage.completionTokens,
      costUsd: opts.usage.costUsd,
      durationMs: opts.durationMs,
      status: opts.status,
      error: opts.error ? opts.error.slice(0, 500) : null,
    });
  } catch {
    // Usage recording must never break the feature itself.
  }
}

async function callWithRetries(
  provider: Exclude<ProviderName, "none">,
  system: string,
  user: string,
  json: boolean,
  maxTokens?: number
): Promise<{ text: string; usage: AiUsage; model: string }> {
  const retries = aiMaxRetries();
  let lastError: AiCallError | null = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const result = await completeWithProvider(provider, {
        system,
        user,
        timeoutMs: aiTimeoutMs(),
        json,
        maxTokens,
      });
      return result;
    } catch (err) {
      lastError = err instanceof AiCallError ? err : new AiCallError(String(err), "provider-error");
      const retriable =
        lastError.code === "rate-limited" ||
        lastError.code === "timeout" ||
        lastError.code === "provider-error";
      if (!retriable || attempt === retries) break;
      await sleep(400 * Math.pow(2, attempt)); // exponential backoff
    }
  }
  throw lastError ?? new AiCallError("AI call failed.", "provider-error");
}

export async function runAiJob<T>(opts: AiJobOptions<T>): Promise<AiJobResult<T>> {
  const provider = primaryProvider();
  if (provider === "none" || !getProviderConfig(provider).ready) {
    throw new AiJobError(
      "No AI provider is configured. Set AI_PROVIDER and its API key in .env (see Settings → AI). All non-AI features continue to work.",
      "no-provider"
    );
  }

  if (opts.transmitsPersonalData) {
    await requireConsent();
  }

  const budget = await budgetExceeded();
  if (budget.exceeded) {
    throw new AiJobError(
      `Monthly AI budget reached ($${budget.spent.toFixed(2)} of $${budget.limit.toFixed(2)}). Raise AI_MONTHLY_BUDGET_USD in .env to continue.`,
      "budget-exceeded"
    );
  }

  const model = getProviderConfig(provider).model;
  const safeUser = await maybeRedact(opts.user, Boolean(opts.transmitsPersonalData));
  const key = cacheKeyFor(opts.feature, model, `${opts.system}|${safeUser}`);

  if (opts.useCache !== false) {
    try {
      const [hit] = await db
        .select()
        .from(aiCache)
        .where(and(eq(aiCache.cacheKey, key), gte(aiCache.expiresAt, Date.now())))
        .limit(1);
      if (hit) {
        await recordUsage({
          provider,
          model,
          feature: opts.feature,
          usage: { promptTokens: 0, completionTokens: 0, costUsd: 0 },
          durationMs: 0,
          status: "cached",
        });
        return {
          data: opts.schema.parse(JSON.parse(hit.payload)),
          usage: { promptTokens: 0, completionTokens: 0, costUsd: 0 },
          model,
          provider,
          cached: true,
        };
      }
    } catch {
      // Cache read failures fall through to a fresh call.
    }
  }

  const started = Date.now();
  const providersToTry: Exclude<ProviderName, "none">[] = [provider];
  const fb = fallbackProvider();
  if (fb !== "none" && fb !== provider && getProviderConfig(fb).ready) {
    providersToTry.push(fb);
  }

  let lastError: AiJobError | null = null;
  for (const candidate of providersToTry) {
    try {
      const result = await callWithRetries(candidate, opts.system, safeUser, true, opts.maxTokens);
      const parsed = extractJson(result.text);
      const validated = opts.schema.safeParse(parsed);
      if (!validated.success) {
        throw new AiJobError(
          `AI response did not match the expected format (${validated.error.issues[0]?.message ?? "schema mismatch"}). Nothing was saved.`,
          "validation"
        );
      }
      const durationMs = Date.now() - started;
      await recordUsage({
        provider: candidate,
        model: result.model,
        feature: opts.feature,
        usage: result.usage,
        durationMs,
        status: "ok",
      });
      if (opts.useCache !== false) {
        try {
          await db
            .insert(aiCache)
            .values({
              cacheKey: key,
              feature: opts.feature,
              payload: JSON.stringify(validated.data),
              expiresAt: Date.now() + (opts.cacheTtlMs ?? 24 * 60 * 60 * 1000),
            })
            .onConflictDoNothing();
        } catch {
          // Cache write failures are non-fatal.
        }
      }
      return {
        data: validated.data,
        usage: result.usage,
        model: result.model,
        provider: candidate,
        cached: false,
      };
    } catch (err) {
      lastError =
        err instanceof AiJobError
          ? err
          : err instanceof AiCallError
            ? new AiJobError(err.message, err.code)
            : new AiJobError(String(err), "provider-error");
      await recordUsage({
        provider: candidate,
        model: getProviderConfig(candidate).model,
        feature: opts.feature,
        usage: { promptTokens: 0, completionTokens: 0, costUsd: 0 },
        durationMs: Date.now() - started,
        status: "error",
        error: lastError.message,
      });
    }
  }

  throw (
    lastError ??
    new AiJobError("AI request failed after retries. Nothing was fabricated or saved.", "provider-error")
  );
}
