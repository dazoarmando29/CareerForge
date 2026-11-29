"use client";

/**
 * Resume content editing forms: contact block, section list management
 * (add / rename / hide / reorder / delete) and per-type item editors.
 */
import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/primitives";
import {
  emptySection,
  experienceItemSchema,
  educationItemSchema,
  skillItemSchema,
  projectItemSchema,
  certificationItemSchema,
  customItemSchema,
  newId,
  type ResumeDocument,
  type Section,
  type SectionType,
  type ExperienceItem,
  type EducationItem,
  type SkillItem,
  type ProjectItem,
  type CertificationItem,
  type CustomItem,
} from "@/types/resume";
import { cn } from "@/lib/utils";

type SetDoc = (next: ResumeDocument | ((prev: ResumeDocument) => ResumeDocument)) => void;

const SECTION_TYPE_LABELS: Record<SectionType, string> = {
  summary: "Professional Summary",
  experience: "Work Experience",
  education: "Education",
  skills: "Technical Skills",
  projects: "Projects",
  certifications: "Certifications",
  custom: "Custom Section",
};

// ---------------------------------------------------------------------------
// Bullets helper: one bullet per line textarea
// ---------------------------------------------------------------------------

function BulletsField({
  label,
  bullets,
  onChange,
}: {
  label: string;
  bullets: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Textarea
        rows={Math.max(3, bullets.length + 1)}
        value={bullets.join("\n")}
        onChange={(e) => onChange(e.target.value.split("\n"))}
        placeholder={"One bullet per line\nUse numbers where they are real (e.g. \"Resolved 15+ tickets daily\")"}
        className="text-xs"
      />
      <p className="text-[11px] text-muted-foreground">
        One bullet per line. Only add numbers you can back up in an interview.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Contact block
// ---------------------------------------------------------------------------

export function ContactEditor({ doc, setDoc }: { doc: ResumeDocument; setDoc: SetDoc }) {
  const set = (patch: Partial<ResumeDocument["contact"]>) =>
    setDoc((d) => ({ ...d, contact: { ...d.contact, ...patch } }));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor="c-name">Full name</Label>
          <Input id="c-name" value={doc.contact.fullName} onChange={(e) => set({ fullName: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="c-headline">Headline</Label>
          <Input
            id="c-headline"
            placeholder="Aspiring IT Support Specialist"
            value={doc.contact.headline}
            onChange={(e) => set({ headline: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="c-email">Email</Label>
          <Input id="c-email" type="email" value={doc.contact.email} onChange={(e) => set({ email: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="c-phone">Phone</Label>
          <Input id="c-phone" value={doc.contact.phone} onChange={(e) => set({ phone: e.target.value })} />
        </div>
        <div className="col-span-2 space-y-1">
          <Label htmlFor="c-location">Location</Label>
          <Input
            id="c-location"
            placeholder="Quezon City, Philippines"
            value={doc.contact.location}
            onChange={(e) => set({ location: e.target.value })}
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label>Links (GitHub, LinkedIn, portfolio)</Label>
        {doc.contact.links.map((link, i) => (
          <div key={link.id} className="flex gap-2">
            <Input
              aria-label={`Link ${i + 1} label`}
              placeholder="Label"
              value={link.label}
              className="w-28"
              onChange={(e) =>
                set({
                  links: doc.contact.links.map((l, li) => (li === i ? { ...l, label: e.target.value } : l)),
                })
              }
            />
            <Input
              aria-label={`Link ${i + 1} URL`}
              placeholder="https://..."
              value={link.url}
              onChange={(e) =>
                set({
                  links: doc.contact.links.map((l, li) => (li === i ? { ...l, url: e.target.value } : l)),
                })
              }
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remove link ${i + 1}`}
              onClick={() => set({ links: doc.contact.links.filter((_, li) => li !== i) })}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
        <Button
          variant="outline"
          size="sm"
          onClick={() => set({ links: [...doc.contact.links, { id: newId("lnk"), label: "", url: "" }] })}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden /> Add link
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Item editors
// ---------------------------------------------------------------------------

function ItemRow({ children, onDelete }: { children: React.ReactNode; onDelete: () => void }) {
  return (
    <div className="relative rounded-md border bg-background p-3">
      <Button
        variant="ghost"
        size="icon"
        className="absolute right-1.5 top-1.5 h-7 w-7 text-muted-foreground hover:text-destructive"
        aria-label="Delete entry"
        onClick={onDelete}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
      {children}
    </div>
  );
}

function ExperienceEditor({
  section,
  update,
}: {
  section: Extract<Section, { type: "experience" }>;
  update: (items: ExperienceItem[]) => void;
}) {
  return (
    <div className="space-y-3">
      {section.items.map((item, idx) => (
        <ItemRow
          key={item.id}
          onDelete={() => update(section.items.filter((_, i) => i !== idx))}
        >
          <div className="grid grid-cols-2 gap-2 pr-7">
            <Input
              aria-label="Role"
              placeholder="Role / job title"
              value={item.role}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, role: e.target.value } : it)))}
            />
            <Input
              aria-label="Company"
              placeholder="Company"
              value={item.company}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, company: e.target.value } : it)))}
            />
            <Input
              aria-label="Location"
              placeholder="Location"
              value={item.location}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, location: e.target.value } : it)))}
            />
            <div className="flex items-center gap-2">
              <Input
                aria-label="Start date"
                placeholder="Start (e.g. Jan 2023)"
                value={item.startDate}
                onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, startDate: e.target.value } : it)))}
              />
              <Input
                aria-label="End date"
                placeholder="End"
                value={item.endDate}
                disabled={item.current}
                onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, endDate: e.target.value } : it)))}
              />
            </div>
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={item.current}
              onChange={(e) =>
                update(section.items.map((it, i) => (i === idx ? { ...it, current: e.target.checked } : it)))
              }
              className="h-3.5 w-3.5"
            />
            I currently work here
          </label>
          <div className="mt-2">
            <BulletsField
              label="Achievements"
              bullets={item.bullets}
              onChange={(bullets) => update(section.items.map((it, i) => (i === idx ? { ...it, bullets } : it)))}
            />
          </div>
        </ItemRow>
      ))}
      <Button
        variant="outline"
        size="sm"
        onClick={() => update([...section.items, experienceItemSchema.parse({ id: newId("exp") })])}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden /> Add experience
      </Button>
    </div>
  );
}

function EducationEditor({
  section,
  update,
}: {
  section: Extract<Section, { type: "education" }>;
  update: (items: EducationItem[]) => void;
}) {
  return (
    <div className="space-y-3">
      {section.items.map((item, idx) => (
        <ItemRow key={item.id} onDelete={() => update(section.items.filter((_, i) => i !== idx))}>
          <div className="grid grid-cols-2 gap-2 pr-7">
            <Input
              aria-label="Degree"
              placeholder="Degree / course"
              value={item.degree}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, degree: e.target.value } : it)))}
            />
            <Input
              aria-label="School"
              placeholder="School"
              value={item.school}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, school: e.target.value } : it)))}
            />
            <Input
              aria-label="Start date"
              placeholder="Start (e.g. 2020)"
              value={item.startDate}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, startDate: e.target.value } : it)))}
            />
            <Input
              aria-label="End date"
              placeholder="End (e.g. 2024)"
              value={item.endDate}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, endDate: e.target.value } : it)))}
            />
          </div>
          <div className="mt-2">
            <BulletsField
              label="Details (honors, relevant coursework, capstone)"
              bullets={item.details}
              onChange={(details) => update(section.items.map((it, i) => (i === idx ? { ...it, details } : it)))}
            />
          </div>
        </ItemRow>
      ))}
      <Button
        variant="outline"
        size="sm"
        onClick={() => update([...section.items, educationItemSchema.parse({ id: newId("edu") })])}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden /> Add education
      </Button>
    </div>
  );
}

function SkillsEditor({
  section,
  update,
}: {
  section: Extract<Section, { type: "skills" }>;
  update: (items: SkillItem[]) => void;
}) {
  return (
    <div className="space-y-2">
      {section.items.map((item, idx) => (
        <div key={item.id} className="flex items-center gap-2">
          <Input
            aria-label="Skill name"
            placeholder="Skill (e.g. MySQL)"
            value={item.name}
            onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it)))}
          />
          <Input
            aria-label="Skill level"
            placeholder="Level (optional)"
            className="w-32"
            value={item.level}
            onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, level: e.target.value } : it)))}
          />
          <Input
            aria-label="Skill category"
            placeholder="Category"
            className="w-32"
            value={item.category}
            onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, category: e.target.value } : it)))}
          />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Remove skill"
            onClick={() => update(section.items.filter((_, i) => i !== idx))}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        onClick={() => update([...section.items, skillItemSchema.parse({ id: newId("skl") })])}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden /> Add skill
      </Button>
    </div>
  );
}

function ProjectsEditor({
  section,
  update,
}: {
  section: Extract<Section, { type: "projects" }>;
  update: (items: ProjectItem[]) => void;
}) {
  return (
    <div className="space-y-3">
      {section.items.map((item, idx) => (
        <ItemRow key={item.id} onDelete={() => update(section.items.filter((_, i) => i !== idx))}>
          <div className="grid grid-cols-2 gap-2 pr-7">
            <Input
              aria-label="Project title"
              placeholder="Project title"
              value={item.title}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it)))}
            />
            <Input
              aria-label="Tech stack"
              placeholder="Tech used (e.g. PHP, MySQL)"
              value={item.tech}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, tech: e.target.value } : it)))}
            />
            <Input
              aria-label="Project link"
              placeholder="Link (optional)"
              className="col-span-2"
              value={item.link}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, link: e.target.value } : it)))}
            />
          </div>
          <div className="mt-2 space-y-1">
            <Label>Description</Label>
            <Textarea
              rows={2}
              value={item.description}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it)))}
            />
          </div>
          <div className="mt-2">
            <BulletsField
              label="What you built / did"
              bullets={item.bullets}
              onChange={(bullets) => update(section.items.map((it, i) => (i === idx ? { ...it, bullets } : it)))}
            />
          </div>
        </ItemRow>
      ))}
      <Button
        variant="outline"
        size="sm"
        onClick={() => update([...section.items, projectItemSchema.parse({ id: newId("prj") })])}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden /> Add project
      </Button>
    </div>
  );
}

function CertificationsEditor({
  section,
  update,
}: {
  section: Extract<Section, { type: "certifications" }>;
  update: (items: CertificationItem[]) => void;
}) {
  return (
    <div className="space-y-2">
      {section.items.map((item, idx) => (
        <div key={item.id} className="flex items-center gap-2">
          <Input
            aria-label="Certification name"
            placeholder="Certification name"
            value={item.name}
            onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it)))}
          />
          <Input
            aria-label="Issuer"
            placeholder="Issuer"
            className="w-36"
            value={item.issuer}
            onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, issuer: e.target.value } : it)))}
          />
          <Input
            aria-label="Date"
            placeholder="Date"
            className="w-24"
            value={item.date}
            onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, date: e.target.value } : it)))}
          />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Remove certification"
            onClick={() => update(section.items.filter((_, i) => i !== idx))}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        onClick={() => update([...section.items, certificationItemSchema.parse({ id: newId("crt") })])}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden /> Add certification
      </Button>
    </div>
  );
}

function CustomEditor({
  section,
  update,
}: {
  section: Extract<Section, { type: "custom" }>;
  update: (items: CustomItem[]) => void;
}) {
  return (
    <div className="space-y-3">
      {section.items.map((item, idx) => (
        <ItemRow key={item.id} onDelete={() => update(section.items.filter((_, i) => i !== idx))}>
          <div className="grid grid-cols-2 gap-2 pr-7">
            <Input
              aria-label="Title"
              placeholder="Title"
              value={item.title}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it)))}
            />
            <Input
              aria-label="Subtitle"
              placeholder="Subtitle (optional)"
              value={item.subtitle}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, subtitle: e.target.value } : it)))}
            />
            <Input
              aria-label="Date"
              placeholder="Date (optional)"
              value={item.date}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, date: e.target.value } : it)))}
            />
            <Input
              aria-label="Location"
              placeholder="Location (optional)"
              value={item.location}
              onChange={(e) => update(section.items.map((it, i) => (i === idx ? { ...it, location: e.target.value } : it)))}
            />
          </div>
          <div className="mt-2">
            <BulletsField
              label="Details"
              bullets={item.bullets}
              onChange={(bullets) => update(section.items.map((it, i) => (i === idx ? { ...it, bullets } : it)))}
            />
          </div>
        </ItemRow>
      ))}
      <Button
        variant="outline"
        size="sm"
        onClick={() => update([...section.items, customItemSchema.parse({ id: newId("cus") })])}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden /> Add entry
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section card (title management + body editor)
// ---------------------------------------------------------------------------

export function SectionCard({
  section,
  index,
  total,
  setDoc,
  onMove,
  onRemove,
}: {
  section: Section;
  index: number;
  total: number;
  setDoc: SetDoc;
  onMove: (index: number, direction: -1 | 1) => void;
  onRemove: (id: string) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);

  const updateSection = (patch: Partial<Section>) =>
    setDoc((d) => ({
      ...d,
      sections: d.sections.map((s) => (s.id === section.id ? ({ ...s, ...patch } as Section) : s)),
    }));

  return (
    <section
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", String(index));
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const from = Number(e.dataTransfer.getData("text/plain"));
        if (Number.isFinite(from) && from !== index) {
          setDoc((d) => {
            const sections = [...d.sections];
            const [moved] = sections.splice(from, 1);
            sections.splice(index, 0, moved);
            return { ...d, sections };
          });
        }
      }}
      className={cn(
        "rounded-lg border bg-card",
        dragging && "opacity-60 ring-2 ring-primary",
        !section.visible && "opacity-70"
      )}
    >
      <div className="flex items-center gap-1.5 border-b px-3 py-2">
        <GripVertical className="h-4 w-4 cursor-grab text-muted-foreground" aria-hidden />
        <input
          aria-label="Section title"
          value={section.title}
          onChange={(e) => updateSection({ title: e.target.value })}
          className="flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 text-sm font-semibold hover:border-input focus:border-input focus:outline-none"
        />
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label={section.visible ? "Hide section" : "Show section"}
          onClick={() => updateSection({ visible: !section.visible })}
        >
          {section.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label="Move section up"
          disabled={index === 0}
          onClick={() => onMove(index, -1)}
        >
          <ChevronUp className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label="Move section down"
          disabled={index === total - 1}
          onClick={() => onMove(index, 1)}
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 hover:text-destructive"
          aria-label="Delete section"
          onClick={() => onRemove(section.id)}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-7"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((c) => !c)}
        >
          {collapsed ? "Edit" : "Collapse"}
        </Button>
      </div>

      {!collapsed && (
        <div className="p-3">
          {section.type === "summary" && (
            <div className="space-y-1">
              <Label>Summary text</Label>
              <Textarea
                rows={4}
                value={section.text}
                onChange={(e) => updateSection({ text: e.target.value } as Partial<Section>)}
                placeholder="2–4 sentences: who you are, what you can do, and what role you are targeting."
              />
            </div>
          )}
          {section.type === "experience" && (
            <ExperienceEditor
              section={section}
              update={(items) => updateSection({ items } as Partial<Section>)}
            />
          )}
          {section.type === "education" && (
            <EducationEditor
              section={section}
              update={(items) => updateSection({ items } as Partial<Section>)}
            />
          )}
          {section.type === "skills" && (
            <SkillsEditor section={section} update={(items) => updateSection({ items } as Partial<Section>)} />
          )}
          {section.type === "projects" && (
            <ProjectsEditor section={section} update={(items) => updateSection({ items } as Partial<Section>)} />
          )}
          {section.type === "certifications" && (
            <CertificationsEditor
              section={section}
              update={(items) => updateSection({ items } as Partial<Section>)}
            />
          )}
          {section.type === "custom" && (
            <CustomEditor section={section} update={(items) => updateSection({ items } as Partial<Section>)} />
          )}
        </div>
      )}
    </section>
  );
}

export function AddSectionControl({ setDoc }: { setDoc: SetDoc }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="w-full">
          <Plus className="h-4 w-4" aria-hidden /> Add section
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        {(Object.keys(SECTION_TYPE_LABELS) as SectionType[]).map((type) => (
          <DropdownMenuItem
            key={type}
            onSelect={() =>
              setDoc((d) => ({ ...d, sections: [...d.sections, emptySection(type)] }))
            }
          >
            {SECTION_TYPE_LABELS[type]}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() =>
            setDoc((d) => ({
              ...d,
              sections: [...d.sections, emptySection("custom", "Additional Information")],
            }))
          }
        >
          Custom section (rename freely)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
