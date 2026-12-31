import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { JobCard } from "@/components/jobs/job-card";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/layout/pagination";
import { MatchNotice } from "@/components/matching/match-notice";
import { Button } from "@/components/ui/button";
import { PAGE_SIZE } from "@/services/jobs/discovery/filters";
import { getMatchStatus, listRecommended } from "@/services/matching/queries";
import { getProfile } from "@/services/profile/profile-service";

export const metadata: Metadata = { title: "Recommended Jobs" };

const pageSchema = z.coerce.number().int().min(1).max(5000).catch(1);
const link = "underline underline-offset-4";

export default async function RecommendedPage({ searchParams }: PageProps<"/dashboard/recommended">) {
  const page = pageSchema.parse((await searchParams).page);
  const [{ jobs, total, now }, status, { values: profile }] = await Promise.all([listRecommended(page), getMatchStatus(), getProfile()]);
  return (
    <>
      <PageHeader
        title="Recommended jobs"
        description="Jobs that score 60% or more and don't conflict with your preferences, best first."
        action={<Button asChild variant="outline"><Link href="/dashboard/settings#matching">Matching settings</Link></Button>}
      />
      <MatchNotice state={status.state} />
      {jobs.length === 0 ? (
        status.state !== "running" && status.state !== "none" && (
          <EmptyState title="Nothing to recommend right now" action={<Button asChild><Link href="/dashboard/jobs?sort=match">See every job by match</Link></Button>}>
            Adding skills, job titles or locations to your profile can widen this list.
          </EmptyState>
        )
      ) : (
        <section aria-label="Recommended" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {total.toLocaleString("en-US")} {total === 1 ? "job" : "jobs"}.
            {profile.locations.length === 0 && <> You haven&apos;t set preferred locations, so these can be anywhere. <Link href="/dashboard/settings" className={link}>Add locations</Link></>}
          </p>
          {jobs.map((job) => <JobCard key={job.id} job={job} now={now} />)}
          <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} href={(next) => `/dashboard/recommended?page=${next}`} />
        </section>
      )}
      {status.unscored > 0 && (
        <p className="mt-6 text-sm text-muted-foreground">
          {status.unscored.toLocaleString("en-US")} open jobs weren&apos;t scored, because the posting lists no skills we recognise or its title is unclear.
          {" "}<Link href="/dashboard/jobs" className={link}>Search all jobs</Link> to find them.
        </p>
      )}
    </>
  );
}
