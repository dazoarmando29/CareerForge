"use client";

/**
 * Global search + command palette (Ctrl+K / Cmd+K, or "/" outside inputs).
 *
 * `CommandPalette` is self-registering: mount it anywhere in the client tree
 * (e.g. the app shell) and it listens for the keyboard shortcuts.
 * `CommandPaletteTrigger` is the tiny "Ctrl K" ghost button for the topbar; it
 * opens the palette through a window event so the two can be mounted apart.
 */
import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Building2,
  Compass,
  FileText,
  FolderKanban,
  Layers,
  Mic,
  Search,
  ScrollText,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PAGE_DESTINATIONS, type SearchHit, type SearchHitType } from "@/lib/search/fuzzy";

// ---------------------------------------------------------------------------
// Open signal (trigger button → palette)
// ---------------------------------------------------------------------------

const OPEN_EVENT = "careerforge:command-palette:open";

function requestOpen(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(OPEN_EVENT));
  }
}

// ---------------------------------------------------------------------------
// Result row metadata
// ---------------------------------------------------------------------------

interface TypeMeta {
  label: string;
  icon: LucideIcon;
  className: string;
}

const TYPE_META: Record<SearchHitType, TypeMeta> = {
  page: { label: "page", icon: Compass, className: "bg-primary/10 text-primary" },
  resume: { label: "resume", icon: FileText, className: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
  application: { label: "application", icon: Briefcase, className: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
  card: { label: "card", icon: Layers, className: "bg-violet-500/10 text-violet-600 dark:text-violet-400" },
  document: { label: "document", icon: ScrollText, className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  company: { label: "company", icon: Building2, className: "bg-rose-500/10 text-rose-600 dark:text-rose-400" },
  project: { label: "project", icon: FolderKanban, className: "bg-orange-500/10 text-orange-600 dark:text-orange-400" },
  session: { label: "session", icon: Mic, className: "bg-sky-500/10 text-sky-600 dark:text-sky-400" },
};

/** The 21 module destinations as quick-jump hits while the query is empty. */
function quickJumpHits(): SearchHit[] {
  return PAGE_DESTINATIONS.map((page) => ({
    type: "page" as const,
    id: page.href,
    title: page.title,
    subtitle: page.href,
    href: page.href,
  }));
}

/** True when the event target is a text-entry surface (typing "/" must not open). */
function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable
  );
}

function optionId(index: number): string {
  return `command-palette-option-${index}`;
}

// ---------------------------------------------------------------------------
// CommandPalette
// ---------------------------------------------------------------------------

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [hits, setHits] = React.useState<SearchHit[]>(() => quickJumpHits());
  const [loading, setLoading] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);

  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const restoreFocusRef = React.useRef<HTMLElement | null>(null);
  const openRef = React.useRef(false);
  openRef.current = open;

  const close = React.useCallback(() => {
    setOpen(false);
    const restore = restoreFocusRef.current;
    restoreFocusRef.current = null;
    if (restore && typeof restore.focus === "function") restore.focus();
  }, []);

  const openPalette = React.useCallback(() => {
    restoreFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery("");
    setHits(quickJumpHits());
    setActiveIndex(0);
    setLoading(false);
    setOpen(true);
  }, []);

  // --- Global shortcuts ----------------------------------------------------
  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // Ctrl/Cmd+K always opens, even while typing in an input.
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!openRef.current) openPalette();
        return;
      }
      // "/" opens only when the user is not typing somewhere.
      if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.repeat) {
        if (openRef.current || isEditableTarget(event.target)) return;
        event.preventDefault();
        openPalette();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_EVENT, openPalette);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_EVENT, openPalette);
    };
  }, [openPalette]);

  // --- Focus + scroll lock while open -------------------------------------
  React.useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // --- Debounced live search ----------------------------------------------
  React.useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length === 0) {
      setHits(quickJumpHits());
      setLoading(false);
      return;
    }
    if (q.length < 2) {
      setHits([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`search failed (${res.status})`))))
        .then((data: { results?: SearchHit[] }) => {
          if (controller.signal.aborted) return;
          setHits(Array.isArray(data.results) ? data.results : []);
          setLoading(false);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setHits([]);
          setLoading(false);
        });
    }, 150);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  // --- Keep the active row in range ---------------------------------------
  React.useEffect(() => {
    setActiveIndex(0);
  }, [hits]);

  // --- Keyboard navigation -------------------------------------------------
  function onDialogKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (hits.length > 0) setActiveIndex((index) => (index + 1) % hits.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (hits.length > 0) setActiveIndex((index) => (index - 1 + hits.length) % hits.length);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const hit = hits[activeIndex];
      if (hit) {
        close();
        router.push(hit.href);
      }
    }
  }

  function selectHit(hit: SearchHit) {
    close();
    router.push(hit.href);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh]">
      <div className="fixed inset-0 bg-black/50 animate-fade-in" aria-hidden="true" onClick={close} />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="relative w-full max-w-xl overflow-hidden rounded-xl border bg-card shadow-2xl"
        onKeyDown={onDialogKeyDown}
      >
        <div className="flex items-center gap-2 border-b px-4">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search pages, resumes, jobs, flashcards…"
            className="w-full bg-transparent py-3.5 text-sm outline-none placeholder:text-muted-foreground"
            aria-label="Search"
            aria-controls="command-palette-list"
            aria-activedescendant={hits.length > 0 ? optionId(activeIndex) : undefined}
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">esc</kbd>
        </div>

        <ul
          id="command-palette-list"
          role="listbox"
          aria-label="Search results"
          className="max-h-[320px] overflow-y-auto p-2"
        >
          {loading ? (
            <li role="option" aria-disabled="true" aria-selected="false" className="px-3 py-6 text-center text-sm text-muted-foreground">
              Searching…
            </li>
          ) : hits.length === 0 ? (
            <li role="option" aria-disabled="true" aria-selected="false" className="px-3 py-6 text-center text-sm text-muted-foreground">
              {query.trim().length < 2 && query.trim().length > 0
                ? "Keep typing — at least 2 characters."
                : `No results for “${query.trim()}”.`}
            </li>
          ) : (
            hits.map((hit, index) => {
              const meta = TYPE_META[hit.type] ?? TYPE_META.page;
              const Icon = meta.icon;
              return (
                <li
                  key={`${hit.type}:${hit.id}`}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => selectHit(hit)}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2",
                    index === activeIndex && "bg-accent"
                  )}
                >
                  <span
                    className={cn("inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md", meta.className)}
                    aria-hidden="true"
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{hit.title}</span>
                    {hit.subtitle ? (
                      <span className="block truncate text-xs text-muted-foreground">{hit.subtitle}</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {meta.label}
                  </span>
                </li>
              );
            })
          )}
        </ul>

        <div className="border-t px-4 py-2 text-xs text-muted-foreground">↑↓ navigate · ⏎ open · esc close</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Trigger button (mount in the topbar)
// ---------------------------------------------------------------------------

export function CommandPaletteTrigger({ className }: { className?: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn("gap-2 px-2 text-muted-foreground hover:text-foreground", className)}
      onClick={requestOpen}
      aria-label="Open command palette"
    >
      <Search className="h-4 w-4" aria-hidden="true" />
      <span className="hidden text-sm sm:inline">Search</span>
      <kbd className="pointer-events-none rounded border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
        Ctrl K
      </kbd>
    </Button>
  );
}
