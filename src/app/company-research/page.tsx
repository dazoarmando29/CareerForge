import { CompanyResearchView } from "@/components/features/company-research";

export const metadata = { title: "Company Research" };

export default function CompanyResearchPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Company Research</h2>
        <p className="text-sm text-muted-foreground">
          Evidence-based research on real public sources — every fact is labeled verified or estimate, and nothing is
          invented when information is missing.
        </p>
      </div>
      <CompanyResearchView />
    </div>
  );
}
