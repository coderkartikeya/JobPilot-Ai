import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PART_LABELS, type MatchReport as Report } from "@/services/matching/types";

function Skills({ title, skills }: { title: string; skills: string[] }) {
  if (skills.length === 0) return null;
  return (
    <div>
      <h4 className="mb-1.5 text-xs text-muted-foreground">{title}</h4>
      <ul className="flex flex-wrap gap-1.5" aria-label={title}>{skills.map((skill) => <li key={skill}><Badge variant="secondary">{skill}</Badge></li>)}</ul>
    </div>
  );
}

function Points({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section>
      <h3 className="mb-1.5 text-sm font-medium">{title}</h3>
      <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">{items.map((item) => <li key={item}>{item}</li>)}</ul>
    </section>
  );
}

export function MatchReport({ report }: { report: Report }) {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-3xl font-semibold tracking-tight">{report.score === null ? "Not scored" : `${report.score}%`}</p>
        <p className="mt-1 text-sm">{report.recommendation}</p>
        {report.limit && <p className="mt-1 text-sm text-muted-foreground">{report.limit}</p>}
      </div>
      <section className="space-y-3" aria-label="How the score was reached">
        {report.parts.map((part) => (
          <div key={part.key}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <h3 className="font-medium">{PART_LABELS[part.key]}</h3>
              <span className="shrink-0 text-muted-foreground">
                {part.score === null ? "Not counted" : `${part.score}%${report.score === null ? "" : `, ${part.share}% of the score`}`}
              </span>
            </div>
            {part.score !== null && <Progress value={part.score} aria-label={PART_LABELS[part.key]} className="my-1.5" />}
            <p className="text-sm text-muted-foreground">{part.detail}</p>
          </div>
        ))}
      </section>
      <section className="space-y-3" aria-label="Skills compared">
        <Skills title="Required, and in your profile" skills={report.matchedSkills} />
        <Skills title="Required, not in your profile" skills={report.missingSkills} />
        <Skills title="Nice to have, and in your profile" skills={report.matchedPreferred} />
        <Skills title="Nice to have, not in your profile" skills={report.missingPreferred} />
      </section>
      <Points title="In your favour" items={report.strengths} />
      <Points title="Gaps" items={report.weaknesses} />
      <Points title="What you can do" items={report.suggestions} />
      <p className="text-xs text-muted-foreground">
        This compares your profile with what the posting says{report.semantic ? ", including how similar the wording is" : ""}. It doesn&apos;t predict whether you&apos;ll be hired.
      </p>
    </div>
  );
}
