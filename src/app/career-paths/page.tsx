import { CareerPathsView } from "@/components/features/career-paths";

export const metadata = { title: "Career Paths" };

export default function CareerPathsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Career Paths</h2>
        <p className="text-sm text-muted-foreground">
          Ranked, evidence-based compatibility estimates across 17 entry-level IT career paths — built only
          from what you have recorded (profile, resume, assessments). Missing skills are learnable gaps,
          not verdicts, and no salary figures are hardcoded anywhere.
        </p>
      </div>
      <CareerPathsView />
    </div>
  );
}
