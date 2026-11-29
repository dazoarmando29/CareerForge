import type { Metadata } from "next";
import { InterviewDayView } from "@/components/features/interview-day";

export const metadata: Metadata = {
  title: "Interview Day",
  description:
    "Interview day preparation: schedule upcoming interviews, get an honest day-of brief with a format-specific checklist, and the emergency 15-minute review when time is short.",
};

export default function InterviewDayPage() {
  return <InterviewDayView />;
}
