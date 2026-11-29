import { AnalysisView } from "@/components/features/analysis-view";

export const metadata = { title: "Resume Analysis" };

export default function ResumeAnalysisPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Resume Analysis</h2>
        <p className="text-sm text-muted-foreground">
          Transparent, evidence-based feedback on your resume — with critical issues first and concrete fixes.
        </p>
      </div>
      <AnalysisView />
    </div>
  );
}
