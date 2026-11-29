import type { Metadata } from "next";
import { AnswerBankView } from "@/components/features/answer-bank";

export const metadata: Metadata = {
  title: "Answer Bank",
  description:
    "Your personal interview answer bank: save questions and answers in your own words, organize them into decks, and practice with spaced repetition — fully offline.",
};

export default function AnswerBankPage() {
  return <AnswerBankView />;
}
