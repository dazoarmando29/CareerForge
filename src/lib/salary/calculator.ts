/**
 * Salary & negotiation assistant (PROJECT_SPEC §24).
 * All statutory figures carry EFFECTIVE DATES and official-source pointers and
 * are labeled estimates — never presented as guaranteed current facts. Users
 * are told to verify at BIR/SSS/PhilHealth/Pag-IBIG official sites.
 */

export interface StatutoryNote {
  label: string;
  effectiveDate: string;
  source: string;
  note: string;
}

/** Documentation of every statutory input used in calculations. */
export const STATUTORY_SOURCES: StatutoryNote[] = [
  {
    label: "Withholding tax (TRAIN Law, RA 10963)",
    effectiveDate: "Brackets effective since 2023 (rates enacted 2018)",
    source: "https://www.bir.gov.ph",
    note: "Monthly withholding uses the annual brackets divided by 12. Annual income below ₱250,000 is income-tax-free. Withholding is an estimate — your final annual tax may differ (13th month and bonuses change it).",
  },
  {
    label: "SSS contribution (employee share)",
    effectiveDate: "2025 schedule (15% of Monthly Salary Credit, employee pays 1/3)",
    source: "https://www.sss.gov.ph",
    note: "Monthly Salary Credit is clamped to the schedule (₱5,000–₱35,000 in 2025). Employers deduct the employee share only; the employer pays the rest.",
  },
  {
    label: "PhilHealth premium (employee share)",
    effectiveDate: "2025 rate: 5.0% of basic salary, shared 50/50 (employee 2.5%)",
    source: "https://www.philhealth.gov.ph",
    note: "Income floor ₱10,000 / ceiling ₱100,000 apply to the premium base.",
  },
  {
    label: "Pag-IBIG (HDMF) contribution (employee share)",
    effectiveDate: "2024 schedule: 2% of monthly compensation, max base ₱10,000",
    source: "https://www.pagibigfund.gov.ph",
    note: "Employee share is 2% (maximum ₱200 per month under the current cap).",
  },
];

export interface SalaryBreakdown {
  monthlyGross: number;
  annualGross: number;
  monthlyDeductions: {
    withholdingTax: number;
    sss: number;
    philhealth: number;
    pagibig: number;
    total: number;
  };
  monthlyNet: number;
  annualNet: number;
  effectiveRate: number; // deductions as % of gross
  notes: string[];
}

/** Employee SSS share for a monthly salary under the 2025 schedule. */
function sssEmployeeShare(monthly: number): number {
  const msc = Math.min(Math.max(monthly, 5_000), 35_000); // 2025 MSC range
  const totalContribution = msc * 0.15;
  return round2(totalContribution / 3); // employee pays 1/3
}

function philhealthEmployeeShare(monthly: number): number {
  const base = Math.min(Math.max(monthly, 10_000), 100_000);
  return round2(base * 0.025); // employee half of the 5% premium
}

function pagibigEmployeeShare(monthly: number): number {
  return round2(Math.min(monthly, 10_000) * 0.02);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Annual income tax under TRAIN brackets (taxable income after deductions/13th-month exemption is NOT modeled here). */
export function annualIncomeTax(annualTaxable: number): number {
  const t = annualTaxable;
  if (t <= 250_000) return 0;
  if (t <= 400_000) return (t - 250_000) * 0.15;
  if (t <= 800_000) return 22_500 + (t - 400_000) * 0.2;
  if (t <= 2_000_000) return 102_500 + (t - 800_000) * 0.25;
  if (t <= 8_000_000) return 402_500 + (t - 2_000_000) * 0.3;
  return 2_202_500 + (t - 8_000_000) * 0.35;
}

export function computeSalaryBreakdown(monthlyGross: number): SalaryBreakdown {
  const monthly = Math.max(0, monthlyGross);
  const annualGross = monthly * 12;

  // Simplified monthly withholding: annual tax on annualized gross, divided by 12.
  // (Real payroll applies the graduated table per pay period and excludes the
  // statutory 13th-month exemption up to ₱90,000 — noted as an assumption.)
  const withholdingTax = round2(annualIncomeTax(annualGross) / 12);
  const sss = sssEmployeeShare(monthly);
  const philhealth = philhealthEmployeeShare(monthly);
  const pagibig = pagibigEmployeeShare(monthly);
  const total = round2(withholdingTax + sss + philhealth + pagibig);
  const monthlyNet = round2(monthly - total);

  return {
    monthlyGross: round2(monthly),
    annualGross: round2(annualGross),
    monthlyDeductions: { withholdingTax, sss, philhealth, pagibig, total },
    monthlyNet,
    annualNet: round2(monthlyNet * 12),
    effectiveRate: monthly > 0 ? round2((total / monthly) * 100) : 0,
    notes: [
      "Estimate only: real payroll withholding differs by pay period and exempts the 13th-month pay (up to ₱90,000) and other non-taxable benefits.",
      "Verify current rates at BIR, SSS, PhilHealth, and Pag-IBIG — see the effective dates above.",
    ],
  };
}

// ---------------------------------------------------------------------------
// Remote vs on-site cost comparison
// ---------------------------------------------------------------------------

export interface ExpenseInputs {
  workingDaysPerMonth: number;
  transportPerDay: number;
  mealsPerDayOnsite: number;
  internetMonthly: number; // your share at home
  equipmentMonthly: number; // amortized home equipment
  onsiteAllowance: number; // employer allowance that offsets costs
}

export interface ExpenseComparison {
  onSiteMonthly: number;
  remoteMonthly: number;
  difference: number;
  recommendation: string;
  assumptions: string;
}

export function compareExpenses(inputs: ExpenseInputs): ExpenseComparison {
  const days = Math.max(0, inputs.workingDaysPerMonth);
  const onSite = days * (Math.max(0, inputs.transportPerDay) + Math.max(0, inputs.mealsPerDayOnsite)) - Math.max(0, inputs.onsiteAllowance);
  const remote = Math.max(0, inputs.internetMonthly) + Math.max(0, inputs.equipmentMonthly);
  const difference = round2(onSite - remote);
  return {
    onSiteMonthly: round2(Math.max(0, onSite)),
    remoteMonthly: round2(remote),
    difference,
    recommendation:
      difference > 0
        ? `Working on-site costs about ₱${Math.abs(difference).toLocaleString()} more per month in these estimates — factor that into salary comparisons.`
        : difference < 0
          ? `Remote work costs about ₱${Math.abs(difference).toLocaleString()} more per month in these estimates (home internet/equipment).`
          : "The estimated monthly costs are roughly equal.",
    assumptions:
      "Uses your inputs only — no assumed prices. Employer-provided equipment, internet allowances, and hybrid schedules change these numbers; adjust the inputs to match the real offer.",
  };
}

// ---------------------------------------------------------------------------
// Offer comparison
// ---------------------------------------------------------------------------

export interface OfferInput {
  company: string;
  role: string;
  monthlyGross: number;
  monthsPerYear: number; // 12 or 13
  hmoCoverage: string; // free text
  allowances: number; // monthly non-taxable allowances
  workArrangement: string;
  leaveDays: number;
  notes: string;
}

export interface OfferComparisonRow extends OfferInput {
  monthlyNetEstimate: number;
  annualPackage: number;
  effectiveMonthly: number;
}

export function compareOffers(offers: OfferInput[]): OfferComparisonRow[] {
  return offers
    .map((offer) => {
      const breakdown = computeSalaryBreakdown(offer.monthlyGross);
      const annualPackage = offer.monthlyGross * offer.monthsPerYear + offer.allowances * 12;
      return {
        ...offer,
        monthlyNetEstimate: breakdown.monthlyNet,
        annualPackage: round2(annualPackage),
        effectiveMonthly: round2(annualPackage / 12),
      };
    })
    .sort((a, b) => b.effectiveMonthly - a.effectiveMonthly);
}

/** Honest coaching prompts for salary negotiation (no fabricated leverage). */
export const NEGOTIATION_TIPS: string[] = [
  "Research first: quote a RANGE based on current public postings for the same role and city — and say where you got it.",
  "Never invent competing offers or past salary. If asked about previous compensation and you were unemployed, answer honestly and redirect to the value you bring and the market rate.",
  "It is always acceptable to ask: 'What is the budgeted range for this role?' — recruiters expect it.",
  "Consider the whole package: HMO coverage, allowances, schedule, training, and progression often matter more than a small base-salary difference at entry level.",
  "Get the final offer in writing before resigning from (or rejecting) anything else.",
  "If the base is firm, negotiate the parts that cost the employer less: start date, training budget, equipment, schedule, or a 6-month performance review.",
];
