import { ResumeStudio } from "@/components/features/resume-studio";

export const metadata = { title: "Resume Studio" };

export default function ResumeStudioPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Resume Studio</h2>
        <p className="text-sm text-muted-foreground">
          Edit your resume with a live preview, switch between 12 professional templates without losing content,
          and export clean PDF/DOCX files. Everything autosaves locally.
        </p>
      </div>
      <ResumeStudio />
    </div>
  );
}
