import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userProfile, userSettings } from "@/db/schema";
import { aiStatusPublic } from "@/lib/ai/config";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

const settingsUpdateSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).optional(),
  language: z.enum(["en", "fil", "taglish"]).optional(),
  redactContactInfo: z.boolean().optional(),
  aiModelOverride: z.string().max(120).nullable().optional(),
  monthlyBudgetUsd: z.number().min(0).max(10_000).optional(),
  demoMode: z.boolean().optional(),
  /** Consent for sending resume content to external AI providers. */
  aiConsent: z.boolean().optional(),
});

async function getOrCreateSettings() {
  const [row] = await db.select().from(userSettings).limit(1);
  if (row) return row;
  const [created] = await db.insert(userSettings).values({}).returning();
  return created;
}

export async function GET() {
  try {
    const settings = await getOrCreateSettings();
    const [profile] = await db.select().from(userProfile).limit(1);
    return NextResponse.json({
      settings: {
        theme: settings.theme,
        language: settings.language,
        redactContactInfo: settings.redactContactInfo,
        aiModelOverride: settings.aiModelOverride,
        monthlyBudgetUsd: settings.monthlyBudgetUsd,
        demoMode: settings.demoMode,
      },
      privacy: {
        aiConsent: profile?.aiConsent ?? false,
        aiConsentAt: profile?.aiConsentAt ?? null,
      },
      ai: aiStatusPublic(),
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = settingsUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
        { status: 400 }
      );
    }
    const { aiConsent, ...settingsValues } = parsed.data;
    const current = await getOrCreateSettings();
    await db
      .update(userSettings)
      .set({ ...settingsValues, updatedAt: Date.now() })
      .where(eq(userSettings.id, current.id));

    if (aiConsent !== undefined) {
      const [profile] = await db.select().from(userProfile).limit(1);
      const consentValues = {
        aiConsent,
        aiConsentAt: aiConsent ? Date.now() : null,
        updatedAt: Date.now(),
      };
      if (profile) {
        await db.update(userProfile).set(consentValues).where(eq(userProfile.id, profile.id));
      } else {
        await db.insert(userProfile).values(consentValues);
      }
    }

    return GET();
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
