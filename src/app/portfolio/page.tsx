import { PortfolioBuilderView } from "@/components/features/portfolio-builder";

export const metadata = { title: "Portfolio" };

export default function PortfolioPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Portfolio &amp; Project Builder</h2>
        <p className="text-sm text-muted-foreground">
          Role-appropriate project blueprints with step-by-step implementation plans, milestones,
          testing requirements, and resume-ready descriptions — for projects you build yourself.
        </p>
      </div>
      <PortfolioBuilderView />
    </div>
  );
}
