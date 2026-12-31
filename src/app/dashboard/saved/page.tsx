import type { Metadata } from "next";
import Link from "next/link";
import { JobCard } from "@/components/jobs/job-card";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { listSavedJobs } from "@/services/jobs/discovery/job-queries";

export const metadata: Metadata = { title: "Saved Jobs" };

export default async function SavedPage() {
  const { jobs, now } = await listSavedJobs();
  return (
    <>
      <PageHeader title="Saved jobs" description="Closed postings stay here so you keep the details." />
      {jobs.length === 0 ? (
        <EmptyState title="No saved jobs yet" action={<Button asChild><Link href="/dashboard/jobs">Discover jobs</Link></Button>}>
          Save a job to come back to it later.
        </EmptyState>
      ) : (
        <div className="space-y-3">{jobs.map((job) => <JobCard key={job.id} job={job} now={now} />)}</div>
      )}
    </>
  );
}
