import { DocumentGeneratorView } from "@/components/features/document-generator";

export const metadata = { title: "Documents" };

export default function DocumentsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Career Document Generator</h2>
        <p className="text-sm text-muted-foreground">
          Editable cover letters, application emails, recruiter messages, and LinkedIn content —
          built only from your real information. Review and edit before sending; nothing is ever
          sent automatically.
        </p>
      </div>
      <DocumentGeneratorView />
    </div>
  );
}
