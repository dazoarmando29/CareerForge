"use client";

/**
 * AI Career Mentor (PROJECT_SPEC §15): persistent, evidence-based guidance.
 * Every answer shows which mode produced it (AI vs built-in offline advisor)
 * and which evidence it used. Supportive but direct; never guarantees outcomes.
 */
import { useEffect, useRef, useState } from "react";
import { Bot, Info, Loader2, Send, Sparkles, User } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";

interface ChatMessage {
  role: "user" | "mentor";
  text: string;
  mode?: string;
  evidenceUsed?: string[];
  nextActions?: string[];
  aiSkipped?: string;
}

export function MentorChatView() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [starters, setStarters] = useState<string[]>([]);
  const [meta, setMeta] = useState<{ contextNote: string; disclaimer: string } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/mentor")
      .then((r) => r.json())
      .then((body) => {
        setStarters(body.starters ?? []);
        setMeta({ contextNote: body.contextNote ?? "", disclaimer: body.disclaimer ?? "" });
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy]);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text: message }]);
    setBusy(true);
    try {
      const res = await fetch("/api/mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "The mentor could not answer.");
      setMessages((m) => [
        ...m,
        {
          role: "mentor",
          text: body.answer,
          mode: body.mode === "ai" ? `AI answer${body.model ? ` (${body.model})` : ""}` : "Built-in advisor (offline)",
          evidenceUsed: body.evidenceUsed ?? [],
          nextActions: body.nextActions ?? [],
          aiSkipped: body.aiSkipped,
        },
      ]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        {
          role: "mentor",
          text: `I could not answer that: ${err instanceof Error ? err.message : String(err)}`,
          mode: "error",
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {meta && (
        <Alert>
          <span className="inline-flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              {meta.contextNote} <em>{meta.disclaimer}</em>
            </span>
          </span>
        </Alert>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-primary" aria-hidden />
            Your career mentor
          </CardTitle>
          <CardDescription>
            Direct, evidence-based guidance — built from your profile, analyses, assessments, interviews, and
            applications. Answers are labeled with the mode that produced them.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="min-h-[240px] max-h-[480px] space-y-3 overflow-y-auto rounded-md border bg-background p-3">
            {messages.length === 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-sm text-muted-foreground">Ask me something specific — for example:</p>
                <div className="flex flex-wrap gap-2">
                  {starters.map((s) => (
                    <Button key={s} size="sm" variant="outline" onClick={() => void send(s)}>
                      {s}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className="flex gap-2.5">
                <div className="mt-0.5 shrink-0">
                  {m.role === "user" ? (
                    <User className="h-5 w-5 text-muted-foreground" aria-hidden />
                  ) : (
                    <Bot className="h-5 w-5 text-primary" aria-hidden />
                  )}
                </div>
                <div className="flex-1 space-y-1.5">
                  <div
                    className={
                      m.role === "user"
                        ? "inline-block rounded-lg bg-secondary px-3 py-2 text-sm"
                        : "rounded-lg border bg-card px-3 py-2 text-sm"
                    }
                  >
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  </div>
                  {m.role === "mentor" && m.mode && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={m.mode === "error" ? "destructive" : m.mode.startsWith("AI") ? "info" : "secondary"}>
                        {m.mode === "error" ? "error" : m.mode.startsWith("AI") ? <Sparkles className="mr-1 h-3 w-3" aria-hidden /> : null}
                        {m.mode}
                      </Badge>
                      {m.evidenceUsed && m.evidenceUsed.length > 0 && (
                        <span className="text-xs text-muted-foreground">
                          Evidence: {m.evidenceUsed.join(" · ")}
                        </span>
                      )}
                    </div>
                  )}
                  {m.aiSkipped && <p className="text-xs italic text-muted-foreground">{m.aiSkipped}</p>}
                  {m.nextActions && m.nextActions.length > 0 && (
                    <ul className="space-y-1">
                      {m.nextActions.map((a, ai) => (
                        <li key={ai} className="flex items-start gap-1.5 text-xs">
                          <CheckDot /> {a}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Thinking from your data…
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
          >
            <Textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a specific question about your job search…"
              aria-label="Message the mentor"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
            />
            <Button type="submit" disabled={busy || !input.trim()} className="self-end">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
              Send
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function CheckDot() {
  return <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden />;
}
