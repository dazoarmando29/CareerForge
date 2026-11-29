"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Minimal login page for the optional APP_PASSWORD access gate (§29).
 * Only reachable when APP_PASSWORD is set — otherwise the middleware lets
 * every request through and this page is not required.
 */
export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [required, setRequired] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/auth")
      .then((res) => res.json())
      .then((data: { required?: boolean }) => {
        if (!cancelled && typeof data.required === "boolean") setRequired(data.required);
      })
      .catch(() => {
        // Unknown: assume the password is required and let the form handle it.
        if (!cancelled) setRequired(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        router.push("/");
        router.refresh();
        return;
      }
      setError(data.error ?? "Sign-in failed. Please try again.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <div className="flex items-center gap-2">
            <LockKeyhole className="h-5 w-5 text-primary" aria-hidden />
            <CardTitle>Sign in to CareerForge AI</CardTitle>
          </div>
          <CardDescription>
            Enter the app password to continue.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {required === false ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                No app password is set — this app is open on this device. Nothing to sign in to.
              </p>
              <Button asChild className="w-full">
                <Link href="/">Continue to the app</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="app-password">App password</Label>
                <Input
                  id="app-password"
                  type="password"
                  autoComplete="current-password"
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "login-error" : "login-note"}
                />
              </div>
              {error ? (
                <p id="login-error" role="alert" className="text-sm font-medium text-destructive">
                  {error}
                </p>
              ) : null}
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Checking…" : "Unlock"}
              </Button>
            </form>
          )}

          <div className="flex items-start gap-2 border-t border-border pt-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <p id="login-note" className="text-xs text-muted-foreground">
              This password protects access to your CareerForge data on this device. It is set via
              the APP_PASSWORD environment variable. If it is not set, the app is open — the default
              for personal use.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
