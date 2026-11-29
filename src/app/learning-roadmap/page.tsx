import { Suspense } from "react";
import { RoadmapView } from "@/components/features/roadmap-view";
import { Skeleton } from "@/components/ui/misc";

export const metadata = { title: "Learning Roadmap" };

export default function LearningRoadmapPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Learning Roadmap</h2>
        <p className="text-sm text-muted-foreground">
          Structured 7/14/30/60/90-day plans generated from your demonstrated knowledge and target role.
          Every activity carries an objective, free resources, a practical exercise, and a knowledge check —
          topics you already mastered are skipped.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <RoadmapView />
      </Suspense>
    </div>
  );
}
