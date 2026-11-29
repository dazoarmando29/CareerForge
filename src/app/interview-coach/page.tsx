import { InterviewCoachView } from "@/components/features/interview-coach";

export const metadata = { title: "Interview Coach" };

export default function InterviewCoachPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Interview Coach & Mock Interviews</h2>
        <p className="text-sm text-muted-foreground">
          Personalized question packs, realistic mock interviews with follow-up probing, and truthful
          employment-gap preparation.
        </p>
      </div>
      <InterviewCoachView />
    </div>
  );
}
