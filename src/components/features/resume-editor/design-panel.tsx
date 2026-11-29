"use client";

/**
 * Design panel: template library, typography, colors, page setup, and optional
 * photo. Switching templates applies design defaults ONLY — content is never
 * touched (spec §7).
 */
import { useRef } from "react";
import { Check, Columns2, FileText, Image as ImageIcon, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/primitives";
import { RESUME_TEMPLATES, applyTemplateDesign, getTemplate } from "@/lib/resume/templates";
import type { ResumeDocument } from "@/types/resume";
import { cn } from "@/lib/utils";

type SetDoc = (next: ResumeDocument | ((prev: ResumeDocument) => ResumeDocument)) => void;

export function DesignPanel({ doc, setDoc }: { doc: ResumeDocument; setDoc: SetDoc }) {
  const template = getTemplate(doc.meta.templateId);
  const photoRef = useRef<HTMLInputElement>(null);

  const setMeta = (patch: Partial<ResumeDocument["meta"]>) =>
    setDoc((d) => ({ ...d, meta: { ...d.meta, ...patch } }));

  return (
    <div className="space-y-5">
      {/* Template library */}
      <div>
        <p className="section-title mb-2">Template</p>
        <div className="grid grid-cols-1 gap-2">
          {RESUME_TEMPLATES.map((t) => {
            const active = t.id === doc.meta.templateId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setDoc((d) => applyTemplateDesign(d, t.id))}
                aria-pressed={active}
                className={cn(
                  "rounded-md border p-3 text-left transition-colors hover:bg-accent",
                  active && "border-primary bg-accent ring-1 ring-primary"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{t.name}</span>
                  <div className="flex items-center gap-1">
                    {t.atsFriendly && <Badge variant="ats">ATS</Badge>}
                    <Badge variant="outline">
                      {t.columns === 2 ? (
                        <span className="inline-flex items-center gap-1">
                          <Columns2 className="h-3 w-3" aria-hidden /> 2-col
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <FileText className="h-3 w-3" aria-hidden /> 1-col
                        </span>
                      )}
                    </Badge>
                    {active && <Check className="h-4 w-4 text-primary" aria-hidden />}
                  </div>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{t.atsNote}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {t.suitableFor.slice(0, 3).map((s) => (
                    <span key={s} className="rounded bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      {s}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Typography */}
      <div>
        <p className="section-title mb-2">Typography</p>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label>Font family</Label>
            <Select
              value={doc.meta.typography.fontFamily}
              onValueChange={(v) =>
                setMeta({ typography: { ...doc.meta.typography, fontFamily: v as ResumeDocument["meta"]["typography"]["fontFamily"] } })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="inter">Inter (default)</SelectItem>
                <SelectItem value="helvetica">Helvetica</SelectItem>
                <SelectItem value="lato">Lato</SelectItem>
                <SelectItem value="georgia">Georgia (serif)</SelectItem>
                <SelectItem value="garamond">Garamond (serif)</SelectItem>
                <SelectItem value="merriweather">Merriweather (serif)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="bodySize">Body size: {doc.meta.typography.bodySize}pt</Label>
            <input
              id="bodySize"
              type="range"
              min={8}
              max={14}
              step={0.5}
              value={doc.meta.typography.bodySize}
              onChange={(e) =>
                setMeta({ typography: { ...doc.meta.typography, bodySize: Number(e.target.value) } })
              }
              className="w-full"
            />
          </div>
          <div>
            <Label htmlFor="headingSize">Heading size: {doc.meta.typography.headingSize}pt</Label>
            <input
              id="headingSize"
              type="range"
              min={10}
              max={22}
              step={0.5}
              value={doc.meta.typography.headingSize}
              onChange={(e) =>
                setMeta({ typography: { ...doc.meta.typography, headingSize: Number(e.target.value) } })
              }
              className="w-full"
            />
          </div>
          <div>
            <Label htmlFor="lineHeight">Line spacing: {doc.meta.typography.lineHeight.toFixed(2)}</Label>
            <input
              id="lineHeight"
              type="range"
              min={1}
              max={2.2}
              step={0.05}
              value={doc.meta.typography.lineHeight}
              onChange={(e) =>
                setMeta({ typography: { ...doc.meta.typography, lineHeight: Number(e.target.value) } })
              }
              className="w-full"
            />
          </div>
        </div>
      </div>

      {/* Colors */}
      <div>
        <p className="section-title mb-2">Colors</p>
        <div className="grid grid-cols-3 gap-2">
          {(["primary", "text", "muted"] as const).map((key) => (
            <div key={key} className="space-y-1">
              <Label htmlFor={`color-${key}`} className="capitalize">{key}</Label>
              <input
                id={`color-${key}`}
                type="color"
                value={doc.meta.colors[key]}
                onChange={(e) => setMeta({ colors: { ...doc.meta.colors, [key]: e.target.value } })}
                className="h-9 w-full cursor-pointer rounded border bg-background"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Page */}
      <div>
        <p className="section-title mb-2">Page setup</p>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label>Page size</Label>
            <Select
              value={doc.meta.page.size}
              onValueChange={(v) => setMeta({ page: { ...doc.meta.page, size: v as "A4" | "LETTER" } })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="A4">A4 (210 × 297 mm)</SelectItem>
                <SelectItem value="LETTER">US Letter (8.5 × 11 in)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="margin">Margins: {doc.meta.page.marginMm}mm</Label>
            <input
              id="margin"
              type="range"
              min={8}
              max={30}
              value={doc.meta.page.marginMm}
              onChange={(e) => setMeta({ page: { ...doc.meta.page, marginMm: Number(e.target.value) } })}
              className="w-full"
            />
          </div>
        </div>
      </div>

      {/* Photo */}
      <div>
        <p className="section-title mb-2">Photo (optional)</p>
        {template.photoPosition === "none" ? (
          <Alert>
            <span className="inline-flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                The <strong>{template.name}</strong> template does not include a photo slot — photos are
                intentionally absent from ATS-oriented and international resumes. Switch to{" "}
                <strong>Corporate Professional</strong> if you need one for local applications.
              </span>
            </span>
          </Alert>
        ) : (
          <div className="space-y-2">
            <Alert>
              Photos are optional. Many international employers prefer resumes without photos — keep it disabled
              unless a Philippine employer expects one.
            </Alert>
            <div className="flex items-center gap-3">
              {doc.meta.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={doc.meta.photo} alt="Resume photo preview" className="h-16 w-14 border object-cover" />
              ) : (
                <div className="flex h-16 w-14 items-center justify-center border text-muted-foreground">
                  <ImageIcon className="h-5 w-5" aria-hidden />
                </div>
              )}
              <div className="space-y-1">
                <Button variant="outline" size="sm" onClick={() => photoRef.current?.click()}>
                  Upload photo
                </Button>
                <div>
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={doc.meta.showPhoto}
                      onChange={(e) => setMeta({ showPhoto: e.target.checked })}
                      className="h-3.5 w-3.5"
                    />
                    Show photo on resume
                  </label>
                </div>
                {doc.meta.photo && (
                  <Button variant="ghost" size="sm" onClick={() => setMeta({ photo: null, showPhoto: false })}>
                    Remove photo
                  </Button>
                )}
              </div>
              <input
                ref={photoRef}
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 2 * 1024 * 1024) {
                    alert("Photo must be under 2 MB.");
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => setMeta({ photo: String(reader.result), showPhoto: true });
                  reader.readAsDataURL(file);
                  e.target.value = "";
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
