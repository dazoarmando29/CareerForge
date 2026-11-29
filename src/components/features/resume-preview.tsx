"use client";

/**
 * ResumePreview — renders a ResumeDocument as a styled, printable resume page.
 *
 * The template (`getTemplate(doc.meta.templateId)`) supplies the pure design
 * config (layout, heading style, sidebar placement); the document supplies its
 * own design tokens (typography, colours, page setup) and content. The page is
 * always white paper — even in dark mode — so the preview matches the exported
 * PDF/DOCX. Tailwind handles the page chrome; inline styles carry the
 * document's own design tokens.
 */
import type { CSSProperties } from "react";

import {
  getTemplate,
  type HeadingStyle,
  type ResumeTemplateDesign,
} from "@/lib/resume/templates";
import { cn } from "@/lib/utils";
import type {
  CertificationItem,
  CustomItem,
  EducationItem,
  ExperienceItem,
  ProjectItem,
  ResumeDocument,
  Section,
  SkillItem,
} from "@/types/resume";

// ---------------------------------------------------------------------------
// Design-token helpers
// ---------------------------------------------------------------------------

type FontFamily = ResumeDocument["meta"]["typography"]["fontFamily"];
type Colors = ResumeDocument["meta"]["colors"];
type Contact = ResumeDocument["contact"];

const FONT_STACKS: Record<FontFamily, string> = {
  inter: '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  helvetica: '"Helvetica Neue", Helvetica, Arial, sans-serif',
  lato: '"Lato", "Helvetica Neue", Helvetica, Arial, sans-serif',
  georgia: 'Georgia, "Times New Roman", Times, serif',
  garamond: 'Garamond, "EB Garamond", Georgia, "Times New Roman", serif',
  merriweather: '"Merriweather", Georgia, "Times New Roman", Times, serif',
};

const SERIF_FONTS: readonly FontFamily[] = ["georgia", "garamond", "merriweather"];

/** Serif stack for the "serif" heading style (falls back to Georgia). */
function serifStack(font: FontFamily): string {
  return SERIF_FONTS.includes(font) ? FONT_STACKS[font] : FONT_STACKS.georgia;
}

/** "Jan 2020 – Present" / "2019 – 2021" style date range. */
function formatRange(start: string, end: string, current = false): string {
  const s = start.trim();
  const e = current ? "Present" : end.trim();
  if (s && e) return `${s} – ${e}`;
  return s || e;
}

/** "email | phone | location | link urls", skipping empty parts. */
function contactLine(contact: Contact): string {
  const parts = [
    contact.email,
    contact.phone,
    contact.location,
    ...contact.links.map((link) => link.url),
  ];
  return parts
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .join(" | ");
}

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------

/** Bullet list with a • prefix (plain divs print reliably across browsers). */
function Bullets({ bullets, colors }: { bullets: string[]; colors: Colors }) {
  const items = bullets.filter((b) => b.trim().length > 0);
  if (items.length === 0) return null;
  return (
    <ul style={{ listStyle: "none", margin: "4px 0 0", padding: 0 }}>
      {items.map((bullet, index) => (
        <li
          key={index}
          style={{ display: "flex", gap: 8, marginTop: index === 0 ? 0 : 2 }}
        >
          <span aria-hidden="true" style={{ color: colors.primary, flexShrink: 0 }}>
            •
          </span>
          <span style={{ flex: 1 }}>{bullet}</span>
        </li>
      ))}
    </ul>
  );
}

/** Section heading rendered according to the template's heading style. */
function SectionHeading({
  title,
  variant,
  colors,
  headingSize,
  font,
}: {
  title: string;
  variant: HeadingStyle;
  colors: Colors;
  headingSize: number;
  font: FontFamily;
}) {
  const common: CSSProperties = {
    fontSize: `${headingSize}pt`,
    fontWeight: 700,
    color: colors.primary,
    lineHeight: 1.25,
    margin: 0,
  };

  switch (variant) {
    case "rule":
      return (
        <h2
          style={{
            ...common,
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            borderBottom: `2px solid ${colors.primary}`,
            paddingBottom: 3,
            marginBottom: 8,
          }}
        >
          {title}
        </h2>
      );
    case "caps":
      return (
        <h2
          style={{
            ...common,
            textTransform: "uppercase",
            letterSpacing: "0.14em",
            marginBottom: 8,
          }}
        >
          {title}
        </h2>
      );
    case "accent-bar":
      return (
        <h2 style={{ ...common, display: "flex", alignItems: "stretch", gap: 8, marginBottom: 8 }}>
          <span
            aria-hidden="true"
            style={{ width: 4, flexShrink: 0, background: colors.primary, borderRadius: 1 }}
          />
          <span>{title}</span>
        </h2>
      );
    case "filled":
      return (
        <div style={{ marginBottom: 8 }}>
          <h2
            style={{
              ...common,
              display: "inline-block",
              background: colors.primary,
              color: "#ffffff",
              padding: "2px 12px",
            }}
          >
            {title}
          </h2>
        </div>
      );
    case "serif":
      return (
        <h2
          style={{
            ...common,
            fontFamily: serifStack(font),
            borderBottom: `1px solid ${colors.muted}`,
            paddingBottom: 3,
            marginBottom: 8,
          }}
        >
          {title}
        </h2>
      );
    case "plain":
    default:
      return <h2 style={{ ...common, marginBottom: 8 }}>{title}</h2>;
  }
}

// ---------------------------------------------------------------------------
// Item renderers (one per section-item type)
// ---------------------------------------------------------------------------

function ExperienceEntry({ item, colors }: { item: ExperienceItem; colors: Colors }) {
  const dates = formatRange(item.startDate, item.endDate, item.current);
  const org = [item.company.trim(), item.location.trim()].filter(Boolean).join(", ");
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
        <strong>{item.role}</strong>
        {dates && (
          <span style={{ color: colors.muted, whiteSpace: "nowrap", flexShrink: 0 }}>{dates}</span>
        )}
      </div>
      {org && <div style={{ fontStyle: "italic", color: colors.primary }}>{org}</div>}
      <Bullets bullets={item.bullets} colors={colors} />
    </div>
  );
}

function EducationEntry({ item, colors }: { item: EducationItem; colors: Colors }) {
  const dates = formatRange(item.startDate, item.endDate);
  const org = [item.school.trim(), item.location.trim()].filter(Boolean).join(", ");
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
        <strong>{item.degree}</strong>
        {dates && (
          <span style={{ color: colors.muted, whiteSpace: "nowrap", flexShrink: 0 }}>{dates}</span>
        )}
      </div>
      {org && <div style={{ fontStyle: "italic", color: colors.primary }}>{org}</div>}
      <Bullets bullets={item.details} colors={colors} />
    </div>
  );
}

function ProjectEntry({ item, colors }: { item: ProjectItem; colors: Colors }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
        <strong>{item.title}</strong>
        {item.link.trim() && (
          <span style={{ color: colors.muted, whiteSpace: "nowrap", flexShrink: 0 }}>
            {item.link.trim()}
          </span>
        )}
      </div>
      {item.tech.trim() && <div style={{ fontStyle: "italic", color: colors.primary }}>{item.tech.trim()}</div>}
      {item.description.trim() && <div style={{ marginTop: 2 }}>{item.description.trim()}</div>}
      <Bullets bullets={item.bullets} colors={colors} />
    </div>
  );
}

function CertificationEntry({ item, colors }: { item: CertificationItem; colors: Colors }) {
  const line = [item.issuer.trim(), item.date.trim()].filter(Boolean).join(" · ");
  return (
    <div style={{ marginBottom: 8 }}>
      <strong>{item.name}</strong>
      {line && <div style={{ color: colors.muted }}>{line}</div>}
      {item.credentialId.trim() && (
        <div style={{ color: colors.muted }}>Credential ID: {item.credentialId.trim()}</div>
      )}
    </div>
  );
}

function CustomEntry({ item, colors }: { item: CustomItem; colors: Colors }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
        <strong>{item.title}</strong>
        {item.date.trim() && (
          <span style={{ color: colors.muted, whiteSpace: "nowrap", flexShrink: 0 }}>
            {item.date.trim()}
          </span>
        )}
      </div>
      {(item.subtitle.trim() || item.location.trim()) && (
        <div style={{ fontStyle: "italic", color: colors.primary }}>
          {[item.subtitle.trim(), item.location.trim()].filter(Boolean).join(" · ")}
        </div>
      )}
      <Bullets bullets={item.bullets} colors={colors} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Skills (grouped by category: "Label: Name (Level), Name, …")
// ---------------------------------------------------------------------------

interface SkillGroup {
  label: string;
  names: string[];
}

function groupSkills(items: SkillItem[]): SkillGroup[] {
  const byCategory = new Map<string, string[]>();
  for (const item of items) {
    const name = item.name.trim();
    if (!name) continue;
    const level = item.level.trim();
    const formatted = level ? `${name} (${level})` : name;
    const label = item.category.trim();
    const list = byCategory.get(label);
    if (list) {
      list.push(formatted);
    } else {
      byCategory.set(label, [formatted]);
    }
  }
  return Array.from(byCategory.entries()).map(([label, names]) => ({ label, names }));
}

function SkillsBody({ items }: { items: SkillItem[] }) {
  const groups = groupSkills(items);
  if (groups.length === 0) return null;
  return (
    <div>
      {groups.map((group, index) => (
        <p key={`${group.label}-${index}`} style={{ margin: index === 0 ? 0 : "3px 0 0" }}>
          {group.label ? <strong>{group.label}: </strong> : null}
          {group.names.join(", ")}
        </p>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section body + wrapper
// ---------------------------------------------------------------------------

function SectionBody({ section, colors }: { section: Section; colors: Colors }) {
  switch (section.type) {
    case "summary":
      return section.text.trim() ? (
        <p style={{ margin: 0, whiteSpace: "pre-line" }}>{section.text}</p>
      ) : null;
    case "skills":
      return <SkillsBody items={section.items} />;
    case "experience":
      return (
        <div>
          {section.items.map((item) => (
            <ExperienceEntry key={item.id} item={item} colors={colors} />
          ))}
        </div>
      );
    case "education":
      return (
        <div>
          {section.items.map((item) => (
            <EducationEntry key={item.id} item={item} colors={colors} />
          ))}
        </div>
      );
    case "projects":
      return (
        <div>
          {section.items.map((item) => (
            <ProjectEntry key={item.id} item={item} colors={colors} />
          ))}
        </div>
      );
    case "certifications":
      return (
        <div>
          {section.items.map((item) => (
            <CertificationEntry key={item.id} item={item} colors={colors} />
          ))}
        </div>
      );
    case "custom":
      return (
        <div>
          {section.items.map((item) => (
            <CustomEntry key={item.id} item={item} colors={colors} />
          ))}
        </div>
      );
    default:
      return null;
  }
}

function SectionBlock({
  section,
  variant,
  colors,
  headingSize,
  font,
}: {
  section: Section;
  variant: HeadingStyle;
  colors: Colors;
  headingSize: number;
  font: FontFamily;
}) {
  return (
    <section style={{ marginBottom: 12 }}>
      <SectionHeading
        title={section.title}
        variant={variant}
        colors={colors}
        headingSize={headingSize}
        font={font}
      />
      <SectionBody section={section} colors={colors} />
    </section>
  );
}

// ---------------------------------------------------------------------------
// Header block (band or inline)
// ---------------------------------------------------------------------------

function Header({
  doc,
  template,
  band,
}: {
  doc: ResumeDocument;
  template: ResumeTemplateDesign;
  band: boolean;
}) {
  const { colors, typography, page } = doc.meta;
  const contact = doc.contact;
  const nameSize = Math.round(typography.headingSize * 1.7 * 10) / 10;
  const showPhoto = Boolean(
    doc.meta.showPhoto && doc.meta.photo && template.photoPosition === "header-right"
  );
  const photo = showPhoto ? doc.meta.photo : null;
  const line = contactLine(contact);

  const nameStyle: CSSProperties = {
    margin: 0,
    fontSize: `${nameSize}pt`,
    fontWeight: 700,
    lineHeight: 1.15,
    color: band ? "#ffffff" : colors.primary,
  };

  if (band) {
    // Full-width colour band at the top of the page, white text, photo floated
    // right inside the band.
    return (
      <header
        style={{
          background: colors.primary,
          color: "#ffffff",
          padding: `${page.marginMm}mm`,
          display: "flow-root",
        }}
      >
        {photo && (
          <img
            src={photo}
            alt=""
            style={{
              float: "right",
              width: 72,
              height: 72,
              objectFit: "cover",
              borderRadius: 0,
              marginLeft: 16,
              marginBottom: 8,
            }}
          />
        )}
        <h1 style={nameStyle}>{contact.fullName}</h1>
        {contact.headline.trim() && (
          <p style={{ margin: "2px 0 0", color: "rgba(255,255,255,0.88)" }}>{contact.headline}</p>
        )}
        {line && <p style={{ margin: "6px 0 0", color: "rgba(255,255,255,0.88)" }}>{line}</p>}
      </header>
    );
  }

  return (
    <header style={{ display: "flex", gap: 16, alignItems: "flex-start", marginBottom: 14 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h1 style={nameStyle}>{contact.fullName}</h1>
        {contact.headline.trim() && (
          <p style={{ margin: "2px 0 0", color: colors.muted }}>{contact.headline}</p>
        )}
        {line && <p style={{ margin: "4px 0 0" }}>{line}</p>}
      </div>
      {photo && (
        <img
          src={photo}
          alt=""
          style={{
            width: 72,
            height: 72,
            objectFit: "cover",
            borderRadius: 0,
            flexShrink: 0,
          }}
        />
      )}
    </header>
  );
}

// ---------------------------------------------------------------------------
// Public component
// ---------------------------------------------------------------------------

export function ResumePreview({
  doc,
  className,
}: {
  doc: ResumeDocument;
  className?: string;
}) {
  const template = getTemplate(doc.meta.templateId);
  const { colors, typography, page } = doc.meta;

  const isBand = template.layout === "header-band";
  const isTwoCol = template.layout === "sidebar-left" || template.layout === "sidebar-right";

  const pageStyle: CSSProperties = {
    background: "#ffffff",
    color: colors.text,
    fontFamily: FONT_STACKS[typography.fontFamily],
    fontSize: `${typography.bodySize}pt`,
    lineHeight: typography.lineHeight,
    width: "100%",
    maxWidth: page.size === "A4" ? "210mm" : "216mm",
    minHeight: page.size === "A4" ? "297mm" : "279mm",
    padding: isBand ? 0 : `${page.marginMm}mm`,
    boxSizing: "border-box",
  };

  const visibleSections = doc.sections.filter((section) => section.visible);

  // Summary and experience always stay in the main column (ATS reading order).
  const goesToSidebar = (section: Section): boolean =>
    isTwoCol &&
    section.type !== "summary" &&
    section.type !== "experience" &&
    template.sidebarSections.includes(section.type);

  const sidebarSections = visibleSections.filter(goesToSidebar);
  const mainSections = visibleSections.filter((section) => !goesToSidebar(section));
  const hasSidebar = isTwoCol && sidebarSections.length > 0;

  const renderSection = (section: Section) => (
    <SectionBlock
      key={section.id}
      section={section}
      variant={template.headingStyle}
      colors={colors}
      headingSize={typography.headingSize}
      font={typography.fontFamily}
    />
  );

  return (
    <div data-testid="resume-preview" className={cn("w-full", className)}>
      <div className="print-area mx-auto border border-border shadow-2xl" style={pageStyle}>
        {isBand ? (
          <>
            <Header doc={doc} template={template} band />
            <div style={{ padding: `${page.marginMm}mm` }}>{visibleSections.map(renderSection)}</div>
          </>
        ) : (
          <>
            <Header doc={doc} template={template} band={false} />
            {hasSidebar ? (
              <div style={{ display: "flex", gap: "6mm", alignItems: "flex-start" }}>
                {template.layout === "sidebar-left" && (
                  <aside style={{ width: "36%", flexShrink: 0 }}>
                    {sidebarSections.map(renderSection)}
                  </aside>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>{mainSections.map(renderSection)}</div>
                {template.layout === "sidebar-right" && (
                  <aside style={{ width: "36%", flexShrink: 0 }}>
                    {sidebarSections.map(renderSection)}
                  </aside>
                )}
              </div>
            ) : (
              <div>{mainSections.map(renderSection)}</div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default ResumePreview;
