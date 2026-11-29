import type { Metadata } from "next";
import { JobTrackerView } from "@/components/features/job-tracker";

export const metadata: Metadata = {
  title: "Job Application Tracker",
  description:
    "Track every job application from first interest to offer: statuses, follow-ups, interview dates, duplicate detection, CSV export and pipeline insights.",
};

export default function JobTrackerPage() {
  return <JobTrackerView />;
}
