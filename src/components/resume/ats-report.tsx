import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { AtsReport } from "@/services/resume/ats";

const FOUND = { shown: "Shown in your work", listed: "Only listed", missing: "Missing" } as const;

export function AtsReportView({ report, job }: { report: AtsReport; job: string }) {
  return (
    <section aria-label="Result" className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">{report.score} out of 100 for {job}</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          This is our own estimate, worked out from the checks below. Employers use different systems, and most don&apos;t share a score. It isn&apos;t a prediction of what any of them will do.
        </p>
      </div>
      <ul className="space-y-4">
        {report.checks.map((check) => (
          <li key={check.key} className="space-y-2 rounded-xl border p-4 text-sm">
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="font-medium">{check.label}</h3>
              <span className="text-muted-foreground">{check.score === null ? "Not counted" : `${check.score}%`}</span>
            </div>
            {check.score !== null && <Progress value={check.score} aria-label={check.label} />}
            <p className="text-muted-foreground">{check.detail}</p>
            {check.advice.length > 0 && <ul className="list-disc space-y-1 pl-5">{check.advice.map((item) => <li key={item}>{item}</li>)}</ul>}
          </li>
        ))}
      </ul>
      {(["shown", "listed", "missing"] as const).map((found) => {
        const items = report.keywords.filter((item) => item.found === found);
        return items.length > 0 && (
          <div key={found}>
            <h3 className="mb-2 text-sm font-medium">{FOUND[found]}</h3>
            <ul className="flex flex-wrap gap-1.5">
              {items.map((item) => <li key={item.name}><Badge variant={found === "missing" ? "outline" : "secondary"}>{item.name}{!item.required && " (nice to have)"}</Badge></li>)}
            </ul>
          </div>
        );
      })}
      {report.terms.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Words this posting repeats: {report.terms.map((item) => `${item.word}${item.found ? "" : " (not on your resume)"}`).join(", ")}. Use them only where they describe your work. They don&apos;t affect the score.
        </p>
      )}
    </section>
  );
}
