import { JobDiscoveryView } from "@/components/features/job-discovery";

export const metadata = { title: "Job Discovery" };

export default function JobDiscoveryPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Job Discovery</h2>
        <p className="text-sm text-muted-foreground">
          Find Philippine and remote IT opportunities through legitimate job-site search links, and check
          any posting for scam warning signs — with evidence and an honest disclaimer, never a verdict.
        </p>
      </div>
      <JobDiscoveryView />
    </div>
  );
}
