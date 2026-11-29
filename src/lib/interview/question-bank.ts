/**
 * Interview question bank (PROJECT_SPEC §11).
 * Every entry explains why it is asked, what it evaluates, how to structure an
 * answer, and the common mistakes — so practice builds judgment, not scripts.
 * Example answers are NEVER stored here: they are assembled from the user's own
 * profile data at runtime (lib/interview/answers.ts) or not offered at all.
 */
import type { BankQuestion, InterviewType } from "@/types/interview";

const q = (question: BankQuestion): BankQuestion => question;

export const QUESTION_BANK: BankQuestion[] = [
  // -----------------------------------------------------------------------
  // Introduction & motivation
  // -----------------------------------------------------------------------
  q({
    id: "intro-tell-me",
    interviewType: "hr",
    category: "introduction",
    questionText: "Tell me about yourself.",
    whyAsked: "This opener tests how you summarize a career story under mild pressure and whether you can steer it toward the role.",
    evaluating: "Communication structure, relevance to the role, confidence, and how honestly you present your background.",
    answerStructure: "Present (who you are now) → Relevant evidence (education, projects, real experience) → Why this role / what you want to contribute.",
    commonMistakes: [
      "Reciting your whole life story chronologically",
      "Repeating your resume line by line",
      "Ending without connecting yourself to the job",
    ],
    difficulty: "gentle",
    followUps: [
      "Which part of that background is most relevant to this role?",
      "What would you like to be doing in two years?",
    ],
  }),
  q({
    id: "why-this-company",
    interviewType: "hr",
    category: "motivation",
    questionText: "Why do you want to join our company?",
    whyAsked: "Companies filter for candidates who chose them deliberately, not anyone mass-applying.",
    evaluating: "Research effort, genuine interest, and alignment between your goals and what the company actually does.",
    answerStructure: "One specific fact about the company (product, value, or news) → Why that matters to you → How you could contribute.",
    commonMistakes: [
      "Generic praise ('your company is prestigious')",
      "Only talking about what the company gives you",
      "Confusing the company with a different one",
    ],
    difficulty: "standard",
    followUps: [
      "What do you know about our products/services?",
      "Which of our values stands out to you?",
    ],
  }),
  q({
    id: "why-it-industry",
    interviewType: "hr",
    category: "motivation",
    questionText: "Why did you choose the IT industry?",
    whyAsked: "Especially for shifters and fresh grads, interviewers want a deliberate reason, not a trend choice.",
    evaluating: "Motivation durability, realistic expectations of IT work, and whether you will stay.",
    answerStructure: "What sparked your interest (a real moment/project) → What you did to pursue it → What kind of IT work fits you.",
    commonMistakes: ["'Because IT pays well'", "Vague answers with no evidence of actual interest"],
    difficulty: "gentle",
    followUps: ["What IT work have you enjoyed most so far?", "What part of IT work do you find hardest?"],
  }),
  q({
    id: "why-hire-you",
    interviewType: "hr",
    category: "fit",
    questionText: "Why should we hire you?",
    whyAsked: "It compresses your whole pitch into one answer.",
    evaluating: "Self-awareness, evidence-based confidence, and understanding of the role's needs.",
    answerStructure: "Name 2–3 role requirements → Match each with your real evidence (training, projects, experience) → Close with contribution.",
    commonMistakes: [
      "Bragging without evidence",
      "Claiming skills you cannot demonstrate",
      "Saying 'I am a fast learner' as the only point",
    ],
    difficulty: "standard",
    followUps: ["What would your first 90 days look like?", "What makes you different from other applicants?"],
  }),
  q({
    id: "contribute",
    interviewType: "hr",
    category: "fit",
    questionText: "What can you contribute to our organization?",
    whyAsked: "A direct version of your value proposition.",
    evaluating: "Whether you understand what entry-level roles actually need and can back claims with examples.",
    answerStructure: "Concrete capability (e.g. troubleshooting, documentation, testing) → Proof from real work → Reliability/attitude evidence.",
    commonMistakes: ["Promising outcomes you cannot control", "Listing soft skills without examples"],
    difficulty: "standard",
    followUps: ["Tell me about a time you helped a team succeed."],
  }),

  // -----------------------------------------------------------------------
  // Strengths / weaknesses / self-assessment
  // -----------------------------------------------------------------------
  q({
    id: "strengths-weaknesses",
    interviewType: "hr",
    category: "self-assessment",
    questionText: "What are your strengths and weaknesses?",
    whyAsked: "Classic calibration question: strengths show self-knowledge, weaknesses show honesty and growth behavior.",
    evaluating: "Self-awareness, honesty, and whether you actively manage your gaps.",
    answerStructure: "Strengths: 2 named strengths + short real examples. Weakness: one real weakness + what you are doing about it + progress made.",
    commonMistakes: [
      "Fake weaknesses ('I am a perfectionist')",
      "A weakness that disqualifies you for the exact role without mitigation",
      "Naming strengths with zero examples",
    ],
    difficulty: "standard",
    followUps: ["How has that weakness affected your work?", "How do you handle tasks you are not good at?"],
  }),
  q({
    id: "feedback",
    interviewType: "behavioral",
    category: "self-assessment",
    questionText: "How do you respond to constructive feedback?",
    whyAsked: "Junior employees receive a lot of correction; coachability predicts success more than current skill.",
    evaluating: "Maturity, defensiveness level, and ability to change behavior.",
    answerStructure: "STAR: a specific time you received feedback → how you processed it → what you changed → the result.",
    commonMistakes: ["'I have never received criticism'", "Stories where you ignore the feedback"],
    difficulty: "standard",
    followUps: ["What was the hardest feedback to accept?", "Give an example of feedback that turned out wrong."],
    gapRelated: false,
  }),

  // -----------------------------------------------------------------------
  // Employment gap family (spec §18 — truthful answers only)
  // -----------------------------------------------------------------------
  q({
    id: "gap-duration",
    interviewType: "recruiter",
    category: "gap",
    questionText: "You have been unemployed for about a year. Can you walk me through that?",
    whyAsked: "Recruiters must explain your timeline to hiring managers and screen for risk; it is rarely personal.",
    evaluating: "Honesty, how you spent the time, and whether your skills are still fresh.",
    answerStructure: "Acknowledge the gap plainly (1 sentence) → What you actually did (study, projects, family responsibilities, health — truthfully) → What you are doing now and why this role.",
    commonMistakes: [
      "Inventing freelance work or fake dates — discovered references end the process",
      "Apologizing repeatedly or sounding defeated",
      "Over-explaining private details you are not required to share",
    ],
    difficulty: "standard",
    followUps: [
      "What have you been doing most recently to stay current?",
      "Did you do any freelance or volunteer work during that time?",
    ],
    gapRelated: true,
  }),
  q({
    id: "gap-activities",
    interviewType: "hr",
    category: "gap",
    questionText: "What have you been doing during your employment gap?",
    whyAsked: "A follow-up that wants concrete activities, not just an explanation.",
    evaluating: "Initiative, learning habits, and evidence of self-management.",
    answerStructure: "List real activities with specifics (courses finished, projects built, certifications studied, responsibilities handled) → One line on what each taught you.",
    commonMistakes: ["Being vague ('just resting')", "Listing courses you never actually took"],
    difficulty: "standard",
    followUps: ["Can I see the project you mentioned?", "How many hours per week did you spend on that?"],
    gapRelated: true,
  }),
  q({
    id: "gap-still-current",
    interviewType: "technical",
    category: "gap",
    questionText: "How have you kept your technical skills current?",
    whyAsked: "Skills decay is a real concern after a long gap.",
    evaluating: "Whether you practiced recently and can perform now.",
    answerStructure: "Recent practice evidence (projects, labs, exercises) → One specific skill refresh example → Readiness to demonstrate now.",
    commonMistakes: ["Claiming current expertise in tools used only in school 2 years ago"],
    difficulty: "standard",
    followUps: ["Walk me through what you built recently.", "What changed in this technology in the last year?"],
    gapRelated: true,
  }),

  // -----------------------------------------------------------------------
  // Behavioral / STAR
  // -----------------------------------------------------------------------
  q({
    id: "challenging-project",
    interviewType: "behavioral",
    category: "experience",
    questionText: "Describe a challenging project you worked on.",
    whyAsked: "Projects reveal how you handle difficulty, ambiguity, and incomplete knowledge.",
    evaluating: "Problem decomposition, persistence, technical depth, and reflection.",
    answerStructure: "STAR: context → your specific task → actions with technical detail → honest result and what you learned.",
    commonMistakes: [
      "Choosing something trivial",
      "Describing only 'we' without your own contribution",
      "No result or lesson at all",
    ],
    difficulty: "standard",
    followUps: ["What would you do differently?", "What was the hardest bug or blocker?"],
  }),
  q({
    id: "deadlines-pressure",
    interviewType: "behavioral",
    category: "work-style",
    questionText: "How do you handle deadlines and pressure?",
    whyAsked: "Support and dev work is deadline-driven; they want your actual system, not slogans.",
    evaluating: "Prioritization method, communication under stress, and realism.",
    answerStructure: "Your real method (prioritizing, breaking down tasks, asking early) → A concrete example → How you communicate when a deadline is at risk.",
    commonMistakes: ["'I work well under pressure' with no example", "Stories where you hide problems until it is too late"],
    difficulty: "standard",
    followUps: ["Tell me about a time you missed a deadline.", "How do you decide what to do first?"],
  }),
  q({
    id: "teamwork-conflict",
    interviewType: "behavioral",
    category: "work-style",
    questionText: "Tell me about a time you had a disagreement with a teammate.",
    whyAsked: "Conflict handling predicts how you will behave in support queues and code reviews.",
    evaluating: "Empathy, professionalism, and whether you can disagree without drama.",
    answerStructure: "STAR focused on listening first → how you found common ground → outcome and relationship after.",
    commonMistakes: ["Painting the other person as the villain", "Avoidance stories where nothing was resolved"],
    difficulty: "standard",
    followUps: ["What if the disagreement was with your manager?", "How do you handle working with someone difficult?"],
  }),
  q({
    id: "learn-something-new",
    interviewType: "behavioral",
    category: "work-style",
    questionText: "Tell me about a time you had to learn something new quickly.",
    whyAsked: "Entry-level work is mostly learning fast on the job.",
    evaluating: "Learning strategy, resourcefulness, and speed of application.",
    answerStructure: "STAR: the unfamiliar topic → how you learned (docs, practice, asking people) → how you applied it → result.",
    commonMistakes: ["No evidence the learning was applied"],
    difficulty: "gentle",
    followUps: ["What is your go-to way to learn a new tool?"],
  }),

  // -----------------------------------------------------------------------
  // Situational
  // -----------------------------------------------------------------------
  q({
    id: "situational-angry-user",
    interviewType: "situational",
    category: "support",
    questionText: "A user is angry because their issue keeps coming back. What do you do?",
    whyAsked: "Recurring tickets are the everyday stress test of IT support.",
    evaluating: "De-escalation, root-cause thinking, and escalation judgment.",
    answerStructure: "Listen/acknowledge → investigate root cause (not just the symptom) → set honest expectations → escalate/escalate path if needed → follow up.",
    commonMistakes: ["Blaming the user", "Promising an immediate fix you cannot guarantee"],
    difficulty: "standard",
    followUps: ["What if the same user keeps calling after the fix?", "When would you escalate?"],
  }),
  q({
    id: "situational-unknown",
    interviewType: "situational",
    category: "support",
    questionText: "A user asks about something you do not know. How do you respond?",
    whyAsked: "Honesty under knowledge gaps is critical in support roles; guessing breaks trust.",
    evaluating: "Honesty, resourcefulness, and follow-through.",
    answerStructure: "Say honestly you will verify → find the answer (docs, KB, senior) → get back within a promised timeframe → document it.",
    commonMistakes: ["Guessing an answer", "Saying 'I don't know' and stopping there"],
    difficulty: "gentle",
    followUps: ["What if no one is available to ask?", "How do you document what you learned?"],
  }),
  q({
    id: "situational-priority",
    interviewType: "situational",
    category: "work-style",
    questionText: "You have three urgent tasks at the same time. Walk me through your thinking.",
    whyAsked: "Ticket queues constantly collide; they want a repeatable triage method.",
    evaluating: "Prioritization logic, communication, and calm reasoning.",
    answerStructure: "Assess impact/urgency of each → communicate timelines to stakeholders → do the highest-impact first → keep everyone updated if plans change.",
    commonMistakes: ["Doing whichever is easiest first without reasoning", "Never informing stakeholders"],
    difficulty: "standard",
    followUps: ["What if your manager tells you to change the order?", "How do you track what is left?"],
  }),

  // -----------------------------------------------------------------------
  // Technical (role-agnostic fundamentals)
  // -----------------------------------------------------------------------
  q({
    id: "tech-troubleshoot",
    interviewType: "technical",
    category: "technical",
    questionText: "A user cannot connect to the internet. Walk me through your troubleshooting.",
    whyAsked: "A classic first-line scenario that shows your method, not just knowledge.",
    evaluating: "Structured troubleshooting (scope → layer by layer), communication with the user, and documentation habits.",
    answerStructure: "Clarify scope (one device or many?) → check physical/link → IP configuration → DNS → test with IP vs domain → firewall/proxy → escalate with evidence.",
    commonMistakes: ["Jumping straight to 'restart the router'", "No order or rationale in the steps"],
    difficulty: "standard",
    followUps: ["What if only one website fails?", "What is the difference between DNS and DHCP problems?"],
  }),
  q({
    id: "tech-explain-simple",
    interviewType: "technical",
    category: "communication",
    questionText: "Explain what DNS is to someone who is not technical.",
    whyAsked: "Explaining complex things simply is the core skill of support and client-facing roles.",
    evaluating: "Depth of understanding plus communication adaptability.",
    answerStructure: "One analogy → one sentence of what it actually does → why it matters when it fails.",
    commonMistakes: ["Reciting textbook definitions", "Using jargon immediately after being asked to simplify"],
    difficulty: "standard",
    followUps: ["Now explain it to a junior developer.", "What happens when DNS is misconfigured?"],
  }),
  q({
    id: "tech-debug-code",
    interviewType: "technical",
    category: "technical",
    questionText: "Walk me through how you debug a program that is not working as expected.",
    whyAsked: "Debugging method transfers across languages; interviewers care about process.",
    evaluating: "Reproduce → isolate → hypothesize → verify → prevent.",
    answerStructure: "Reproduce reliably → read the actual error → narrow down (logs, print/breakpoints) → fix the cause, not the symptom → add a check to prevent regression.",
    commonMistakes: ["Changing random things until it works", "No mention of verifying the fix"],
    difficulty: "standard",
    followUps: ["Give a real example of a bug you fixed.", "How do you prevent the same bug twice?"],
  }),
  q({
    id: "tech-sql-basics",
    interviewType: "technical",
    category: "technical",
    questionText: "When would you use SQL at work? Give an example.",
    whyAsked: "SQL shows up in support, QA, and analyst roles; they want practical use, not definitions.",
    evaluating: "Practical database literacy (queries, joins, reports).",
    answerStructure: "A concrete task (report, data check, investigation) → the query approach → the result it produced.",
    commonMistakes: ["Only naming SQL commands without a use case"],
    difficulty: "gentle",
    followUps: ["What is the difference between INNER and LEFT JOIN?", "How would you find duplicate records?"],
  }),
  q({
    id: "tech-git-flow",
    interviewType: "technical",
    category: "technical",
    questionText: "How do you use Git in your projects?",
    whyAsked: "Version control habits predict how smoothly you join a team codebase.",
    evaluating: "Real workflow experience: commits, branches, merging, collaboration.",
    answerStructure: "Your actual workflow (init/commit/branch/merge) → a time it saved you → awareness of team practices (PRs, code review).",
    commonMistakes: ["Saying 'I just commit to main'", "Claiming team workflow experience you do not have"],
    difficulty: "gentle",
    followUps: ["How do you resolve a merge conflict?", "What makes a good commit message?"],
  }),

  // -----------------------------------------------------------------------
  // Hiring manager / final / panel
  // -----------------------------------------------------------------------
  q({
    id: "hm-first-90",
    interviewType: "hiring-manager",
    category: "fit",
    questionText: "What would your first 90 days look like in this role?",
    whyAsked: "Managers estimate ramp-up risk and self-direction.",
    evaluating: "Realistic expectations for an entry-level hire, learning plan, and humility.",
    answerStructure: "30: learn tools/process/people → 60: contribute with supervision → 90: own small tasks end-to-end + ask for feedback regularly.",
    commonMistakes: ["Promising to transform the team in 3 months", "No plan at all"],
    difficulty: "standard",
    followUps: ["What support would you need from me?", "How will you measure your own progress?"],
  }),
  q({
    id: "hm-questions",
    interviewType: "final",
    category: "closing",
    questionText: "Do you have any questions for us?",
    whyAsked: "Your questions reveal what you care about and whether you prepared.",
    evaluating: "Preparation, curiosity, and seriousness about the role.",
    answerStructure: "Always say yes. Ask 2–3: about team structure, success metrics for the first 6 months, tools/training, or next steps.",
    commonMistakes: ["'No, I think you covered everything'", "Asking only about salary/leave in the first interview"],
    difficulty: "gentle",
    followUps: [],
  }),
  q({
    id: "salary-expectation",
    interviewType: "salary",
    category: "salary",
    questionText: "What are your salary expectations?",
    whyAsked: "Budget alignment check — also tests preparation and composure.",
    evaluating: "Whether you researched market rates and can discuss calmly and reasonably.",
    answerStructure: "Give a researched range (from public sources) → express flexibility based on the overall offer and benefits → turn the question back politely ('What is the budgeted range for this role?').",
    commonMistakes: [
      "A single rigid number with no basis",
      "Undervaluing yourself drastically out of nervousness",
      "Bringing up salary too early yourself in early rounds",
    ],
    difficulty: "tough",
    followUps: ["Is that negotiable?", "How does that compare to your previous compensation (if any)?"],
    gapRelated: true,
  }),
];

const byType = (type: InterviewType): BankQuestion[] =>
  QUESTION_BANK.filter((question) => question.interviewType === type);

export function questionsForType(type: InterviewType, limit = 8): BankQuestion[] {
  const primary = byType(type);
  // Fill short types with closely related categories so every session has depth.
  const fallbacks = QUESTION_BANK.filter(
    (question) =>
      question.interviewType !== type &&
      (type === "panel" || type === "final" || type === "culture-fit"
        ? ["behavioral", "hr", "hiring-manager"].includes(question.interviewType)
        : type === "technical"
          ? question.category === "technical" || question.category === "communication"
          : false)
  );
  return [...primary, ...fallbacks].slice(0, limit);
}

export function questionById(id: string): BankQuestion | undefined {
  return QUESTION_BANK.find((question) => question.id === id);
}

export function gapQuestions(): BankQuestion[] {
  return QUESTION_BANK.filter((question) => question.gapRelated);
}
