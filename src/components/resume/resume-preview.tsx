import type { ResumeContent } from "@/lib/validation/resume";
import { cn } from "@/lib/utils";
import { layoutResume, styleOf } from "@/services/resume/layout";

function Row({ left, right, bold }: { left?: string; right?: string; bold?: boolean }) {
  if (!left && !right) return null;
  return (
    <div className="flex justify-between gap-4">
      <span className={cn("min-w-0 break-words", bold ? "font-bold" : "text-neutral-600")}>{left}</span>
      {right && <span className="max-w-[50%] shrink-0 text-right break-all text-neutral-600">{right}</span>}
    </div>
  );
}
const Bullets = ({ items }: { items: string[] }) => <ul className="ml-4 list-disc space-y-0.5">{items.map((item, i) => <li key={i} className="break-words">{item}</li>)}</ul>;

/** Always black on white, as printed. Shares its content and order with the PDF and Word files. */
export function ResumePreview({ resume, template }: { resume: ResumeContent; template: string }) {
  const { name, headline, contact, blocks } = layoutResume(resume);
  const style = styleOf(template);
  const accent = { color: style.accent };
  return (
    <article
      aria-label="Resume preview"
      className={cn("rounded-lg border bg-white p-6 leading-relaxed text-neutral-900 shadow-sm sm:p-10", style.serif ? "font-serif" : "font-sans")}
      style={{ fontSize: `${style.size * 1.33}px` }}
    >
      <header className={style.centred ? "text-center" : undefined}>
        <h2 className="text-[2em] leading-tight font-bold" style={accent}>{name || "Your name"}</h2>
        {headline && <p className="text-[1.15em] text-neutral-600">{headline}</p>}
        {contact && <p className="break-words text-neutral-600">{contact}</p>}
      </header>
      {blocks.map((block, index) => (
        <section key={index} className="mt-4">
          <h3 className="mb-1.5 border-b font-bold uppercase" style={{ ...accent, borderColor: style.accent }}>{block.title}</h3>
          {block.kind === "text" ? <p className="break-words">{block.text}</p> : block.kind === "list" ? <Bullets items={block.items} /> : (
            <div className="space-y-3">
              {block.entries.map((entry, i) => (
                <div key={i}>
                  <Row left={entry.left} right={entry.right} bold />
                  <Row left={entry.sub} right={entry.subRight} />
                  <Bullets items={entry.bullets} />
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
    </article>
  );
}
