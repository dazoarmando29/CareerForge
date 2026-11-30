/**
 * DOCX export (docx package). Preserves the template's structure, colours, and
 * typography where Word allows; two-column templates use a borderless layout
 * table so reading order stays clean. (Documented limitation: exotic PDF-only
 * effects render as clean Word equivalents.)
 */
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import type {
  ResumeDocument,
  Section,
  ExperienceItem,
  EducationItem,
  SkillItem,
  ProjectItem,
  CertificationItem,
  CustomItem,
} from "@/types/resume";
import type { ResumeTemplateDesign } from "./templates";
import { getTemplate } from "./templates";

const TWIPS_PER_MM = 56.6929;

const DOCX_FONTS: Record<ResumeDocument["meta"]["typography"]["fontFamily"], string> = {
  inter: "Calibri",
  helvetica: "Arial",
  lato: "Calibri",
  georgia: "Georgia",
  garamond: "Garamond",
  merriweather: "Georgia",
};

function color(hex: string): string {
  return hex.replace("#", "").toUpperCase();
}

export async function renderResumeDocx(
  doc: ResumeDocument,
  template: ResumeTemplateDesign = getTemplate(doc.meta.templateId)
): Promise<Buffer> {
  const fonts = DOCX_FONTS[doc.meta.typography.fontFamily];
  const bodySize = Math.round(doc.meta.typography.bodySize * 2); // half-points
  const headingSize = Math.round(doc.meta.typography.headingSize * 2);
  const colors = doc.meta.colors;

  const run = (text: string, opts: { bold?: boolean; italics?: boolean; size?: number; colorHex?: string; allCaps?: boolean } = {}) =>
    new TextRun({
      text,
      bold: opts.bold,
      italics: opts.italics,
      size: opts.size ?? bodySize,
      color: opts.colorHex ? color(opts.colorHex) : color(colors.text),
      font: fonts,
      allCaps: opts.allCaps,
    });

  const para = (children: TextRun[], opts: { spacingAfter?: number; spacingBefore?: number; alignment?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {}) =>
    new Paragraph({
      children,
      spacing: { after: opts.spacingAfter ?? 80, before: opts.spacingBefore ?? 0 },
      alignment: opts.alignment,
    });

  const heading = (title: string): Paragraph => {
    switch (template.headingStyle) {
      case "caps":
        return para([run(title.toUpperCase(), { bold: true, size: headingSize, colorHex: colors.primary, allCaps: true })], { spacingBefore: 180, spacingAfter: 80 });
      case "filled":
        return new Paragraph({
          children: [run(title, { bold: true, size: headingSize, colorHex: "#FFFFFF" })],
          shading: { type: ShadingType.CLEAR, fill: color(colors.primary) },
          spacing: { before: 180, after: 100 },
        });
      case "plain":
        return para([run(title, { bold: true, size: headingSize, colorHex: colors.primary })], { spacingBefore: 180, spacingAfter: 60 });
      default:
        return new Paragraph({
          children: [run(title, { bold: true, size: headingSize, colorHex: colors.primary, allCaps: true })],
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: color(colors.primary) } },
          spacing: { before: 180, after: 100 },
        });
    }
  };

  const bullet = (text: string): Paragraph =>
    new Paragraph({
      children: [run(text)],
      bullet: { level: 0 },
      spacing: { after: 40 },
    });

  const sectionParas = (section: Section): Paragraph[] => {
    if (!section.visible) return [];
    const out: Paragraph[] = [heading(section.title)];
    switch (section.type) {
      case "summary":
        if (section.text.trim()) out.push(para([run(section.text.trim())], { spacingAfter: 100 }));
        break;
      case "skills": {
        const groups = new Map<string, SkillItem[]>();
        for (const item of section.items.filter((i) => i.name.trim())) {
          const key = item.category.trim() || "";
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key)!.push(item);
        }
        for (const [cat, items] of groups) {
          const label = cat ? `${cat}: ` : "";
          const value = items.map((i) => (i.level ? `${i.name} (${i.level})` : i.name)).join(", ");
          out.push(
            para([
              ...(label ? [run(label, { bold: true })] : []),
              run(value),
            ], { spacingAfter: 60 })
          );
        }
        break;
      }
      case "experience":
        for (const item of section.items as ExperienceItem[]) {
          const range = [item.startDate, item.current ? "Present" : item.endDate].filter(Boolean).join(" – ");
          out.push(
            new Paragraph({
              children: [run(item.role || "Role", { bold: true }), run(range ? `    ${range}` : "", { colorHex: colors.muted })],
              spacing: { before: 80, after: 20 },
            }),
            para([run([item.company, item.location].filter(Boolean).join(" — "), { italics: true, colorHex: colors.primary })], { spacingAfter: 40 })
          );
          (item.bullets ?? []).filter((b) => b.trim()).forEach((b) => out.push(bullet(b)));
        }
        break;
      case "education":
        for (const item of section.items as EducationItem[]) {
          const range = [item.startDate, item.endDate].filter(Boolean).join(" – ");
          out.push(
            new Paragraph({
              children: [run(item.degree || "Degree", { bold: true }), run(range ? `    ${range}` : "", { colorHex: colors.muted })],
              spacing: { before: 80, after: 20 },
            }),
            para([run([item.school, item.location].filter(Boolean).join(" — "), { colorHex: colors.muted })], { spacingAfter: 40 })
          );
          (item.details ?? []).filter((b) => b.trim()).forEach((b) => out.push(bullet(b)));
        }
        break;
      case "projects":
        for (const item of section.items as ProjectItem[]) {
          out.push(
            para([
              run(item.title || "Project", { bold: true }),
              ...(item.tech ? [run(`  ·  ${item.tech}`, { italics: true, colorHex: colors.muted })] : []),
            ], { spacingBefore: 60, spacingAfter: 20 })
          );
          if (item.description) out.push(para([run(item.description)], { spacingAfter: 40 }));
          (item.bullets ?? []).filter((b) => b.trim()).forEach((b) => out.push(bullet(b)));
        }
        break;
      case "certifications":
        for (const item of section.items as CertificationItem[]) {
          out.push(
            para([
              run(item.name, { bold: true }),
              ...(item.issuer ? [run(` — ${item.issuer}`)] : []),
              ...(item.date ? [run(` (${item.date})`, { colorHex: colors.muted })] : []),
            ], { spacingAfter: 40 })
          );
        }
        break;
      case "custom":
        for (const item of section.items as CustomItem[]) {
          out.push(
            para([run([item.title, item.subtitle].filter(Boolean).join(" — "), { bold: true })], { spacingBefore: 60, spacingAfter: 20 })
          );
          (item.bullets ?? []).filter((b) => b.trim()).forEach((b) => out.push(bullet(b)));
        }
        break;
    }
    return out;
  };

  // ----- header -----
  const contactBits = [
    doc.contact.email,
    doc.contact.phone,
    doc.contact.location,
    ...doc.contact.links.map((l) => l.url.replace(/^https?:\/\//, "")),
  ].filter(Boolean);

  const headerParas: Paragraph[] = [];
  // Optional photo (PNG/JPEG data URL) centred above the name.
  if (doc.meta.showPhoto && doc.meta.photo) {
    try {
      const base64 = doc.meta.photo.split(",")[1];
      if (base64) {
        headerParas.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new ImageRun({
                type: "png",
                data: Buffer.from(base64, "base64"),
                transformation: { width: 96, height: 110 },
              }),
            ],
            spacing: { after: 120 },
          })
        );
      }
    } catch {
      // Invalid image data — skip the photo rather than failing the export.
    }
  }
  headerParas.push(
    para([run(doc.contact.fullName || "Your Name", { bold: true, size: headingSize * 2, colorHex: colors.primary })], { spacingAfter: 40, alignment: AlignmentType.CENTER })
  );
  if (doc.contact.headline) {
    headerParas.push(para([run(doc.contact.headline, { italics: true, colorHex: colors.muted, size: bodySize + 2 })], { spacingAfter: 40, alignment: AlignmentType.CENTER }));
  }
  headerParas.push(para([run(contactBits.join("  |  "), { colorHex: colors.text, size: bodySize - 1 })], { spacingAfter: 120, alignment: AlignmentType.CENTER }));

  const visibleSections = doc.sections.filter((s) => s.visible);
  const sidebarSet = new Set(template.sidebarSections);

  let body: (Paragraph | Table)[];
  if (template.columns === 2) {
    const mainSections = visibleSections.filter((s) => !sidebarSet.has(s.type) || s.type === "summary" || s.type === "experience");
    const sideSections = visibleSections.filter((s) => sidebarSet.has(s.type) && s.type !== "summary" && s.type !== "experience");
    const noBorder = {
      top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    };
    const sidebarCell = new TableCell({
      children: sideSections.flatMap(sectionParas),
      borders: noBorder,
      width: { size: 36, type: WidthType.PERCENTAGE },
    });
    const mainCell = new TableCell({
      children: mainSections.flatMap(sectionParas),
      borders: noBorder,
      width: { size: 64, type: WidthType.PERCENTAGE },
    });
    const row = template.layout === "sidebar-left"
      ? new TableRow({ children: [sidebarCell, mainCell] })
      : new TableRow({ children: [mainCell, sidebarCell] });
    body = [new Table({ rows: [row], width: { size: 100, type: WidthType.PERCENTAGE } })];
  } else {
    body = visibleSections.flatMap(sectionParas);
  }

  const marginTwips = Math.round(doc.meta.page.marginMm * TWIPS_PER_MM);
  const wordDoc = new Document({
    creator: doc.contact.fullName || "CareerForge AI",
    title: `${doc.contact.fullName || "Resume"} - Resume`,
    description: "Generated by CareerForge AI — no watermark, no advertisements.",
    sections: [
      {
        properties: {
          page: {
            size: {
              width: doc.meta.page.size === "A4" ? 11906 : 12240,
              height: doc.meta.page.size === "A4" ? 16838 : 15840,
            },
            margin: { top: marginTwips, bottom: marginTwips, left: marginTwips, right: marginTwips },
          },
        },
        children: [...headerParas, ...body],
      },
    ],
  });

  return Packer.toBuffer(wordDoc);
}
