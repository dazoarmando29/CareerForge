import { NextResponse } from "next/server";
import { allBanks, getBank } from "@/lib/assessments/banks";
import { TRACKS, type ObjectiveQuestion, type Track } from "@/types/assessment";

// The question banks are static but this route strips answer keys at runtime;
// keep responses fresh so a future dynamic bank is never served with keys.
export const dynamic = "force-dynamic";

/**
 * Question payload sent to clients BEFORE submission: prompts and options
 * only. `correctIndex` / `explanation` are stripped here and are only ever
 * returned by POST /api/assessments/attempt after grading (spec §13:
 * explanations after submission).
 */
export interface PublicQuestion {
  id: string;
  type: "mcq" | "scenario";
  topic: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  prompt: string;
  options: string[];
}

export interface AssessmentCatalogEntry {
  track: Track;
  title: string;
  description: string;
  questionCount: number;
  topics: string[];
  difficulties: { beginner: number; intermediate: number; advanced: number };
}

function toPublicQuestion(question: ObjectiveQuestion): PublicQuestion {
  return {
    id: question.id,
    type: question.type,
    topic: question.topic,
    difficulty: question.difficulty,
    prompt: question.prompt,
    options: [...question.options],
  };
}

function isTrack(value: string): value is Track {
  return (TRACKS as readonly string[]).includes(value);
}

/**
 * GET /api/assessments          — catalog for every track (no answer keys).
 * GET /api/assessments?track=<t> — one bank's questions for taking
 *                                  (id, type, topic, difficulty, prompt, options ONLY).
 */
export async function GET(request: Request) {
  try {
    const trackParam = new URL(request.url).searchParams.get("track");

    if (trackParam !== null) {
      if (!isTrack(trackParam)) {
        return NextResponse.json({ error: `Unknown track "${trackParam}"` }, { status: 400 });
      }
      const bank = getBank(trackParam);
      return NextResponse.json(bank.questions.map(toPublicQuestion));
    }

    const catalog: AssessmentCatalogEntry[] = allBanks().map((bank) => {
      const difficulties = { beginner: 0, intermediate: 0, advanced: 0 };
      const topics = new Set<string>();
      for (const question of bank.questions) {
        difficulties[question.difficulty] += 1;
        topics.add(question.topic);
      }
      return {
        track: bank.track,
        title: bank.title,
        description: bank.description,
        questionCount: bank.questions.length,
        topics: [...topics],
        difficulties,
      };
    });

    return NextResponse.json(catalog);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
