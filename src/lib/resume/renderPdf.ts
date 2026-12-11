/**
 * Server-side PDF resume renderer (pdfkit).
 * Produces real, selectable text (never screenshots), honours the template's
 * design tokens, and handles page breaks without clipping or overlap.
 */
import PDFDocument from "pdfkit";
import type { ResumeDocument, Section, ExperienceItem, EducationItem, SkillItem, ProjectItem, CertificationItem, CustomItem } from "@/types/resume";
import type { ResumeTemplateDesign } from "./templates";
import { getTemplate } from "./templates";

const MM = 2.834645669; // pt per mm

const PAGE_SIZES: Record<"A4" | "LETTER", [number, number]> = {
  A4: [595.28, 841.89],
  LETTER: [612, 792],
};

const FONT_MAP: Record<ResumeDocument["meta"]["typography"]["fontFamily"], { regular: string; bold: string; italic: string }> = {
  inter: { regular: "Helvetica", bold: "Helvetica-Bold", italic: "Helvetica-Oblique" },
  helvetica: { regular: "Helvetica", bold: "Helvetica-Bold", italic: "Helvetica-Oblique" },
  lato: { regular: "Helvetica", bold: "Helvetica-Bold", italic: "Helvetica-Oblique" },
  georgia: { regular: "Times-Roman", bold: "Times-Bold", italic: "Times-Italic" },
  garamond: { regular: "Times-Roman", bold: "Times-Bold", italic: "Times-Italic" },
  merriweather: { regular: "Times-Roman", bold: "Times-Bold", italic: "Times-Italic" },
};

export async function renderResumePdf(
  doc: ResumeDocument,
  template: ResumeTemplateDesign = getTemplate(doc.meta.templateId)
): Promise<Buffer> {
  const [pageW, pageH] = PAGE_SIZES[doc.meta.page.size];
  const margin = doc.meta.page.marginMm * MM;
  const fonts = FONT_MAP[doc.meta.typography.fontFamily];
  const bodySize = doc.meta.typography.bodySize;
  const headingSize = doc.meta.typography.headingSize;
  const lineGap = (doc.meta.typography.lineHeight - 1) * bodySize;
  const colors = doc.meta.colors;

  const pdf = new PDFDocument({
    size: doc.meta.page.size === "A4" ? "A4" : "LETTER",
    margins: { top: margin, bottom: margin, left: margin, right: margin },
    bufferPages: true,
    info: {
      Title: `${doc.contact.fullName || "Resume"} - Resume`,
      Author: doc.contact.fullName || "CareerForge AI",
      Creator: "CareerForge AI (no watermark, no ads)",
    },
    autoFirstPage: true,
  });

  const chunks: Buffer[] = [];
  pdf.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => {
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
  });

  const contentW = pageW - margin * 2;
  const pageBottom = pageH - margin;

  // ----- header -------------------------------------------------------------
  let y = margin;
  const hasPhoto = doc.meta.showPhoto && doc.meta.photo && template.photoPosition !== "none";

  const drawNameBlock = (x: number, width: number, light = false) => {
    const nameColor = light ? "#ffffff" : colors.primary;
    pdf.font(fonts.bold).fontSize(headingSize * 1.8).fillColor(nameColor);
    pdf.text(doc.contact.fullName || "Your Name", x, y, { width });
    y = pdf.y + 2;
    if (doc.contact.headline) {
      pdf.font(fonts.regular).fontSize(bodySize * 1.1).fillColor(light ? "#e5e7eb" : colors.muted);
      pdf.text(doc.contact.headline, x, y, { width });
      y = pdf.y + 4;
    }
    const contactBits = [
      doc.contact.email,
      doc.contact.phone,
      doc.contact.location,
      ...doc.contact.links.map((l) => l.url.replace(/^https?:\/\//, "")),
    ].filter(Boolean);
    pdf.font(fonts.regular).fontSize(bodySize * 0.92).fillColor(light ? "#f3f4f6" : colors.text);
    pdf.text(contactBits.join("  |  "), x, y, { width, lineGap: 1 });
    y = pdf.y + 6;
  };

  if (template.layout === "header-band") {
    const bandH = 110;
    pdf.rect(0, 0, pageW, bandH).fill(colors.primary);
    const textX = hasPhoto ? margin + 84 : margin;
    y = 26;
    drawNameBlock(textX, pageW - textX - margin, true);
    if (hasPhoto && doc.meta.photo) {
      drawPhoto(pdf, doc.meta.photo, pageW - margin - 72, 20, 72, 72);
    }
    y = bandH + 14;
  } else {
    const photoW = hasPhoto ? 76 : 0;
    drawNameBlock(margin, contentW - photoW - 12);
    if (hasPhoto && doc.meta.photo) {
      drawPhoto(pdf, doc.meta.photo, pageW - margin - photoW, margin, photoW, photoW * 1.15);
    }
  }

  // ----- section rendering helpers -----------------------------------------
  const ensureSpace = (needed: number) => {
    if (pdf.y + needed > pageBottom) {
      pdf.addPage();
    }
  };

  const drawHeading = (title: string, x: number, width: number) => {
    ensureSpace(headingSize * 2.6);
    const hy = pdf.y + 6;
    pdf.font(fonts.bold).fontSize(headingSize).fillColor(colors.primary);
    switch (template.headingStyle) {
      case "caps":
        pdf.text(title.toUpperCase(), x, hy, { width, characterSpacing: 1.2 });
        break;
      case "accent-bar":
        pdf.rect(x, hy + 2, 3, headingSize * 0.9).fill(colors.primary);
        pdf.text(title, x + 9, hy, { width: width - 9 });
        break;
      case "filled": {
        const textW = Math.min(width, pdf.widthOfString(title) + 16);
        pdf.rect(x, hy - 2, textW, headingSize + 8).fill(colors.primary);
        pdf.fillColor("#ffffff").text(title, x + 8, hy + 1, { width: textW - 12 });
        pdf.fillColor(colors.primary);
        break;
      }
      case "plain":
        pdf.text(title, x, hy, { width });
        break;
      case "serif":
        pdf.text(title, x, hy, { width });
        pdf.moveTo(x, hy + headingSize + 4).lineTo(x + width, hy + headingSize + 4).lineWidth(0.6).stroke(colors.muted);
        break;
      case "rule":
      default:
        // Match the live preview: rule headings are uppercase with light tracking.
        pdf.text(title.toUpperCase(), x, hy, { width, characterSpacing: 0.5 });
        pdf.moveTo(x, hy + headingSize + 4).lineTo(x + width, hy + headingSize + 4).lineWidth(1).stroke(colors.primary);
        break;
    }
    pdf.y = hy + headingSize + 10;
  };

  const drawBullets = (bullets: string[], x: number, width: number) => {
    for (const b of bullets.filter((t) => t.trim())) {
      ensureSpace(bodySize * 2);
      const by = pdf.y;
      pdf.font(fonts.regular).fontSize(bodySize).fillColor(colors.text);
      pdf.text("•", x, by, { width: 10 });
      pdf.text(b, x + 11, by, { width: width - 11, lineGap });
      pdf.y += 2;
    }
    pdf.y += 2;
  };

  const drawSection = (section: Section, x: number, width: number) => {
    if (!section.visible) return;
    drawHeading(section.title, x, width);

    switch (section.type) {
      case "summary": {
        if (section.text.trim()) {
          ensureSpace(bodySize * 2);
          pdf.font(fonts.regular).fontSize(bodySize).fillColor(colors.text);
          pdf.text(section.text.trim(), x, pdf.y, { width, lineGap });
          pdf.y += 6;
        }
        break;
      }
      case "skills": {
        const groups = new Map<string, SkillItem[]>();
        for (const item of section.items.filter((i) => i.name.trim())) {
          const key = item.category.trim() || "";
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key)!.push(item);
        }
        for (const [cat, items] of groups) {
          ensureSpace(bodySize * 1.8);
          const value = items.map((i) => (i.level ? `${i.name} (${i.level})` : i.name)).join(", ");
          if (!value.trim()) continue;
          const y = pdf.y;
          const label = cat ? `${cat}: ` : "";
          // IMPORTANT: measure the label in the SAME font it is drawn with —
          // bold text is wider than regular, and measuring in the wrong font
          // makes long labels wrap into the value column.
          const labelW = label
            ? pdf.font(fonts.bold).fontSize(bodySize).widthOfString(label) + 4
            : 0;
          const stacked = labelW > width * 0.4;
          if (label && stacked) {
            pdf.font(fonts.bold).fontSize(bodySize).fillColor(colors.text);
            pdf.text(label.slice(0, -2), x, y, { width });
            pdf.font(fonts.regular).fillColor(colors.text);
            pdf.text(value, x + 8, pdf.y, { width: width - 8, lineGap });
          } else if (label) {
            pdf.font(fonts.bold).fontSize(bodySize).fillColor(colors.text);
            pdf.text(label, x, y, { width: labelW + 4 });
            pdf.font(fonts.regular).fillColor(colors.text);
            pdf.text(value, x + labelW, y, { width: Math.max(60, width - labelW), lineGap });
          } else {
            pdf.font(fonts.regular).fontSize(bodySize).fillColor(colors.text);
            pdf.text(value, x, y, { width, lineGap });
          }
          pdf.y += 2;
        }
        pdf.y += 4;
        break;
      }
      case "experience": {
        for (const item of section.items as ExperienceItem[]) {
          ensureSpace(bodySize * 4);
          const range = [item.startDate, item.current ? "Present" : item.endDate].filter(Boolean).join(" – ");
          const narrow = width < 240;
          const dateW = narrow ? width : 118;
          pdf.font(fonts.bold).fontSize(bodySize * 1.05).fillColor(colors.text);
          pdf.text(item.role || "Role", x, pdf.y, { width: narrow ? width : width - dateW - 6 });
          if (range && !narrow) {
            pdf.font(fonts.regular).fontSize(bodySize * 0.88).fillColor(colors.muted);
            pdf.text(range, x + width - dateW, pdf.y - bodySize * 1.05 - lineGap, { width: dateW, align: "right" });
          }
          pdf.font(fonts.italic).fontSize(bodySize).fillColor(colors.primary);
          const orgLine = [item.company, item.location].filter(Boolean).join(" — ");
          pdf.text(range && narrow ? [orgLine, range].filter(Boolean).join("  ·  ") : orgLine, x, pdf.y, {
            width,
            lineGap: 1,
          });
          pdf.y += 3;
          drawBullets(item.bullets, x, width);
        }
        break;
      }
      case "education": {
        for (const item of section.items as EducationItem[]) {
          ensureSpace(bodySize * 3);
          const range = [item.startDate, item.endDate].filter(Boolean).join(" – ");
          const narrow = width < 240;
          const dateW = narrow ? width : 118;
          pdf.font(fonts.bold).fontSize(bodySize * 1.03).fillColor(colors.text);
          pdf.text(item.degree || "Degree", x, pdf.y, { width: narrow ? width : width - dateW - 6 });
          if (range && !narrow) {
            pdf.font(fonts.regular).fontSize(bodySize * 0.88).fillColor(colors.muted);
            pdf.text(range, x + width - dateW, pdf.y - bodySize * 1.03 - lineGap, { width: dateW, align: "right" });
          }
          pdf.font(fonts.regular).fontSize(bodySize).fillColor(colors.muted);
          const orgLine = [item.school, item.location].filter(Boolean).join(" — ");
          pdf.text(range && narrow ? [orgLine, range].filter(Boolean).join("  ·  ") : orgLine, x, pdf.y, {
            width,
            lineGap: 1,
          });
          if (item.details?.length) drawBullets(item.details, x, width);
          pdf.y += 3;
        }
        break;
      }
      case "projects": {
        for (const item of section.items as ProjectItem[]) {
          ensureSpace(bodySize * 3);
          pdf.font(fonts.bold).fontSize(bodySize * 1.03).fillColor(colors.text);
          const titleText = item.link ? `${item.title} (${item.link.replace(/^https?:\/\//, "")})` : item.title;
          pdf.text(titleText || "Project", x, pdf.y, { width });
          if (item.tech) {
            pdf.font(fonts.italic).fontSize(bodySize * 0.92).fillColor(colors.muted);
            pdf.text(item.tech, x, pdf.y, { width });
          }
          pdf.font(fonts.regular).fontSize(bodySize).fillColor(colors.text);
          if (item.description) pdf.text(item.description, x, pdf.y, { width, lineGap });
          drawBullets(item.bullets, x, width);
        }
        break;
      }
      case "certifications": {
        for (const item of section.items as CertificationItem[]) {
          ensureSpace(bodySize * 2);
          pdf.font(fonts.regular).fontSize(bodySize).fillColor(colors.text);
          const line = [item.name, item.issuer && `— ${item.issuer}`, item.date && `(${item.date})`]
            .filter(Boolean)
            .join(" ");
          pdf.text(line, x, pdf.y, { width, lineGap });
          pdf.y += 2;
        }
        pdf.y += 3;
        break;
      }
      case "custom": {
        for (const item of section.items as CustomItem[]) {
          ensureSpace(bodySize * 3);
          pdf.font(fonts.bold).fontSize(bodySize * 1.02).fillColor(colors.text);
          pdf.text([item.title, item.subtitle].filter(Boolean).join(" — "), x, pdf.y, { width });
          if (item.date || item.location) {
            pdf.font(fonts.regular).fontSize(bodySize * 0.9).fillColor(colors.muted);
            pdf.text([item.date, item.location].filter(Boolean).join(" · "), x, pdf.y, { width });
          }
          drawBullets(item.bullets, x, width);
        }
        break;
      }
    }
  };

  // ----- body layout --------------------------------------------------------
  const visibleSections = doc.sections.filter((s) => s.visible);
  const sidebarSet = new Set(template.sidebarSections);

  if (template.columns === 2) {
    const gap = 18;
    const sidebarW = contentW * 0.36;
    const mainW = contentW - sidebarW - gap;
    const sidebarX = template.layout === "sidebar-left" ? margin : margin + mainW + gap;
    const mainX = template.layout === "sidebar-left" ? margin + sidebarW + gap : margin;

    // Sidebar and main columns occupy disjoint x-ranges; the main column is
    // drawn first, then we switch back to the starting page so the sidebar
    // begins at the top of page 1 BESIDE it (instead of on whatever page the
    // first column ended — which left half of page 1 empty).
    const mainSections = visibleSections.filter(
      (s) => !sidebarSet.has(s.type) || s.type === "summary" || s.type === "experience"
    );
    const sideSections = visibleSections.filter(
      (s) => sidebarSet.has(s.type) && s.type !== "summary" && s.type !== "experience"
    );

    const startRange = pdf.bufferedPageRange();
    const startPage = startRange.start + startRange.count - 1;

    let mainCursor = y;
    for (const s of mainSections) {
      pdf.y = mainCursor;
      drawSection(s, mainX, mainW);
      mainCursor = pdf.y;
    }

    pdf.switchToPage(startPage);
    pdf.y = y;
    let sideCursor = y;
    for (const s of sideSections) {
      pdf.y = sideCursor;
      drawSection(s, sidebarX, sidebarW);
      sideCursor = pdf.y;
    }
  } else {
    for (const s of visibleSections) {
      pdf.y = Math.max(pdf.y, y);
      drawSection(s, margin, contentW);
      y = pdf.y;
    }
  }

  pdf.end();
  return done;
}

/** Draw an optional photo from a data URL without distorting aspect ratio. */
function drawPhoto(pdf: PDFKit.PDFDocument, dataUrl: string, x: number, y: number, w: number, h: number) {
  try {
    const base64 = dataUrl.split(",")[1];
    if (!base64) return;
    const buf = Buffer.from(base64, "base64");
    pdf.save();
    pdf.image(buf, x, y, { width: w, height: h, fit: [w, h] });
    pdf.restore();
  } catch {
    // Invalid image data — skip the photo rather than failing the export.
  }
}
