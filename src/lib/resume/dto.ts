import type { ResumeDocument } from "@/types/resume";
import { parseResumeDocument } from "@/types/resume";
import type * as schema from "@/db/schema";

export interface ResumeDto {
  id: number;
  title: string;
  targetRole: string | null;
  document: ResumeDocument;
  isPrimary: boolean;
  importedFrom: string | null;
  originalText: string | null;
  createdAt: number;
  updatedAt: number;
}

export function toResumeDto(row: typeof schema.resume.$inferSelect): ResumeDto {
  return {
    id: row.id,
    title: row.title,
    targetRole: row.targetRole,
    document: parseResumeDocument(row.document),
    isPrimary: row.isPrimary,
    importedFrom: row.importedFrom,
    originalText: row.originalText,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
