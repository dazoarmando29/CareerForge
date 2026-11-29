import type { Metadata } from "next";
import { SalaryAssistantView } from "@/components/features/salary-assistant";

export const metadata: Metadata = {
  title: "Salary Assistant",
  description:
    "Philippine-peso salary tools: take-home pay estimates with dated statutory sources, remote vs on-site cost comparison, offer comparison, and honest negotiation coaching. Every figure is a labeled estimate.",
};

export default function SalaryAssistantPage() {
  return <SalaryAssistantView />;
}
