"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Briefcase,
  Building2,
  CalendarClock,
  ChevronDown,
  Code2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  MessagesSquare,
  Mic2,
  Network,
  Newspaper,
  Puzzle,
  Route,
  Settings,
  Sparkles,
  Target,
  User,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Development phase for features not yet implemented (honest labeling). */
  phase?: 2 | 3 | 4 | 5;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: "main",
    label: "Main",
    items: [
      { href: "/", label: "Overview", icon: LayoutDashboard },
      { href: "/profile", label: "My Profile", icon: User },
    ],
  },
  {
    id: "resume",
    label: "Resume",
    items: [
      { href: "/resume-studio", label: "Resume Studio", icon: FileText },
      { href: "/resume-analysis", label: "Resume Analysis", icon: Target },
      { href: "/job-matching", label: "Job Matching", icon: Network, phase: 2 },
    ],
  },
  {
    id: "interview",
    label: "Interview Prep",
    items: [
      { href: "/company-research", label: "Company Research", icon: Building2 },
      { href: "/interview-coach", label: "Interview Coach", icon: Mic2 },
      { href: "/answer-bank", label: "Answer Bank", icon: MessagesSquare },
      { href: "/interview-day", label: "Interview Day", icon: CalendarClock },
    ],
  },
  {
    id: "skills",
    label: "Skills & Learning",
    items: [
      { href: "/technical-assessments", label: "Technical Assessments", icon: GraduationCap },
      { href: "/coding-playground", label: "Coding Playground", icon: Code2 },
      { href: "/learning-roadmap", label: "Learning Roadmap", icon: Route },
      { href: "/career-paths", label: "Career Paths", icon: Target },
    ],
  },
  {
    id: "jobsearch",
    label: "Job Search",
    items: [
      { href: "/job-tracker", label: "Job Tracker", icon: Briefcase },
      { href: "/job-discovery", label: "Job Discovery", icon: Newspaper },
      { href: "/portfolio", label: "Portfolio", icon: Puzzle },
    ],
  },
  {
    id: "careertools",
    label: "Career Tools",
    items: [
      { href: "/mentor", label: "AI Career Mentor", icon: Sparkles },
      { href: "/documents", label: "Documents", icon: Wrench },
      { href: "/salary", label: "Salary Assistant", icon: Wallet },
      { href: "/progress-analytics", label: "Progress Analytics", icon: BarChart3 },
    ],
  },
  {
    id: "system",
    label: "System",
    items: [{ href: "/settings", label: "Settings", icon: Settings }],
  },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  return (
    <nav aria-label="Main navigation" className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Briefcase className="h-4 w-4" aria-hidden />
        </div>
        <div>
          <p className="text-sm font-semibold leading-tight">CareerForge AI</p>
          <p className="text-xs text-muted-foreground">Career development</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-6">
        {NAV_GROUPS.map((group) => {
          const isCollapsed = collapsed[group.id] ?? false;
          const groupActive = group.items.some((i) => isActive(pathname, i.href));
          return (
            <div key={group.id} className="mb-1">
              <button
                type="button"
                onClick={() => setCollapsed((c) => ({ ...c, [group.id]: !isCollapsed }))}
                aria-expanded={!isCollapsed}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  groupActive && "text-foreground"
                )}
              >
                {group.label}
                <ChevronDown
                  className={cn("h-3.5 w-3.5 transition-transform", isCollapsed && "-rotate-90")}
                  aria-hidden
                />
              </button>
              {!isCollapsed && (
                <ul className="mt-0.5 space-y-0.5">
                  {group.items.map((item) => {
                    const active = isActive(pathname, item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={onNavigate}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                            active && "bg-accent font-medium text-accent-foreground"
                          )}
                        >
                          <item.icon className="h-4 w-4 shrink-0" aria-hidden />
                          <span className="flex-1 truncate">{item.label}</span>
                          {item.phase && (
                            <Badge variant="info" className="px-1.5 py-0 text-[10px]">
                              P{item.phase}
                            </Badge>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <div className="border-t px-5 py-3 text-xs text-muted-foreground">
        Data stays on this computer.
        <br />
        No account required.
      </div>
    </nav>
  );
}
