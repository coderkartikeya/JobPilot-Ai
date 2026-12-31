import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { ResumeContent, VersionDetails } from "@/lib/validation/resume";

const List = ({ title, children }: { title: string; children: ReactNode }) => (
  <div><h3 className="mb-1.5 text-sm font-medium">{title}</h3><ul className="space-y-2 text-sm text-muted-foreground">{children}</ul></div>
);
const contains = (resume: ResumeContent, text: string) =>
  resume.summary === text || [...resume.experience, ...resume.projects].some((entry) => entry.bullets.includes(text));

type Props = { details: VersionDetails; resume: ResumeContent; onRevert: (after: string, before: string) => void };

/** What was changed, what was refused and what only the person can answer. */
export function TailoringReview({ details, resume, onRevert }: Props) {
  const { notes, questions, changes, rejected, method } = details;
  const reworded = method === "ai" && changes.some((change) => change.where !== "Skills");
  if (!notes.length && !questions.length && !changes.length && !rejected.length) return null;
  return (
    <section aria-label="Review" className="space-y-5 rounded-xl border p-4">
      {method === "ai" && (
        <p className="text-sm">{reworded ? "An AI model reworded some lines. Check that each one is still true before you use it." : "The AI model had no changes we could use, so your wording is the same."}</p>
      )}
      {questions.length > 0 && <List title="Can you help with these?">{questions.map((item) => <li key={item}>{item}</li>)}</List>}
      {notes.length > 0 && <List title={method ? "What was done" : "Please check"}>{notes.map((item) => <li key={item}>{item}</li>)}</List>}
      {changes.length > 0 && (
        <List title="Changes">
          {changes.map((change) => (
            <li key={change.where + change.after} className="space-y-1 rounded-lg border p-3">
              <p className="font-medium text-foreground">{change.where}</p>
              <p><span className="font-medium">Before:</span> {change.before}</p>
              <p className="text-foreground"><span className="font-medium">After:</span> {change.after}</p>
              {contains(resume, change.after) && (
                <Button type="button" size="sm" variant="outline" onClick={() => onRevert(change.after, change.before)}>Use the original</Button>
              )}
            </li>
          ))}
        </List>
      )}
      {rejected.length > 0 && (
        <details className="text-sm text-muted-foreground">
          <summary className="cursor-pointer">{rejected.length} suggested {rejected.length === 1 ? "change was" : "changes were"} not used, because {rejected.length === 1 ? "it" : "they"} didn&apos;t match what you wrote</summary>
          <ul className="mt-2 space-y-2">{rejected.map((item) => <li key={item.where + item.text}>&ldquo;{item.text}&rdquo; {item.reason}</li>)}</ul>
        </details>
      )}
    </section>
  );
}
