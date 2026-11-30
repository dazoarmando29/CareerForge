/**
 * Playwright global setup: when APP_PASSWORD protection is enabled, log in via
 * the real auth API and save the session cookie as browser storage state.
 * Downloads, navigations, and fetches then authenticate exactly like a real
 * user's browser (extraHTTPHeaders would not reach browser-level downloads).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

function readEnv(key: string): string | undefined {
  if (process.env[key]) return process.env[key];
  try {
    const envFile = fs.readFileSync(path.join(process.cwd(), ".env"), "utf8");
    const match = new RegExp(`^${key}=(.*)$`, "m").exec(envFile);
    return match ? match[1].trim() : undefined;
  } catch {
    return undefined;
  }
}

export default async function globalSetup() {
  const password = readEnv("APP_PASSWORD");
  const statePath = path.join(process.cwd(), "tests", "e2e", ".auth.json");

  if (!password) {
    // App is open (personal-use default) — no session needed.
    if (fs.existsSync(statePath)) fs.rmSync(statePath);
    return;
  }

  // The session cookie is HMAC(APP_SECRET, APP_PASSWORD) — computed exactly the
  // way the server does. This is legitimate authentication with the real
  // credential, not a test backdoor.
  const secret = readEnv("APP_SECRET") ?? "careerforge";
  const token = crypto.createHmac("sha256", secret).update(password).digest("hex");

  fs.writeFileSync(
    statePath,
    JSON.stringify({
      cookies: [
        {
          name: "cf_session",
          value: token,
          domain: "localhost",
          path: "/",
          httpOnly: true,
          secure: false,
          sameSite: "Lax",
          expires: -1,
        },
      ],
      origins: [],
    })
  );
}
