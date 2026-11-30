/**
 * AI provider adapters (thin HTTP clients behind one interface).
 * Supports OpenAI-compatible APIs (OpenAI, OpenRouter, Ollama), Google Gemini,
 * and Anthropic Claude. All calls go through the runner in ./runner.ts which
 * adds timeouts, retries, budget guard, validation, and usage tracking.
 */
import type { ProviderName } from "./config";
import { getProviderConfig, type ProviderConfig } from "./config";

export interface AiUsage {
  promptTokens: number;
  completionTokens: number;
  costUsd: number;
}

export interface AiCompletionResult {
  text: string;
  usage: AiUsage;
  model: string;
}

export class AiCallError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "not-configured"
      | "timeout"
      | "rate-limited"
      | "auth"
      | "provider-error"
      | "invalid-response"
      | "budget-exceeded"
      | "consent-required",
    public readonly status?: number
  ) {
    super(message);
    this.name = "AiCallError";
  }
}

export interface CompletionRequest {
  system: string;
  user: string;
  timeoutMs: number;
  /** Prefer JSON output where the provider supports it. */
  json?: boolean;
  /** Upper bound on generated tokens (Ollama); defaults to 1024. */
  maxTokens?: number;
}

async function fetchJson(url: string, init: RequestInit, timeoutMs: number): Promise<Record<string, any>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let body: Record<string, any> = {};
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      body = { raw: text };
    }
    if (!res.ok) {
      const msg =
        body?.error?.message ?? body?.message ?? body?.raw ?? `HTTP ${res.status}`;
      if (res.status === 401 || res.status === 403) {
        throw new AiCallError(`Provider authentication failed: ${String(msg).slice(0, 300)}`, "auth", res.status);
      }
      if (res.status === 429) {
        throw new AiCallError(`Provider rate limit hit: ${String(msg).slice(0, 300)}`, "rate-limited", res.status);
      }
      throw new AiCallError(`Provider error: ${String(msg).slice(0, 300)}`, "provider-error", res.status);
    }
    return body;
  } catch (err) {
    if (err instanceof AiCallError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new AiCallError(`AI request timed out after ${timeoutMs}ms.`, "timeout");
    }
    throw new AiCallError(
      `Could not reach the AI provider: ${err instanceof Error ? err.message : String(err)}`,
      "provider-error"
    );
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Adapters
// ---------------------------------------------------------------------------

async function openAiCompatible(cfg: ProviderConfig, req: CompletionRequest): Promise<AiCompletionResult> {
  const isOllama = cfg.name === "ollama";
  if (!isOllama && !cfg.apiKey) {
    throw new AiCallError(`${cfg.label} is not configured (missing API key).`, "not-configured");
  }
  const url = isOllama
    ? `${cfg.baseUrl}/api/chat`
    : `${cfg.baseUrl}/chat/completions`;
  const body = await fetchJson(
    url,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: cfg.model,
        messages: [
          { role: "system", content: req.system },
          { role: "user", content: req.user },
        ],
        temperature: 0.3,
        ...(isOllama
          ? {
              stream: false,
              format: req.json ? "json" : undefined,
              // Bound generation so CPU inference stays within proxy timeouts.
              options: { num_predict: req.maxTokens ?? 1024, temperature: 0.3 },
            }
          : req.json
            ? { response_format: { type: "json_object" } }
            : {}),
      }),
    },
    req.timeoutMs
  );
  const text: string =
    body?.message?.content ?? // ollama
    body?.choices?.[0]?.message?.content ??
    "";
  if (!text) throw new AiCallError("Provider returned an empty response.", "invalid-response");
  return {
    text,
    model: body?.model ?? cfg.model,
    usage: {
      promptTokens: body?.prompt_eval_count ?? body?.usage?.prompt_tokens ?? 0,
      completionTokens: body?.eval_count ?? body?.usage?.completion_tokens ?? 0,
      costUsd: 0,
    },
  };
}

async function gemini(cfg: ProviderConfig, req: CompletionRequest): Promise<AiCompletionResult> {
  if (!cfg.apiKey) throw new AiCallError("Google Gemini is not configured (missing API key).", "not-configured");
  const url = `${cfg.baseUrl}/models/${cfg.model}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
  const body = await fetchJson(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: req.system }] },
        contents: [{ role: "user", parts: [{ text: req.user }] }],
        generationConfig: {
          temperature: 0.3,
          ...(req.json ? { responseMimeType: "application/json" } : {}),
        },
      }),
    },
    req.timeoutMs
  );
  const text: string = body?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") ?? "";
  if (!text) throw new AiCallError("Gemini returned an empty response.", "invalid-response");
  return {
    text,
    model: cfg.model,
    usage: {
      promptTokens: body?.usageMetadata?.promptTokenCount ?? 0,
      completionTokens: body?.usageMetadata?.candidatesTokenCount ?? 0,
      costUsd: 0,
    },
  };
}

async function claude(cfg: ProviderConfig, req: CompletionRequest): Promise<AiCompletionResult> {
  if (!cfg.apiKey) throw new AiCallError("Anthropic Claude is not configured (missing API key).", "not-configured");
  const body = await fetchJson(
    `${cfg.baseUrl}/messages`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": cfg.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: cfg.model,
        max_tokens: 4096,
        system: req.system,
        messages: [{ role: "user", content: req.user }],
        temperature: 0.3,
      }),
    },
    req.timeoutMs
  );
  const text: string = body?.content?.map((c: any) => c.text).join("") ?? "";
  if (!text) throw new AiCallError("Claude returned an empty response.", "invalid-response");
  return {
    text,
    model: cfg.model,
    usage: {
      promptTokens: body?.usage?.input_tokens ?? 0,
      completionTokens: body?.usage?.output_tokens ?? 0,
      costUsd: 0,
    },
  };
}

export async function completeWithProvider(
  provider: Exclude<ProviderName, "none">,
  req: CompletionRequest
): Promise<AiCompletionResult> {
  const cfg = getProviderConfig(provider);
  switch (provider) {
    case "openai":
    case "openrouter":
    case "ollama":
      return openAiCompatible(cfg, req);
    case "gemini":
      return gemini(cfg, req);
    case "claude":
      return claude(cfg, req);
    default:
      throw new AiCallError(`Unknown provider "${provider}".`, "not-configured");
  }
}

/**
 * Robust JSON extraction: strips markdown fences and extracts the outermost
 * JSON object/array from noisy model output.
 */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const trimmed = candidate.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const startObj = trimmed.indexOf("{");
    const startArr = trimmed.indexOf("[");
    const start =
      startObj === -1 ? startArr : startArr === -1 ? startObj : Math.min(startObj, startArr);
    if (start === -1) throw new AiCallError("Model response did not contain JSON.", "invalid-response");
    const closer = trimmed[start] === "{" ? "}" : "]";
    const end = trimmed.lastIndexOf(closer);
    if (end <= start) throw new AiCallError("Model response contained incomplete JSON.", "invalid-response");
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      throw new AiCallError("Model response contained malformed JSON.", "invalid-response");
    }
  }
}
