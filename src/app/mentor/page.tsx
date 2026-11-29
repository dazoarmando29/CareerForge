import { MentorChatView } from "@/components/features/mentor-chat";

export const metadata = { title: "AI Career Mentor" };

export default function MentorPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">AI Career Mentor</h2>
        <p className="text-sm text-muted-foreground">
          Supportive but direct guidance grounded in your real data — with honest labels on how each answer was
          produced.
        </p>
      </div>
      <MentorChatView />
    </div>
  );
}
