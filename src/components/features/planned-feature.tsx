import Link from "next/link";
import { CalendarClock, Construction } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

/**
 * Honest placeholder for features planned in later phases.
 * Deliberately NOT a fake UI: nothing here pretends to work.
 */
export function PlannedFeature({
  title,
  phase,
  description,
  capabilities,
}: {
  title: string;
  phase: 2 | 3 | 4 | 5;
  description: string;
  capabilities: string[];
}) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Construction className="h-5 w-5 text-warning" aria-hidden />
            <CardTitle>{title}</CardTitle>
            <Badge variant="warning">Planned — Phase {phase}</Badge>
          </div>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            This feature is part of the documented roadmap and is <strong>not implemented yet</strong>.
            Nothing on this page is interactive on purpose — the app never shows controls that only
            appear to work.
          </p>
          <div>
            <p className="section-title mb-2">What it will include</p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {capabilities.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <Button asChild variant="outline" size="sm">
              <Link href="/">
                <CalendarClock className="h-4 w-4" aria-hidden /> See what you can do today
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/settings">Check the roadmap in Settings</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
