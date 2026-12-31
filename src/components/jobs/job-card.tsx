import Link from "next/link";
import { AnalyzeButton } from "@/components/matching/analyze-button";
import { MatchBadge } from "@/components/matching/match-badge";
import { Badge } from "@/components/ui/badge";
import { SOURCE_LABELS, timeAgo } from "@/lib/format";
import type { JobCardData } from "@/services/jobs/discovery/job-queries";
import { ApplyLink } from "./apply-link";
import { CompanyMark } from "./company-mark";
import { FreshnessBadge, jobFacts } from "./job-facts";
import { SaveButton } from "./save-button";

const MAX_SKILLS = 6;

export function JobCard({ job, now }: { job: JobCardData; now: number }) {
  const extra = job.required_skills.length - MAX_SKILLS;
  return (
    <article className="rounded-xl border bg-card p-4">
      <div className="flex gap-3">
        <CompanyMark name={job.company} logo={job.company_logo} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-medium text-balance">
              <Link href={`/dashboard/jobs/${job.id}`} className="underline-offset-4 hover:underline">{job.title}</Link>
            </h2>
            <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
              <FreshnessBadge job={job} now={now} />
              <MatchBadge match={job.job_matches[0]} />
            </div>
          </div>
          <p className="text-sm">{job.company}</p>
          <p className="mt-1 text-sm break-words text-muted-foreground">{jobFacts(job).join(" · ")}</p>
        </div>
      </div>
      {job.required_skills.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Required skills">
          {job.required_skills.slice(0, MAX_SKILLS).map((skill) => <li key={skill}><Badge variant="secondary">{skill}</Badge></li>)}
          {extra > 0 && <li><Badge variant="outline">{extra} more</Badge></li>}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {job.posted_at ? `Posted ${timeAgo(job.posted_at, now)}` : `Added ${timeAgo(job.first_seen_at, now)}`}
          {" · "}{SOURCE_LABELS[job.source_name]}
        </p>
        <div className="flex flex-wrap gap-2">
          <AnalyzeButton jobId={job.id} title={job.title} company={job.company} />
          <SaveButton jobId={job.id} saved={job.saved_jobs.length > 0} title={job.title} />
          <ApplyLink url={job.application_url} title={job.title} />
        </div>
      </div>
    </article>
  );
}
