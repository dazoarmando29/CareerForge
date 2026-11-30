/**
 * One-off maintenance script: ensures every API route with a GET handler is
 * marked `dynamic = "force-dynamic"` so Next.js never statically bakes
 * database responses at build time (production correctness fix).
 */
const fs = require("fs");
const path = require("path");

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name === "route.ts" || entry.name === "route.js") out.push(full);
  }
  return out;
}

const files = walk(path.join(process.cwd(), "src", "app", "api"));
let patched = 0;

for (const file of files) {
  let text = fs.readFileSync(file, "utf8");
  if (!/export\s+async\s+function\s+GET/.test(text)) continue;
  if (/export\s+const\s+dynamic\s*=/.test(text)) continue;

  // Insert after the last top-level import line (or at the top).
  const lines = text.split("\n");
  let insertAt = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*import\s/.test(lines[i]) || (/^\s*["']/.test(lines[i]) && /from\s+["']/.test(lines[i]))) {
      insertAt = i + 1;
    } else if (insertAt > 0 && lines[i].trim() === "") {
      // keep scanning past multi-line imports' blank separators minimally
      continue;
    }
  }
  // For multi-line imports (import { ... } from), the closing line contains `from`
  // and is captured above. Insert right after with a blank line.
  lines.splice(insertAt, 0, "", "// Never cache this route — responses contain live database state.", 'export const dynamic = "force-dynamic";');
  text = lines.join("\n");
  fs.writeFileSync(file, text);
  patched++;
  console.log("patched:", path.relative(process.cwd(), file));
}

console.log(`done — patched ${patched} of ${files.length} route files`);
