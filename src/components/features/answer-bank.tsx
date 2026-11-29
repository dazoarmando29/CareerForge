"use client";

/**
 * Personal Answer Bank (spec §26) — saved interview questions and answers as
 * flashcards with decks, bookmarks, mastery states and deterministic spaced
 * repetition. Works fully offline: no AI calls anywhere in this view.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, Skeleton } from "@/components/ui/misc";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/primitives";

// ---------------------------------------------------------------------------
// Types & constants
// ---------------------------------------------------------------------------

export type FlashcardStatus = "difficult" | "needs-practice" | "familiar" | "mastered";

export interface FlashcardDto {
  id: number;
  deck: string;
  front: string;
  back: string;
  status: FlashcardStatus;
  bookmarked: boolean;
  dueAt: number;
  intervalDays: number;
  ease: number;
  reviewCount: number;
  createdAt: number;
  updatedAt: number;
}

const STATUSES: FlashcardStatus[] = ["difficult", "needs-practice", "familiar", "mastered"];

const STATUS_META: Record<
  FlashcardStatus,
  { label: string; variant: "destructive" | "warning" | "info" | "success" }
> = {
  difficult: { label: "Difficult", variant: "destructive" },
  "needs-practice": { label: "Needs practice", variant: "warning" },
  familiar: { label: "Familiar", variant: "info" },
  mastered: { label: "Mastered", variant: "success" },
};

/** Sentinel values so a deck literally named "all" cannot collide with the filter. */
const ALL_DECKS = "__all_decks__";
const ALL_STATUSES = "__all_statuses__";

function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

// ---------------------------------------------------------------------------
// Card form dialog (create + edit)
// ---------------------------------------------------------------------------

// Type alias (not interface) so it stays assignable to Record<string, unknown>.
type CardValues = {
  deck: string;
  front: string;
  back: string;
};

function CardFormDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  initial,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  submitLabel: string;
  initial?: CardValues;
  onSubmit: (values: CardValues) => Promise<void>;
}) {
  const [deck, setDeck] = useState("General");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const wasOpen = useRef(false);

  // Reset only on the closed → open transition so typing is never clobbered.
  useEffect(() => {
    if (open && !wasOpen.current) {
      setDeck(initial?.deck ?? "General");
      setFront(initial?.front ?? "");
      setBack(initial?.back ?? "");
      setFormError(null);
    }
    wasOpen.current = open;
  }, [open, initial]);

  const submit = async () => {
    const values: CardValues = {
      deck: deck.trim() || "General",
      front: front.trim(),
      back: back.trim(),
    };
    if (!values.front) {
      setFormError("The question (front) is required.");
      return;
    }
    if (!values.back) {
      setFormError("The answer (back) is required.");
      return;
    }
    if (values.deck.length > 60) {
      setFormError("Deck name must be 60 characters or fewer.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onSubmit(values);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {formError && <Alert variant="destructive">{formError}</Alert>}
          <div className="space-y-1.5">
            <Label htmlFor="flashcard-deck">Deck</Label>
            <Input
              id="flashcard-deck"
              value={deck}
              onChange={(e) => setDeck(e.target.value)}
              placeholder="General"
              maxLength={60}
            />
            <p className="text-xs text-muted-foreground">
              Group related answers, e.g. &quot;HR Questions&quot;, &quot;Technical Basics&quot;, &quot;Employment Gap&quot;.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="flashcard-front">Question (front)</Label>
            <Textarea
              id="flashcard-front"
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder="e.g. Tell me about yourself."
              rows={2}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="flashcard-back">Answer (back)</Label>
            <Textarea
              id="flashcard-back"
              value={back}
              onChange={(e) => setBack(e.target.value)}
              placeholder="Write the answer in your own words — honest, specific, and based on your real experience."
              rows={6}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Flashcard item
// ---------------------------------------------------------------------------

function FlashcardItem({
  card,
  expanded,
  busy,
  onToggleExpand,
  onBookmark,
  onEdit,
  onDelete,
  onMark,
}: {
  card: FlashcardDto;
  expanded: boolean;
  busy: boolean;
  onToggleExpand: () => void;
  onBookmark: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onMark: (status: FlashcardStatus) => void;
}) {
  const meta = STATUS_META[card.status];
  const isDue = card.dueAt <= Date.now();

  return (
    <Card className={isDue ? "border-warning/50" : undefined}>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-medium leading-snug">{card.front}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Badge variant="secondary">{card.deck}</Badge>
              <Badge variant={meta.variant}>{meta.label}</Badge>
              {isDue ? (
                <Badge variant="warning">
                  <CalendarClock className="mr-1 h-3 w-3" aria-hidden="true" />
                  Due today
                </Badge>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Next review {formatDate(card.dueAt)} · reviewed {card.reviewCount}×
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label={card.bookmarked ? "Remove bookmark" : "Bookmark this card"}
              onClick={onBookmark}
              disabled={busy}
            >
              {card.bookmarked ? (
                <BookmarkCheck className="h-4 w-4 text-primary" />
              ) : (
                <Bookmark className="h-4 w-4" />
              )}
            </Button>
            <Button variant="ghost" size="icon" aria-label="Edit card" onClick={onEdit}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Delete card" onClick={onDelete}>
              <Trash2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={expanded ? "Hide answer" : "Show answer"}
              onClick={onToggleExpand}
            >
              {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {expanded && (
          <div className="rounded-md border bg-secondary/30 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Answer</p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{card.back}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Mark as:</span>
          {STATUSES.map((status) => (
            <Button
              key={status}
              size="sm"
              variant={card.status === status ? "default" : "outline"}
              disabled={busy}
              onClick={() => onMark(status)}
            >
              {STATUS_META[status].label}
            </Button>
          ))}
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" aria-label="Saving" />}
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function AnswerBankView() {
  const [cards, setCards] = useState<FlashcardDto[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [deckFilter, setDeckFilter] = useState<string>(ALL_DECKS);
  const [statusFilter, setStatusFilter] = useState<string>(ALL_STATUSES);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
  const [busyIds, setBusyIds] = useState<Set<number>>(() => new Set());
  const [newOpen, setNewOpen] = useState(false);
  const [editing, setEditing] = useState<FlashcardDto | null>(null);
  const [deleting, setDeleting] = useState<FlashcardDto | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch("/api/flashcards");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not load your answer bank");
      setCards((body.flashcards ?? []) as FlashcardDto[]);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
      setCards((prev) => prev ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const patchCard = useCallback(async (id: number, patch: Record<string, unknown>) => {
    const res = await fetch(`/api/flashcards/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? "Update failed");
    return body.flashcard as FlashcardDto;
  }, []);

  const replaceCard = useCallback((updated: FlashcardDto) => {
    setCards((prev) => (prev ? prev.map((c) => (c.id === updated.id ? updated : c)) : prev));
  }, []);

  const setBusy = useCallback((id: number, busy: boolean) => {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const markStatus = async (card: FlashcardDto, status: FlashcardStatus) => {
    setBusy(card.id, true);
    setActionError(null);
    try {
      // PATCHing status also advances the spaced-repetition schedule server-side.
      const updated = await patchCard(card.id, { status });
      replaceCard(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(card.id, false);
    }
  };

  const toggleBookmark = async (card: FlashcardDto) => {
    setBusy(card.id, true);
    setActionError(null);
    try {
      const updated = await patchCard(card.id, { bookmarked: !card.bookmarked });
      replaceCard(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(card.id, false);
    }
  };

  const createCard = async (values: CardValues) => {
    const res = await fetch("/api/flashcards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? "Could not save the card");
    const created = body.flashcard as FlashcardDto;
    setCards((prev) => [created, ...(prev ?? [])]);
    setNewOpen(false);
  };

  const saveEdit = async (values: CardValues) => {
    if (!editing) return;
    const updated = await patchCard(editing.id, values);
    replaceCard(updated);
    setEditing(null);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/flashcards/${deleting.id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Delete failed");
      setCards((prev) => (prev ? prev.filter((c) => c.id !== deleting.id) : prev));
      setDeleting(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setDeleteBusy(false);
    }
  };

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const decks = useMemo(() => {
    const names = new Set<string>();
    for (const card of cards ?? []) names.add(card.deck);
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [cards]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (cards ?? []).filter((card) => {
      if (deckFilter !== ALL_DECKS && card.deck !== deckFilter) return false;
      if (statusFilter !== ALL_STATUSES && card.status !== statusFilter) return false;
      if (q && !`${card.front} ${card.back} ${card.deck}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [cards, query, deckFilter, statusFilter]);

  const now = Date.now();
  const dueCards = filtered.filter((c) => c.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt);
  const laterCards = filtered.filter((c) => c.dueAt > now);
  const totalDue = (cards ?? []).filter((c) => c.dueAt <= now).length;
  const masteredCount = (cards ?? []).filter((c) => c.status === "mastered").length;
  const hasFilters = query.trim() !== "" || deckFilter !== ALL_DECKS || statusFilter !== ALL_STATUSES;

  if (cards === null && loadError === null) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-full" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            Your saved interview questions and answers, written in your own words. Mark how well you
            know each card and the practice queue reschedules itself — no AI involved.
          </p>
        </div>
        <Button onClick={() => setNewOpen(true)}>
          <Plus className="h-4 w-4" />
          New card
        </Button>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <p className="font-medium">Could not load your answer bank.</p>
          <p className="mt-1 text-sm">{loadError}</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => void load()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </Alert>
      )}
      {actionError && <Alert variant="destructive">{actionError}</Alert>}

      {/* Stats strip */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Total cards</p>
            <p className="text-2xl font-semibold">{cards?.length ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Due today</p>
            <p className="text-2xl font-semibold text-warning">{totalDue}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Mastered</p>
            <p className="text-2xl font-semibold text-success">{masteredCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search questions, answers, or decks…"
            className="pl-8"
            aria-label="Search cards"
          />
        </div>
        <Select value={deckFilter} onValueChange={setDeckFilter}>
          <SelectTrigger className="w-full sm:w-52" aria-label="Filter by deck">
            <SelectValue placeholder="All decks" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_DECKS}>All decks</SelectItem>
            {decks.map((deck) => (
              <SelectItem key={deck} value={deck}>
                {deck}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-52" aria-label="Filter by status">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_STATUSES}>All statuses</SelectItem>
            {STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {STATUS_META[status].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Empty state */}
      {(cards?.length ?? 0) === 0 && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Layers className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
            <CardTitle>Save your first interview answer</CardTitle>
            <p className="max-w-md text-sm text-muted-foreground">
              The best preparation is writing answers in your own words. Save the questions you expect
              to be asked, draft honest answers from your real experience, and practice them until they
              sound like you — not a script. Everything here works offline.
            </p>
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="h-4 w-4" />
              New card
            </Button>
          </CardContent>
        </Card>
      )}

      {(cards?.length ?? 0) > 0 && (
        <>
          {/* Due today — the practice queue */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-warning" aria-hidden="true" />
              <h2 className="text-lg font-semibold">Due today</h2>
              <Badge variant={dueCards.length > 0 ? "warning" : "success"}>{dueCards.length}</Badge>
              <p className="hidden text-sm text-muted-foreground sm:block">
                Oldest reviews first — marking a card reschedules it.
              </p>
            </div>
            {dueCards.length === 0 ? (
              <Alert variant="success">
                {hasFilters
                  ? "No cards in the current filters are due today."
                  : "Nothing is due today — nice work keeping up with your reviews."}
              </Alert>
            ) : (
              <div className="grid gap-3">
                {dueCards.map((card) => (
                  <FlashcardItem
                    key={card.id}
                    card={card}
                    expanded={expandedIds.has(card.id)}
                    busy={busyIds.has(card.id)}
                    onToggleExpand={() => toggleExpand(card.id)}
                    onBookmark={() => void toggleBookmark(card)}
                    onEdit={() => setEditing(card)}
                    onDelete={() => setDeleting(card)}
                    onMark={(status) => void markStatus(card, status)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Remaining cards */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold">All other cards</h2>
              <Badge variant="secondary">{laterCards.length}</Badge>
              {hasFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setDeckFilter(ALL_DECKS);
                    setStatusFilter(ALL_STATUSES);
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
            {laterCards.length === 0 ? (
              <Alert variant="info">
                {hasFilters
                  ? "No other cards match your search or filters."
                  : "Every card is in today's practice queue."}
              </Alert>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {laterCards.map((card) => (
                  <FlashcardItem
                    key={card.id}
                    card={card}
                    expanded={expandedIds.has(card.id)}
                    busy={busyIds.has(card.id)}
                    onToggleExpand={() => toggleExpand(card.id)}
                    onBookmark={() => void toggleBookmark(card)}
                    onEdit={() => setEditing(card)}
                    onDelete={() => setDeleting(card)}
                    onMark={(status) => void markStatus(card, status)}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* New card dialog */}
      <CardFormDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title="New flashcard"
        description="Save an interview question and your own honest answer. Nothing here is generated — this is your wording."
        submitLabel="Save card"
        onSubmit={createCard}
      />

      {/* Edit card dialog */}
      <CardFormDialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        title="Edit flashcard"
        description="Update the question, answer, or deck."
        submitLabel="Save changes"
        initial={editing ? { deck: editing.deck, front: editing.front, back: editing.back } : undefined}
        onSubmit={saveEdit}
      />

      {/* Delete confirmation dialog */}
      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this card?</DialogTitle>
            <DialogDescription>
              This permanently removes the card from your answer bank. It cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {deleting && (
            <p className="rounded-md border bg-secondary/30 p-3 text-sm">
              <span className="font-medium">Q:</span> {deleting.front}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleting(null)} disabled={deleteBusy}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void confirmDelete()} disabled={deleteBusy}>
              {deleteBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              <Trash2 className="h-4 w-4" />
              Delete card
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
        Everything in the Answer Bank is stored locally and works without internet or AI.
      </p>
    </div>
  );
}
