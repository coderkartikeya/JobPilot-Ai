import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ApplyLink } from "@/components/jobs/apply-link";
import { DeleteJobButton } from "@/components/jobs/delete-job-button";
import { JobDescription } from "@/components/jobs/job-description";
import { FreshnessBadge, jobFacts } from "@/components/jobs/job-facts";
import { SaveButton } from "@/components/jobs/save-button";
import { MatchSection } from "@/components/matching/match-section";
import { TailorButton } from "@/components/resume/tailor-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SOURCE_LABELS, timeAgo } from "@/lib/format";
import { getJob } from "@/services/jobs/discovery/job-queries";
import { getMatchReport } from "@/services/matching/queries";

/** Tailoring waits for a language model. */
export const maxDuration = 120;

export const metadata: Metadata = { title: "Job details" };

function SkillList({ title, skills }: { title: string; skills: string[] }) {
  if (skills.length === 0) return null;
  return (
    <div>
      <h2 className="mb-2 text-sm font-medium">{title}</h2>
      <ul className="flex flex-wrap gap-1.5">{skills.map((s) => <li key={s}><Badge variant="secondary">{s}</Badge></li>)}</ul>
    </div>
  );
}

export default async function JobPage({ params }: PageProps<"/dashboard/jobs/[id]">) {
  const { id } = await params;
  const [result, report] = z.uuid().safeParse(id).success ? await Promise.all([getJob(id), getMatchReport(id)]) : [null, null];
  if (!result) notFound();
  const { job, alsoOn, isMine, now } = result;
  return (
    <article className="max-w-3xl space-y-6">
      <Link href="/dashboard/jobs" className="text-sm text-muted-foreground underline-offset-4 hover:underline">All jobs</Link>
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">{job.title}</h1>
          <FreshnessBadge job={job} now={now} />
        </div>
        <p>{job.company}</p>
        <p className="text-sm text-muted-foreground">{jobFacts(job).join(" · ")}</p>
        <div className="flex flex-wrap gap-2">
          <ApplyLink url={job.application_url} title={job.title} />
          <SaveButton jobId={job.id} saved={job.saved_jobs.length > 0} title={job.title} />
          <TailorButton jobId={job.id} />
          <Button asChild size="sm" variant="outline"><Link href={`/dashboard/ats?job=${job.id}`}>Check ATS fit</Link></Button>
          {isMine && <DeleteJobButton jobId={job.id} />}
        </div>
      </header>
      <div className="space-y-5 rounded-xl border p-4">
        {job.experience_required && (
          <div>
            <h2 className="mb-1 text-sm font-medium">Experience</h2>
            <p className="text-sm text-muted-foreground">{job.experience_required}</p>
          </div>
        )}
        <SkillList title="Required skills" skills={job.required_skills} />
        <SkillList title="Nice to have" skills={job.preferred_skills} />
        <p className="text-xs text-muted-foreground">
          {job.posted_at && `Posted ${timeAgo(job.posted_at, now)} · `}
          {isMine ? "Added by you" : `${SOURCE_LABELS[job.source_name]}, last checked ${timeAgo(job.last_fetched_at, now)}`}
          {alsoOn.map((copy) => (
            <span key={copy.id}> · <a className="underline" href={copy.application_url} target="_blank" rel="noopener noreferrer">Also on {SOURCE_LABELS[copy.source_name]}</a></span>
          ))}
        </p>
      </div>
      <MatchSection jobId={job.id} saved={report} />
      {job.description ? <JobDescription text={job.description} /> : <p className="text-sm text-muted-foreground">No description was provided.</p>}
    </article>
  );
}
