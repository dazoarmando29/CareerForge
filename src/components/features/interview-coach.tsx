"use client";

/**
 * Interview Coach (PROJECT_SPEC §11–12, §18): question packs, the mock
 * interview simulator, and employment-gap preparation in one workspace.
 */
import { useState } from "react";
import Link from "next/link";
import { MessagesSquare, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { QuestionPacksView } from "@/components/features/question-packs";
import { MockInterviewView } from "@/components/features/mock-interview";
import { GapPrepView } from "@/components/features/gap-prep";
import type { BankQuestion } from "@/types/interview";

export function InterviewCoachView() {
  const [tab, setTab] = useState("packs");
  const [practiceQuestion, setPracticeQuestion] = useState<BankQuestion | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Practice with structure and evidence — not memorized scripts. Every score reflects answer content
          only; nothing about your voice, accent, or personality is judged.
        </p>
        <Button asChild variant="outline" size="sm">
          <Link href="/answer-bank">
            <MessagesSquare className="h-3.5 w-3.5" aria-hidden /> Open Answer Bank
          </Link>
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="packs">
            <Target className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Question packs
          </TabsTrigger>
          <TabsTrigger value="mock">
            <MessagesSquare className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Mock interview
          </TabsTrigger>
          <TabsTrigger value="gap">Employment gap</TabsTrigger>
        </TabsList>
        <TabsContent value="packs" className="mt-4">
          <QuestionPacksView
            onPractice={(question) => {
              setPracticeQuestion(question);
              setTab("mock");
            }}
          />
        </TabsContent>
        <TabsContent value="mock" className="mt-4">
          <MockInterviewView practiceQuestion={practiceQuestion} />
          {practiceQuestion && (
            <p className="mt-2 text-xs text-muted-foreground">
              Practicing your selected question: <strong>{practiceQuestion.questionText}</strong> — the session
              starts with this single question; use &quot;End & get report&quot; whenever you are done.
            </p>
          )}
        </TabsContent>
        <TabsContent value="gap" className="mt-4">
          <GapPrepView />
        </TabsContent>
      </Tabs>
    </div>
  );
}
