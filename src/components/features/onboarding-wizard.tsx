"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, SkipForward } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/primitives";
import { ArrayField } from "@/components/features/profile-form";

/**
 * Optional guided onboarding (spec §3): every step can be skipped and completed
 * later from My Profile. Nothing is required — the app works with partial data
 * and simply says when evidence is missing.
 */

type Draft = Record<string, string | number | string[] | null>;

const STEPS = [
  { id: "background", title: "Your background", description: "Education and where you are right now." },
  { id: "skills", title: "Skills & evidence", description: "What you can actually do today." },
  { id: "goals", title: "Target roles", description: "What you are aiming for." },
  { id: "study", title: "Study time & communication", description: "So the daily plan stays realistic." },
  { id: "done", title: "Done", description: "Review and finish." },
];

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>({
    educationLevel: "",
    courseDegree: "",
    graduationDate: "",
    employmentStatus: null,
    employmentGapMonths: null,
    technicalSkills: [],
    softSkills: [],
    certifications: [],
    personalProjects: [],
    preferredRoles: [],
    preferredIndustries: [],
    expectedSalaryMin: null,
    workArrangement: null,
    englishConfidence: null,
    studyHoursPerDay: null,
    portfolioUrl: "",
    githubUrl: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: string, value: string | number | string[] | null) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const finish = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, onboardedAt: Date.now() }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not save your profile");
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSaving(false);
    }
  };

  const skipAll = async () => {
    await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ onboardedAt: Date.now() }),
    }).catch(() => undefined);
    router.push("/");
  };

  const current = STEPS[step];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Welcome to CareerForge AI</h2>
        <p className="text-sm text-muted-foreground">
          A few quick questions make the recommendations specific to you. Every step is optional and can be
          completed later from <strong>My Profile</strong>.
        </p>
      </div>

      {/* Step progress */}
      <ol className="flex items-center gap-2" aria-label="Onboarding progress">
        {STEPS.map((s, i) => (
          <li key={s.id} className="flex flex-1 items-center gap-2">
            <span
              aria-current={i === step ? "step" : undefined}
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                i < step
                  ? "bg-success text-success-foreground"
                  : i === step
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-muted-foreground"
              }`}
            >
              {i < step ? <Check className="h-3.5 w-3.5" aria-hidden /> : i + 1}
            </span>
            {i < STEPS.length - 1 && <span className="h-px flex-1 bg-border" aria-hidden />}
          </li>
        ))}
      </ol>

      {error && <Alert variant="destructive">{error}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>{current.title}</CardTitle>
          <CardDescription>{current.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {step === 0 && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ob-edu">Highest education</Label>
                  <Input
                    id="ob-edu"
                    placeholder="e.g. BS Information Technology"
                    value={String(draft.educationLevel ?? "")}
                    onChange={(e) => set("educationLevel", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-grad">Graduation date</Label>
                  <Input
                    id="ob-grad"
                    placeholder="YYYY-MM or YYYY"
                    value={String(draft.graduationDate ?? "")}
                    onChange={(e) => set("graduationDate", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-status">Employment status</Label>
                  <Select
                    value={draft.employmentStatus ? String(draft.employmentStatus) : ""}
                    onValueChange={(v) => set("employmentStatus", v)}
                  >
                    <SelectTrigger id="ob-status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="employed">Employed</SelectItem>
                      <SelectItem value="unemployed">Unemployed</SelectItem>
                      <SelectItem value="student">Student</SelectItem>
                      <SelectItem value="freelancer">Freelancer</SelectItem>
                      <SelectItem value="career-shifter">Career shifter</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-gap">Employment gap (months)</Label>
                  <Input
                    id="ob-gap"
                    type="number"
                    min={0}
                    value={draft.employmentGapMonths === null ? "" : String(draft.employmentGapMonths)}
                    onChange={(e) => set("employmentGapMonths", e.target.value === "" ? null : Number(e.target.value))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Long gaps are common and manageable — the Interview Coach (Phase 2) helps you explain yours truthfully.
                  </p>
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <ArrayField
                label="Technical skills you have actually used"
                hint="Class projects, self-study, and personal projects all count."
                placeholder="e.g. HTML/CSS"
                values={(draft.technicalSkills as string[]) ?? []}
                onChange={(v) => set("technicalSkills", v)}
              />
              <ArrayField
                label="Soft skills"
                values={(draft.softSkills as string[]) ?? []}
                onChange={(v) => set("softSkills", v)}
              />
              <ArrayField
                label="Certifications & trainings"
                values={(draft.certifications as string[]) ?? []}
                onChange={(v) => set("certifications", v)}
              />
              <ArrayField
                label="Personal / academic projects"
                values={(draft.personalProjects as string[]) ?? []}
                onChange={(v) => set("personalProjects", v)}
              />
            </>
          )}

          {step === 2 && (
            <>
              <ArrayField
                label="Preferred job roles"
                placeholder="e.g. IT Support Specialist"
                values={(draft.preferredRoles as string[]) ?? []}
                onChange={(v) => set("preferredRoles", v)}
              />
              <ArrayField
                label="Preferred industries"
                values={(draft.preferredIndustries as string[]) ?? []}
                onChange={(v) => set("preferredIndustries", v)}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ob-salary">Expected salary (PHP / month)</Label>
                  <Input
                    id="ob-salary"
                    type="number"
                    value={draft.expectedSalaryMin === null ? "" : String(draft.expectedSalaryMin)}
                    onChange={(e) => set("expectedSalaryMin", e.target.value === "" ? null : Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-arrangement">Work arrangement</Label>
                  <Select
                    value={draft.workArrangement ? String(draft.workArrangement) : ""}
                    onValueChange={(v) => set("workArrangement", v)}
                  >
                    <SelectTrigger id="ob-arrangement">
                      <SelectValue placeholder="Select arrangement" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="on-site">On-site</SelectItem>
                      <SelectItem value="hybrid">Hybrid</SelectItem>
                      <SelectItem value="remote">Remote</SelectItem>
                      <SelectItem value="flexible">Flexible</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ob-english">English communication confidence</Label>
                  <Select
                    value={draft.englishConfidence === null ? "" : String(draft.englishConfidence)}
                    onValueChange={(v) => set("englishConfidence", Number(v))}
                  >
                    <SelectTrigger id="ob-english">
                      <SelectValue placeholder="Select level" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 — Very limited</SelectItem>
                      <SelectItem value="2">2 — Basic phrases</SelectItem>
                      <SelectItem value="3">3 — Workable conversations</SelectItem>
                      <SelectItem value="4">4 — Confident in interviews</SelectItem>
                      <SelectItem value="5">5 — Near-fluent professional English</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-hours">Study hours per day</Label>
                  <Input
                    id="ob-hours"
                    type="number"
                    min={0}
                    max={24}
                    step={0.5}
                    value={draft.studyHoursPerDay === null ? "" : String(draft.studyHoursPerDay)}
                    onChange={(e) => set("studyHoursPerDay", e.target.value === "" ? null : Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-github">GitHub URL (optional)</Label>
                  <Input
                    id="ob-github"
                    placeholder="https://github.com/..."
                    value={String(draft.githubUrl ?? "")}
                    onChange={(e) => set("githubUrl", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-portfolio">Portfolio URL (optional)</Label>
                  <Input
                    id="ob-portfolio"
                    placeholder="https://..."
                    value={String(draft.portfolioUrl ?? "")}
                    onChange={(e) => set("portfolioUrl", e.target.value)}
                  />
                </div>
              </div>
            </>
          )}

          {step === 4 && (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">
                That&apos;s everything. You can review and change any answer later in <strong>My Profile</strong>.
                Your data stays in the local database on this computer.
              </p>
              <Alert>
                <strong>Next step:</strong> import your existing resume in Resume Studio — the analyzer will point
                out weaknesses, and the editor helps you fix them.
              </Alert>
              <p className="text-xs text-muted-foreground">
                Optional: if you later configure an AI provider, the app will ask for consent before any resume
                content leaves your computer (Settings → Privacy).
              </p>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <Button
              variant="ghost"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden /> Back
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={skipAll} title="Skip everything — complete later in My Profile">
                <SkipForward className="h-4 w-4" aria-hidden /> Skip for now
              </Button>
              {step < STEPS.length - 1 ? (
                <Button onClick={() => setStep((s) => s + 1)}>
                  Continue <ArrowRight className="h-4 w-4" aria-hidden />
                </Button>
              ) : (
                <Button onClick={finish} disabled={saving}>
                  <Check className="h-4 w-4" aria-hidden /> {saving ? "Saving…" : "Finish"}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
