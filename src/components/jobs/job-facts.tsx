import { Badge } from "@/components/ui/badge";
import { EMPLOYMENT_TYPES, labelFor, WORK_MODES } from "@/constants/profile";
import { formatSalary, isRecent, timeAgo } from "@/lib/format";
import type { JobCardData } from "@/services/jobs/discovery/job-queries";

/** Only facts the posting states; anything missing is left out rather than guessed. */
export function jobFacts(job: JobCardData): string[] {
  return [
    job.location,
    job.work_mode && labelFor(WORK_MODES, job.work_mode),
    job.employment_type && labelFor(EMPLOYMENT_TYPES, job.employment_type),
    job.experience_min_years !== null && job.experience_min_years > 0 && `${job.experience_min_years}+ years`,
    formatSalary(job),
  ].filter((fact): fact is string => Boolean(fact));
}

export function FreshnessBadge({ job, now }: { job: JobCardData; now: number }) {
  if (job.status === "expired") return <Badge variant="destructive">Closed</Badge>;
  if (job.status === "possibly_closed") return <Badge variant="outline">May be closed</Badge>;
  if (job.deadline && new Date(job.deadline).getTime() - now < 14 * 86_400_000) {
    return <Badge variant="outline">Closes {timeAgo(job.deadline, now)}</Badge>;
  }
  return isRecent(job.posted_at, now) ? <Badge>New</Badge> : null;
}
