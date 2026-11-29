"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Plus, X } from "lucide-react";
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
import type { ProfileDto } from "@/types/profile";

type FormState = Partial<ProfileDto>;

const EMPTY: FormState = {
  fullName: "",
  email: "",
  phone: "",
  location: "",
  educationLevel: "",
  courseDegree: "",
  graduationDate: "",
  workExperienceYears: null,
  internships: [],
  employmentHistory: [],
  employmentStatus: null,
  employmentGapMonths: null,
  technicalSkills: [],
  softSkills: [],
  certifications: [],
  personalProjects: [],
  preferredRoles: [],
  preferredIndustries: [],
  expectedSalaryMin: null,
  expectedSalaryMax: null,
  currency: "PHP",
  workArrangement: null,
  preferredLocation: "",
  englishConfidence: null,
  studyHoursPerDay: null,
  portfolioUrl: "",
  githubUrl: "",
  linkedinUrl: "",
  professionalSummary: "",
};

/** Chip-style list editor for array fields (skills, roles, etc.). */
export function ArrayField({
  label,
  values,
  onChange,
  placeholder,
  hint,
}: {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  hint?: string;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (v && !values.includes(v)) onChange([...values, v]);
    setDraft("");
  };
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="flex gap-2">
        <Input
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <Button type="button" variant="outline" onClick={add} aria-label={`Add ${label}`}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 pt-1">
          {values.map((v) => (
            <li
              key={v}
              className="inline-flex items-center gap-1 rounded-full border bg-secondary px-2.5 py-0.5 text-xs"
            >
              {v}
              <button
                type="button"
                onClick={() => onChange(values.filter((x) => x !== v))}
                className="rounded-full p-0.5 hover:bg-background"
                aria-label={`Remove ${v}`}
              >
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ProfileForm({ onSaved }: { onSaved?: (p: ProfileDto) => void }) {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((body) => {
        if (body.profile) setForm({ ...EMPTY, ...body.profile });
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Save failed");
      setSavedAt(Date.now());
      onSaved?.(body.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="skeleton h-32 w-full" />
        <div className="skeleton h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive">{error}</Alert>}
      {savedAt && !error && (
        <Alert variant="success">
          <span className="inline-flex items-center gap-1.5">
            <Check className="h-4 w-4" aria-hidden /> Profile saved.
          </span>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Personal information</CardTitle>
          <CardDescription>
            Only what employers actually need. Never add religion, marital status, government IDs, or birth date —
            this app will flag those in the resume analyzer.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" value={form.fullName ?? ""} onChange={(e) => set("fullName", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={form.email ?? ""} onChange={(e) => set("email", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              placeholder="City, Philippines"
              value={form.location ?? ""}
              onChange={(e) => set("location", e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Education & experience</CardTitle>
          <CardDescription>Be truthful — every recommendation is built from these facts.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="educationLevel">Highest education</Label>
            <Input
              id="educationLevel"
              placeholder="e.g. Bachelor of Science in Information Technology"
              value={form.educationLevel ?? ""}
              onChange={(e) => set("educationLevel", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="courseDegree">Course / degree</Label>
            <Input id="courseDegree" value={form.courseDegree ?? ""} onChange={(e) => set("courseDegree", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="graduationDate">Graduation date</Label>
            <Input
              id="graduationDate"
              placeholder="YYYY-MM or YYYY"
              value={form.graduationDate ?? ""}
              onChange={(e) => set("graduationDate", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="workExperienceYears">Years of work experience</Label>
            <Input
              id="workExperienceYears"
              type="number"
              min={0}
              max={60}
              value={form.workExperienceYears ?? ""}
              onChange={(e) =>
                set("workExperienceYears", e.target.value === "" ? null : Number(e.target.value))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="employmentStatus">Current employment status</Label>
            <Select
              value={form.employmentStatus ?? ""}
              onValueChange={(v) => set("employmentStatus", v as ProfileDto["employmentStatus"])}
            >
              <SelectTrigger id="employmentStatus">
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
            <Label htmlFor="gap">Employment gap (months)</Label>
            <Input
              id="gap"
              type="number"
              min={0}
              value={form.employmentGapMonths ?? ""}
              onChange={(e) =>
                set("employmentGapMonths", e.target.value === "" ? null : Number(e.target.value))
              }
            />
          </div>
          <div className="sm:col-span-2">
            <ArrayField
              label="Internships / training"
              hint="One per entry, press Enter to add."
              placeholder="e.g. IT Intern at ... (company, role, dates)"
              values={form.internships ?? []}
              onChange={(v) => set("internships", v)}
            />
          </div>
          <div className="sm:col-span-2">
            <ArrayField
              label="Employment history"
              hint="One entry per line: role, company, dates. Leave empty if none — that is fine."
              placeholder="e.g. Service Crew, XYZ Fastfood, 2022-2023"
              values={form.employmentHistory ?? []}
              onChange={(v) => set("employmentHistory", v)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Skills & achievements</CardTitle>
          <CardDescription>
            List only skills you have actually used (class projects and self-study count as real experience).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ArrayField
            label="Technical skills"
            hint={'Be specific: "MySQL", "Windows troubleshooting", "HTML/CSS".'}
            values={form.technicalSkills ?? []}
            onChange={(v) => set("technicalSkills", v)}
          />
          <ArrayField
            label="Soft skills"
            values={form.softSkills ?? []}
            onChange={(v) => set("softSkills", v)}
          />
          <ArrayField
            label="Certifications & trainings"
            values={form.certifications ?? []}
            onChange={(v) => set("certifications", v)}
          />
          <ArrayField
            label="Personal / academic projects"
            values={form.personalProjects ?? []}
            onChange={(v) => set("personalProjects", v)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Job preferences</CardTitle>
          <CardDescription>Used to match roles and tailor recommendations.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <ArrayField
            label="Preferred job roles"
            placeholder="e.g. IT Support Specialist"
            values={form.preferredRoles ?? []}
            onChange={(v) => set("preferredRoles", v)}
          />
          <ArrayField
            label="Preferred industries"
            values={form.preferredIndustries ?? []}
            onChange={(v) => set("preferredIndustries", v)}
          />
          <div className="space-y-1.5">
            <Label htmlFor="salaryMin">Expected salary (min, PHP / month)</Label>
            <Input
              id="salaryMin"
              type="number"
              value={form.expectedSalaryMin ?? ""}
              onChange={(e) => set("expectedSalaryMin", e.target.value === "" ? null : Number(e.target.value))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="salaryMax">Expected salary (max, PHP / month)</Label>
            <Input
              id="salaryMax"
              type="number"
              value={form.expectedSalaryMax ?? ""}
              onChange={(e) => set("expectedSalaryMax", e.target.value === "" ? null : Number(e.target.value))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="workArrangement">Preferred work arrangement</Label>
            <Select
              value={form.workArrangement ?? ""}
              onValueChange={(v) => set("workArrangement", v as ProfileDto["workArrangement"])}
            >
              <SelectTrigger id="workArrangement">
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
          <div className="space-y-1.5">
            <Label htmlFor="preferredLocation">Preferred location</Label>
            <Input
              id="preferredLocation"
              value={form.preferredLocation ?? ""}
              onChange={(e) => set("preferredLocation", e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Communication & study time</CardTitle>
          <CardDescription>
            Honest self-assessment here makes the daily plan realistic and the interview prep targeted.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="english">English communication confidence (1–5)</Label>
            <Select
              value={form.englishConfidence ? String(form.englishConfidence) : ""}
              onValueChange={(v) => set("englishConfidence", Number(v))}
            >
              <SelectTrigger id="english">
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
            <Label htmlFor="studyHours">Available study hours per day</Label>
            <Input
              id="studyHours"
              type="number"
              min={0}
              max={24}
              step={0.5}
              value={form.studyHoursPerDay ?? ""}
              onChange={(e) => set("studyHoursPerDay", e.target.value === "" ? null : Number(e.target.value))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="portfolioUrl">Portfolio URL</Label>
            <Input
              id="portfolioUrl"
              placeholder="https://..."
              value={form.portfolioUrl ?? ""}
              onChange={(e) => set("portfolioUrl", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="githubUrl">GitHub URL</Label>
            <Input
              id="githubUrl"
              placeholder="https://github.com/..."
              value={form.githubUrl ?? ""}
              onChange={(e) => set("githubUrl", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="linkedinUrl">LinkedIn URL</Label>
            <Input
              id="linkedinUrl"
              placeholder="https://linkedin.com/in/..."
              value={form.linkedinUrl ?? ""}
              onChange={(e) => set("linkedinUrl", e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="professionalSummary">Professional summary (optional draft)</Label>
            <Textarea
              id="professionalSummary"
              rows={3}
              value={form.professionalSummary ?? ""}
              onChange={(e) => set("professionalSummary", e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Button onClick={save} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />}
          Save profile
        </Button>
        {savedAt && <p className="text-xs text-muted-foreground">Last saved {new Date(savedAt).toLocaleTimeString()}</p>}
      </div>
    </div>
  );
}
