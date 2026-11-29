"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Sidebar } from "./sidebar";
import { ThemeToggle } from "./theme-toggle";
import { OfflineIndicator } from "./offline-indicator";
import { CommandPalette, CommandPaletteTrigger } from "@/components/features/command-palette";
import { Button } from "@/components/ui/button";

function pageTitle(pathname: string): string {
  const map: Record<string, string> = {
    "/": "Overview",
    "/profile": "My Profile",
    "/resume-studio": "Resume Studio",
    "/resume-analysis": "Resume Analysis",
    "/job-tracker": "Job Tracker",
    "/settings": "Settings",
    "/onboarding": "Get Started",
    "/job-matching": "Job Matching",
    "/company-research": "Company Research",
    "/interview-coach": "Interview Coach",
    "/answer-bank": "Answer Bank",
    "/interview-day": "Interview Day",
    "/technical-assessments": "Technical Assessments",
    "/coding-playground": "Coding Playground",
    "/learning-roadmap": "Learning Roadmap",
    "/career-paths": "Career Paths",
    "/job-discovery": "Job Discovery",
    "/portfolio": "Portfolio",
    "/mentor": "AI Career Mentor",
    "/documents": "Documents",
    "/salary": "Salary Assistant",
    "/progress-analytics": "Progress Analytics",
  };
  const match = Object.keys(map)
    .filter((k) => (k === "/" ? pathname === "/" : pathname.startsWith(k)))
    .sort((a, b) => b.length - a.length)[0];
  return map[match] ?? "CareerForge AI";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close the mobile drawer on navigation.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <div className="flex min-h-screen">
      {/* Keyboard: skip directly to content (accessibility, spec §27). */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      {/* Desktop sidebar */}
      <aside aria-label="Primary" className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 border-r bg-card lg:block">
        <Sidebar />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden" role="dialog" aria-label="Navigation">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <div className="absolute inset-y-0 left-0 w-72 bg-card shadow-xl">
            <div className="flex justify-end p-2">
              <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)} aria-label="Close navigation">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex w-full flex-col lg:pl-64">
        <header
          data-app-header
          className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-6"
        >
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <h1 className="flex-1 truncate text-sm font-semibold text-foreground">
            {pageTitle(pathname)}
          </h1>
          <CommandPaletteTrigger />
          <ThemeToggle />
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>

      <CommandPalette />
      <OfflineIndicator />
    </div>
  );
}
