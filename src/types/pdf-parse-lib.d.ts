/**
 * Type declaration for pdf-parse's internal entry point.
 * The package's default export runs its demo file at import time in some
 * bundlers; importing lib/pdf-parse.js directly avoids that. No official types
 * exist for this path.
 */
declare module "pdf-parse/lib/pdf-parse.js" {
  interface PdfParseResult {
    text: string;
    numpages: number;
    info?: Record<string, unknown>;
  }
  function pdfParse(buffer: Buffer | Uint8Array): Promise<PdfParseResult>;
  export default pdfParse;
}
