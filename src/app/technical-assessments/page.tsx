import { AssessmentsView } from "@/components/features/assessments";

export const metadata = { title: "Technical Assessments" };

export default function TechnicalAssessmentsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Technical Skills Assessment Center</h2>
        <p className="text-sm text-muted-foreground">
          Objective, auto-graded quizzes across six IT tracks with per-question explanations after
          submission, a personalized revision bank built from your wrong answers, and full attempt
          history. Works offline — grading is deterministic.
        </p>
      </div>
      <AssessmentsView />
    </div>
  );
}
