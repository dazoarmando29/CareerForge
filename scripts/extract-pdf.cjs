/**
 * PDF text extraction helper — runs in an isolated child process.
 *
 * Why: pdf-parse's bundled pdf.js gets corrupted ("bad XRef entry") when PDF
 * rendering (pdfkit, used for exports) and parsing alternate in the same
 * process. Isolating parsing in a short-lived node process keeps imports and
 * exports reliable. Reads the PDF bytes on stdin, writes JSON on stdout.
 */
const pdfParse = require("pdf-parse");

const chunks = [];
process.stdin.on("data", (c) => chunks.push(c));
process.stdin.on("end", async () => {
  try {
    const buffer = Buffer.concat(chunks);
    if (buffer.length === 0) {
      process.stdout.write(JSON.stringify({ ok: false, error: "Empty PDF buffer." }));
      process.exitCode = 1;
      return;
    }
    // Use the library entry directly (the package default export runs a demo).
    // NOTE: pdf.js ignores Buffer.byteOffset and reads the whole underlying
    // ArrayBuffer, so pooled Buffers corrupt parsing ("bad XRef entry"). Pass a
    // fresh Uint8Array copy backed by an exactly-sized ArrayBuffer instead.
    const parse = require("pdf-parse/lib/pdf-parse.js");
    const result = await (parse.default || parse)(new Uint8Array(buffer));
    process.stdout.write(
      JSON.stringify({ ok: true, text: result.text || "", pages: result.numpages || 0 })
    );
  } catch (err) {
    process.stdout.write(
      JSON.stringify({ ok: false, error: String((err && err.message) || err) })
    );
    process.exitCode = 1;
  }
});
