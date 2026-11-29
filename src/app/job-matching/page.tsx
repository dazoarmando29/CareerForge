import { JobMatchView } from "@/components/features/job-match";

export const metadata = { title: "Job Matching" };

export default function JobMatchingPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Job Matching</h2>
        <p className="text-sm text-muted-foreground">
          See how your resume measures up against a real job posting — with honest evidence states for
          every requirement and nothing claimed without proof.
        </p>
      </div>
      <JobMatchView />
    </div>
  );
}
