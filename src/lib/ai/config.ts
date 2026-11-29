/**
 * AI provider configuration (server-side only).
 * API keys are read exclusively from process.env and are NEVER returned to the
 * client — the settings page only sees provider status metadata.
 */

export type ProviderName = "openai" | "gemini" | "claude" | "openrouter" | "ollama" | "none";

export interface ProviderConfig {
  name: Exclude<ProviderName, "none">;
  label: string;
  baseUrl: string;
  model: string;
  apiKey: string | null;
  /** True when the provider is ready to use with the current environment. */
  ready: boolean;
  /** Free/local options are flagged so the UI can recommend them first. */
  free: boolean;
  setupHint: string;
}

function env(key: string): string | undefined {
  const v = process.env[key];
  return v && v.trim().length > 0 ? v.trim() : undefined;
}

export function getProviderConfig(name: Exclude<ProviderName, "none">): ProviderConfig {
  switch (name) {
    case "openai":
      return {
        name,
        label: "OpenAI",
        baseUrl: env("OPENAI_BASE_URL") ?? "https://api.openai.com/v1",
        model: env("OPENAI_MODEL") ?? "gpt-4o-mini",
        apiKey: env("OPENAI_API_KEY") ?? null,
        ready: Boolean(env("OPENAI_API_KEY")),
        free: false,
        setupHint: "Get a key at platform.openai.com and set OPENAI_API_KEY in .env.",
      };
    case "gemini":
      return {
        name,
        label: "Google Gemini",
        baseUrl: "https://generativelanguage.googleapis.com/v1beta",
        model: env("GEMINI_MODEL") ?? "gemini-2.0-flash",
        apiKey: env("GEMINI_API_KEY") ?? null,
        ready: Boolean(env("GEMINI_API_KEY")),
        free: true,
        setupHint: "Get a free key at aistudio.google.com and set GEMINI_API_KEY in .env.",
      };
    case "claude":
      return {
        name,
        label: "Anthropic Claude",
        baseUrl: "https://api.anthropic.com/v1",
        model: env("ANTHROPIC_MODEL") ?? "claude-sonnet-4-5-20250929",
        apiKey: env("ANTHROPIC_API_KEY") ?? null,
        ready: Boolean(env("ANTHROPIC_API_KEY")),
        free: false,
        setupHint: "Get a key at console.anthropic.com and set ANTHROPIC_API_KEY in .env.",
      };
    case "openrouter":
      return {
        name,
        label: "OpenRouter",
        baseUrl: "https://openrouter.ai/api/v1",
        model: env("OPENROUTER_MODEL") ?? "meta-llama/llama-3.1-8b-instruct:free",
        apiKey: env("OPENROUTER_API_KEY") ?? null,
        ready: Boolean(env("OPENROUTER_API_KEY")),
        free: true,
        setupHint: "Get a key at openrouter.ai (free models available) and set OPENROUTER_API_KEY in .env.",
      };
    case "ollama":
      return {
        name,
        label: "Ollama (local)",
        baseUrl: env("OLLAMA_BASE_URL") ?? "http://127.0.0.1:11434",
        model: env("OLLAMA_MODEL") ?? "llama3.2",
        apiKey: null,
        ready: true, // no key needed; connectivity is checked at call time
        free: true,
        setupHint: "Install Ollama from ollama.com, run `ollama pull llama3.2`. Data stays on your computer.",
      };
  }
}

export function primaryProvider(): ProviderName {
  const name = (env("AI_PROVIDER") ?? "none") as ProviderName;
  return ["openai", "gemini", "claude", "openrouter", "ollama", "none"].includes(name)
    ? name
    : "none";
}

export function fallbackProvider(): ProviderName {
  const name = (env("AI_FALLBACK_PROVIDER") ?? "none") as ProviderName;
  return ["openai", "gemini", "claude", "openrouter", "ollama", "none"].includes(name)
    ? name
    : "none";
}

export function aiTimeoutMs(): number {
  return Number(env("AI_TIMEOUT_MS") ?? 60_000);
}

export function aiMaxRetries(): number {
  return Number(env("AI_MAX_RETRIES") ?? 2);
}

export function aiMonthlyBudgetUsd(): number {
  return Number(env("AI_MONTHLY_BUDGET_USD") ?? 5);
}

export function searchProvider(): { name: "tavily" | "brave" | "none"; apiKey: string | null } {
  const name = (env("SEARCH_PROVIDER") ?? "none") as "tavily" | "brave" | "none";
  if (name === "tavily") return { name, apiKey: env("TAVILY_API_KEY") ?? null };
  if (name === "brave") return { name, apiKey: env("BRAVE_SEARCH_API_KEY") ?? null };
  return { name: "none", apiKey: null };
}

/** Public-safe status for the settings UI. Contains NO secrets. */
export interface AiStatusPublic {
  provider: ProviderName;
  fallback: ProviderName;
  configured: boolean;
  model: string | null;
  providerLabel: string | null;
  setupHint: string | null;
  free: boolean;
  timeoutMs: number;
  maxRetries: number;
  budgetUsd: number;
  searchProvider: string;
  searchConfigured: boolean;
}

export function aiStatusPublic(): AiStatusPublic {
  const provider = primaryProvider();
  const cfg = provider === "none" ? null : getProviderConfig(provider);
  const search = searchProvider();
  return {
    provider,
    fallback: fallbackProvider(),
    configured: provider !== "none" && (cfg?.ready ?? false),
    model: cfg?.model ?? null,
    providerLabel: cfg?.label ?? null,
    setupHint: cfg?.setupHint ?? "Set AI_PROVIDER in .env to enable AI features. The app works fully without AI.",
    free: cfg?.free ?? false,
    timeoutMs: aiTimeoutMs(),
    maxRetries: aiMaxRetries(),
    budgetUsd: aiMonthlyBudgetUsd(),
    searchProvider: search.name,
    searchConfigured: Boolean(search.apiKey),
  };
}
