"use client";

/**
 * Salary & Negotiation Assistant (PROJECT_SPEC §24).
 * Take-home pay estimator, statutory-source panel with effective dates,
 * remote vs on-site expense comparison, offer comparison, and negotiation
 * tips. Every figure is computed from src/lib/salary/calculator.ts and labeled
 * as an ESTIMATE — statutory rates always ship with their effective dates and
 * official-source links (BIR / SSS / PhilHealth / Pag-IBIG) so nothing stale is
 * ever presented as a guaranteed current fact.
 */
import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRightLeft,
  Briefcase,
  Calculator,
  ExternalLink,
  Gift,
  Home,
  Info,
  Laptop,
  Lightbulb,
  Mail,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import {
  NEGOTIATION_TIPS,
  STATUTORY_SOURCES,
  compareExpenses,
  compareOffers,
  computeSalaryBreakdown,
  type OfferInput,
} from "@/lib/salary/calculator";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** "₱12,345.67" — en-PH grouping, 2 decimals max. */
function peso(value: number): string {
  return `₱${value.toLocaleString("en-PH", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

/** Parse a money input; empty or invalid → 0 (inputs clamp at zero). */
function money(text: string): number {
  const n = Number(text.replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function count(text: string): number {
  const n = Number(text);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// ---------------------------------------------------------------------------
// Take-home estimator
// ---------------------------------------------------------------------------

function TakeHomePanel() {
  const [basis, setBasis] = React.useState<"monthly" | "annual">("monthly");
  const [grossText, setGrossText] = React.useState("30000");

  const grossValue = money(grossText);
  const monthlyGross = basis === "monthly" ? grossValue : grossValue / 12;
  const breakdown = React.useMemo(() => computeSalaryBreakdown(monthlyGross), [monthlyGross]);

  const rows: Array<{ label: string; monthly: number; annual: number; strong?: boolean }> = [
    { label: "Gross pay", monthly: breakdown.monthlyGross, annual: breakdown.annualGross },
    {
      label: "Withholding tax (estimate)",
      monthly: breakdown.monthlyDeductions.withholdingTax,
      annual: breakdown.monthlyDeductions.withholdingTax * 12,
    },
    { label: "SSS contribution (employee share)", monthly: breakdown.monthlyDeductions.sss, annual: breakdown.monthlyDeductions.sss * 12 },
    { label: "PhilHealth premium (employee share)", monthly: breakdown.monthlyDeductions.philhealth, annual: breakdown.monthlyDeductions.philhealth * 12 },
    { label: "Pag-IBIG contribution (employee share)", monthly: breakdown.monthlyDeductions.pagibig, annual: breakdown.monthlyDeductions.pagibig * 12 },
    {
      label: "Total deductions",
      monthly: breakdown.monthlyDeductions.total,
      annual: breakdown.monthlyDeductions.total * 12,
      strong: true,
    },
    { label: "Estimated take-home pay", monthly: breakdown.monthlyNet, annual: breakdown.annualNet, strong: true },
  ];

  return (
    <div className="space-y-4">
      {/* Input + monthly/annual toggle */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="gross-input">{basis === "monthly" ? "Monthly gross pay (₱)" : "Annual gross pay (₱)"}</Label>
            <Input
              id="gross-input"
              type="number"
              min={0}
              step={1000}
              inputMode="decimal"
              value={grossText}
              onChange={(e) => setGrossText(e.target.value)}
              placeholder={basis === "monthly" ? "e.g. 30000" : "e.g. 360000"}
            />
          </div>
          <div className="space-y-1.5">
            <span className="text-sm font-medium leading-none">Enter the amount as</span>
            <div className="flex items-center gap-2" role="group" aria-label="Gross pay basis">
              <Button
                variant={basis === "monthly" ? "default" : "outline"}
                aria-pressed={basis === "monthly"}
                onClick={() => setBasis("monthly")}
              >
                Monthly
              </Button>
              <Button
                variant={basis === "annual" ? "default" : "outline"}
                aria-pressed={basis === "annual"}
                onClick={() => setBasis("annual")}
              >
                Annual
              </Button>
              <ArrowRightLeft className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </div>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Both columns below always show monthly and annual figures — the toggle only changes how you type the amount
          {basis === "annual" ? ` (${peso(grossValue)} ÷ 12 = ${peso(monthlyGross)} monthly)` : ""}.
        </p>
      </Card>

      {/* Breakdown table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-primary" aria-hidden="true" />
            Estimated breakdown
          </CardTitle>
          <CardDescription>
            Philippine statutory deductions computed from the dated schedules in the sources panel below.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Component</th>
                  <th className="py-2 pr-4 text-right font-medium">Monthly (₱)</th>
                  <th className="py-2 text-right font-medium">Annual (₱, estimate)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label} className={cn("border-b last:border-b-0", row.strong && "font-semibold")}>
                    <td className="py-2 pr-4">{row.label}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{peso(row.monthly)}</td>
                    <td className="py-2 text-right tabular-nums">{peso(row.annual)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge variant="info">Effective deduction rate: {breakdown.effectiveRate}% of gross</Badge>
            <Badge variant="optional">Estimate — not payroll advice</Badge>
          </div>

          <Alert variant="warning" className="mt-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              <div>
                <p className="font-medium">This is an ESTIMATE, not a payslip</p>
                <ul className="mt-1 list-disc pl-4 text-xs text-muted-foreground">
                  {breakdown.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
                <p className="mt-1 text-xs">
                  Every statutory figure used — with its effective date and official source — is listed in
                  &ldquo;Statutory sources &amp; effective dates&rdquo; below. Verify current rates at BIR, SSS,
                  PhilHealth, and Pag-IBIG before relying on these numbers.
                </p>
              </div>
            </div>
          </Alert>
        </CardContent>
      </Card>

      {/* 13th-month indicator */}
      <Alert variant="success">
        <div className="flex items-start gap-2">
          <Gift className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          <div>
            <p className="font-medium">13th-month pay: up to ₱90,000 per year is non-taxable</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Under the TRAIN Law (RA 10963), 13th-month pay and other mandatory bonuses totalling up to ₱90,000 per
              year are excluded from taxable income. This estimator does <strong>not</strong> model that exemption in
              its monthly withholding figure — real payroll does, so your actual take-home may be higher in December.
            </p>
            <a
              href="https://www.bir.gov.ph"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-2 hover:underline"
            >
              Verify at the Bureau of Internal Revenue (BIR)
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>
      </Alert>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Statutory sources panel (mandatory — dated figures + official links)
// ---------------------------------------------------------------------------

function StatutorySourcesPanel() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Info className="h-4 w-4 text-primary" aria-hidden="true" />
          Statutory sources &amp; effective dates
        </CardTitle>
        <CardDescription>
          Every statutory input used above, with the date it was effective and the official source. Rates change —
          always confirm on the official site before making decisions.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {STATUTORY_SOURCES.map((source) => (
            <div key={source.label} className="rounded-lg border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold leading-tight">{source.label}</p>
                <Badge variant="recommended" className="shrink-0 text-[10px]">
                  {source.effectiveDate}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{source.note}</p>
              <a
                href={source.source}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-2 hover:underline"
              >
                Official source: {source.source.replace(/^https?:\/\//, "")}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Remote vs on-site comparison
// ---------------------------------------------------------------------------

function ExpensesPanel() {
  const [workingDays, setWorkingDays] = React.useState("20");
  const [transport, setTransport] = React.useState("");
  const [meals, setMeals] = React.useState("");
  const [internet, setInternet] = React.useState("");
  const [equipment, setEquipment] = React.useState("");
  const [allowance, setAllowance] = React.useState("");

  const result = React.useMemo(
    () =>
      compareExpenses({
        workingDaysPerMonth: count(workingDays),
        transportPerDay: money(transport),
        mealsPerDayOnsite: money(meals),
        internetMonthly: money(internet),
        equipmentMonthly: money(equipment),
        onsiteAllowance: money(allowance),
      }),
    [workingDays, transport, meals, internet, equipment, allowance]
  );

  const fields: Array<{ id: string; label: string; value: string; set: (v: string) => void; placeholder: string; hint: string }> = [
    { id: "exp-days", label: "On-site working days per month", value: workingDays, set: setWorkingDays, placeholder: "20", hint: "How many days you actually commute" },
    { id: "exp-transport", label: "Transport per day (₱)", value: transport, set: setTransport, placeholder: "0", hint: "Fare, gas, parking — per on-site day" },
    { id: "exp-meals", label: "Meals per day on-site (₱)", value: meals, set: setMeals, placeholder: "0", hint: "What you spend eating near the office" },
    { id: "exp-internet", label: "Home internet per month (₱)", value: internet, set: setInternet, placeholder: "0", hint: "Your share at home" },
    { id: "exp-equipment", label: "Home equipment per month (₱)", value: equipment, set: setEquipment, placeholder: "0", hint: "Amortized desk, chair, UPS, etc." },
    { id: "exp-allowance", label: "Employer allowance per month (₱)", value: allowance, set: setAllowance, placeholder: "0", hint: "Transport/meal allowance that offsets costs" },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4 text-primary" aria-hidden="true" />
            Remote vs on-site monthly costs
          </CardTitle>
          <CardDescription>
            Enter your real numbers — nothing is assumed. Empty fields count as ₱0.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map((f) => (
              <div key={f.id} className="space-y-1.5">
                <Label htmlFor={f.id}>{f.label}</Label>
                <Input
                  id={f.id}
                  type="number"
                  min={0}
                  inputMode="decimal"
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  placeholder={f.placeholder}
                />
                <p className="text-xs text-muted-foreground">{f.hint}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-primary" aria-hidden="true" />
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">On-site (estimated)</p>
          </div>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{peso(result.onSiteMonthly)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">per month</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2">
            <Home className="h-4 w-4 text-primary" aria-hidden="true" />
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Remote (estimated)</p>
          </div>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{peso(result.remoteMonthly)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">per month</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2">
            <Laptop className="h-4 w-4 text-primary" aria-hidden="true" />
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Difference</p>
          </div>
          <p
            className={cn(
              "mt-1 text-2xl font-semibold tabular-nums",
              result.difference > 0 ? "text-warning" : result.difference < 0 ? "text-success" : ""
            )}
          >
            {peso(Math.abs(result.difference))}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {result.difference > 0 ? "on-site costs more" : result.difference < 0 ? "remote costs more" : "roughly equal"}
          </p>
        </Card>
      </div>

      <Alert>
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-medium">{result.recommendation}</p>
            <p className="mt-1 text-xs text-muted-foreground">Assumptions: {result.assumptions}</p>
          </div>
        </div>
      </Alert>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Offer comparison
// ---------------------------------------------------------------------------

interface OfferDraft {
  key: number;
  company: string;
  role: string;
  monthlyGross: string;
  monthsPerYear: string;
  allowances: string;
  hmoCoverage: string;
  workArrangement: string;
  leaveDays: string;
  notes: string;
}

function emptyOffer(key: number): OfferDraft {
  return {
    key,
    company: "",
    role: "",
    monthlyGross: "",
    monthsPerYear: "12",
    allowances: "",
    hmoCoverage: "",
    workArrangement: "",
    leaveDays: "",
    notes: "",
  };
}

/** Field-equality matcher used to map a compareOffers row back to its draft. */
function sameOffer(a: OfferInput, b: OfferInput): boolean {
  return (
    a.company === b.company &&
    a.role === b.role &&
    a.monthlyGross === b.monthlyGross &&
    a.monthsPerYear === b.monthsPerYear &&
    a.hmoCoverage === b.hmoCoverage &&
    a.allowances === b.allowances &&
    a.workArrangement === b.workArrangement &&
    a.leaveDays === b.leaveDays &&
    a.notes === b.notes
  );
}

function OffersPanel() {
  const [offers, setOffers] = React.useState<OfferDraft[]>([emptyOffer(1), emptyOffer(2)]);
  const [draft, setDraft] = React.useState<OfferDraft>(emptyOffer(3));
  const nextKey = React.useRef(4);

  function addOffer() {
    if (!draft.company.trim() || !draft.monthlyGross.trim()) return;
    setOffers((prev) => [...prev, draft]);
    setDraft(emptyOffer(nextKey.current++));
  }

  function removeOffer(key: number) {
    setOffers((prev) => prev.filter((o) => o.key !== key));
  }

  /** Rows sorted by effective monthly value, each carrying its draft key. */
  const comparison = React.useMemo(() => {
    const prepared = offers
      .filter((o) => o.company.trim() && money(o.monthlyGross) > 0)
      .map((o) => ({
        key: o.key,
        input: {
          company: o.company.trim(),
          role: o.role.trim() || "(role not specified)",
          monthlyGross: money(o.monthlyGross),
          monthsPerYear: count(o.monthsPerYear) || 12,
          hmoCoverage: o.hmoCoverage.trim() || "—",
          allowances: money(o.allowances),
          workArrangement: o.workArrangement.trim() || "—",
          leaveDays: count(o.leaveDays),
          notes: o.notes.trim(),
        } satisfies OfferInput,
      }));
    return compareOffers(prepared.map((p) => p.input)).map((row) => ({
      key: prepared.find((p) => sameOffer(p.input, row))?.key ?? -1,
      row,
    }));
  }, [offers]);

  const canAdd = offers.length < 4 && Boolean(draft.company.trim()) && money(draft.monthlyGross) > 0;

  return (
    <div className="space-y-4">
      {/* Add-offer form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
            Add an offer to compare
          </CardTitle>
          <CardDescription>
            Compare 2–4 offers side by side. Only company and monthly gross are required — the rest makes the
            comparison more honest.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="offer-company">Company *</Label>
              <Input id="offer-company" value={draft.company} onChange={(e) => setDraft({ ...draft, company: e.target.value })} placeholder="e.g. Acme Corp" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offer-role">Role</Label>
              <Input id="offer-role" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} placeholder="e.g. Junior Developer" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offer-gross">Monthly gross (₱) *</Label>
              <Input id="offer-gross" type="number" min={0} inputMode="decimal" value={draft.monthlyGross} onChange={(e) => setDraft({ ...draft, monthlyGross: e.target.value })} placeholder="e.g. 35000" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offer-months">Paid months per year</Label>
              <Input id="offer-months" type="number" min={1} max={13} value={draft.monthsPerYear} onChange={(e) => setDraft({ ...draft, monthsPerYear: e.target.value })} placeholder="12 (or 13 with 13th month)" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offer-allowances">Monthly allowances (₱)</Label>
              <Input id="offer-allowances" type="number" min={0} inputMode="decimal" value={draft.allowances} onChange={(e) => setDraft({ ...draft, allowances: e.target.value })} placeholder="e.g. 2000" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offer-hmo">HMO coverage</Label>
              <Input id="offer-hmo" value={draft.hmoCoverage} onChange={(e) => setDraft({ ...draft, hmoCoverage: e.target.value })} placeholder="e.g. ₱100k/yr, +1 dependent" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offer-arrangement">Work arrangement</Label>
              <Input id="offer-arrangement" value={draft.workArrangement} onChange={(e) => setDraft({ ...draft, workArrangement: e.target.value })} placeholder="e.g. Hybrid, 3 days on-site" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offer-leave">Leave days per year</Label>
              <Input id="offer-leave" type="number" min={0} value={draft.leaveDays} onChange={(e) => setDraft({ ...draft, leaveDays: e.target.value })} placeholder="e.g. 15" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offer-notes">Notes</Label>
              <Textarea id="offer-notes" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Anything else that matters to you" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Button onClick={addOffer} disabled={!canAdd}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add offer
            </Button>
            <p className="text-xs text-muted-foreground">
              {offers.length >= 4
                ? "4 offers is the maximum — remove one to add another."
                : "Company and monthly gross are required to add an offer."}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Comparison table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
            Comparison (sorted by effective monthly value)
          </CardTitle>
          <CardDescription>
            Effective monthly = (monthly gross × paid months + monthly allowances × 12) ÷ 12.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {comparison.length < 2 ? (
            <div className="rounded-md border border-dashed p-8 text-center">
              <Briefcase className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium">Add at least two offers to compare</p>
              <p className="mt-1 text-sm text-muted-foreground">
                The comparison table fills in as you add offers above — nothing is estimated until you enter it.
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-2 py-2 font-medium">Company / role</th>
                      <th className="px-2 py-2 text-right font-medium">Monthly gross</th>
                      <th className="px-2 py-2 text-right font-medium">Months/yr</th>
                      <th className="px-2 py-2 text-right font-medium">Allowances/mo</th>
                      <th className="px-2 py-2 text-right font-medium">Net est. /mo</th>
                      <th className="px-2 py-2 text-right font-medium">Annual package</th>
                      <th className="px-2 py-2 text-right font-medium">Effective /mo</th>
                      <th className="px-2 py-2 font-medium">HMO</th>
                      <th className="px-2 py-2 font-medium">Arrangement</th>
                      <th className="px-2 py-2 text-right font-medium">Leave</th>
                      <th className="px-2 py-2 font-medium">Notes</th>
                      <th className="px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.map(({ key, row }) => (
                      <tr key={key} className="border-b last:border-b-0">
                        <td className="px-2 py-2">
                          <p className="font-medium leading-tight">{row.company}</p>
                          <p className="text-xs text-muted-foreground">{row.role}</p>
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">{peso(row.monthlyGross)}</td>
                        <td className="px-2 py-2 text-right tabular-nums">{row.monthsPerYear}</td>
                        <td className="px-2 py-2 text-right tabular-nums">{peso(row.allowances)}</td>
                        <td className="px-2 py-2 text-right tabular-nums">{peso(row.monthlyNetEstimate)}</td>
                        <td className="px-2 py-2 text-right tabular-nums">{peso(row.annualPackage)}</td>
                        <td className="px-2 py-2 text-right font-semibold tabular-nums">{peso(row.effectiveMonthly)}</td>
                        <td className="px-2 py-2 text-muted-foreground">{row.hmoCoverage}</td>
                        <td className="px-2 py-2 text-muted-foreground">{row.workArrangement}</td>
                        <td className="px-2 py-2 text-right tabular-nums">{row.leaveDays}</td>
                        <td className="px-2 py-2 text-xs text-muted-foreground">{row.notes || "—"}</td>
                        <td className="px-2 py-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${row.company} offer`}
                            title="Remove offer"
                            onClick={() => removeOffer(key)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Alert variant="warning" className="mt-4">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                  <p className="text-xs">
                    Net estimates use the same simplified withholding model as the take-home estimator — they are
                    ESTIMATES, not guaranteed figures. The final tax treatment of your actual package (bonuses,
                    non-taxable allowances, 13th-month exemption) can differ; see the statutory sources panel.
                  </p>
                </div>
              </Alert>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Negotiation tips
// ---------------------------------------------------------------------------

function NegotiationPanel() {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-primary" aria-hidden="true" />
            Negotiation tips
          </CardTitle>
          <CardDescription>
            Honest coaching — never fabricate competing offers, past salary, or leverage you do not have.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3">
            {NEGOTIATION_TIPS.map((tip, i) => (
              <li key={tip} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {i + 1}
                </span>
                <p className="text-sm">{tip}</p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Card className="p-5">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2">
            <Mail className="mt-0.5 h-4 w-4 text-primary" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium">Ready to negotiate?</p>
              <p className="text-xs text-muted-foreground">
                Draft your negotiation email in the Document Generator (salary negotiation template) — everything is
                editable and nothing is ever auto-sent.
              </p>
            </div>
          </div>
          <Link href="/documents" className={buttonVariants({ variant: "default" })}>
            <Mail className="h-4 w-4" aria-hidden="true" />
            Prepare your negotiation email
          </Link>
        </div>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function SalaryAssistantView() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Salary &amp; Negotiation Assistant</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Philippine-peso tools: take-home estimates with dated statutory sources, remote vs on-site costs, offer
          comparison, and negotiation coaching. Every number here is a labeled estimate — verify current rates at the
          official sources before making decisions.
        </p>
      </div>

      <Tabs defaultValue="estimator" className="mt-6">
        <TabsList>
          <TabsTrigger value="estimator">Take-home estimator</TabsTrigger>
          <TabsTrigger value="expenses">Remote vs on-site</TabsTrigger>
          <TabsTrigger value="offers">Offer comparison</TabsTrigger>
          <TabsTrigger value="negotiation">Negotiation tips</TabsTrigger>
        </TabsList>

        <TabsContent value="estimator" className="mt-4">
          <TakeHomePanel />
        </TabsContent>
        <TabsContent value="expenses" className="mt-4">
          <ExpensesPanel />
        </TabsContent>
        <TabsContent value="offers" className="mt-4">
          <OffersPanel />
        </TabsContent>
        <TabsContent value="negotiation" className="mt-4">
          <NegotiationPanel />
        </TabsContent>
      </Tabs>

      {/* Mandatory — always visible regardless of tab. */}
      <div className="mt-6">
        <StatutorySourcesPanel />
      </div>
    </div>
  );
}
