import Link from "next/link";
import { EmptyState } from "@/components/layout/empty-state";
import { Pagination } from "@/components/layout/pagination";
import { Button } from "@/components/ui/button";
import { filtersToQuery, PAGE_SIZE, type JobFilters } from "@/services/jobs/discovery/filters";
import { searchJobs } from "@/services/jobs/discovery/job-queries";
import { JobCard } from "./job-card";

const pageHref = (filters: JobFilters, page: number) => `/dashboard/jobs${filtersToQuery({ ...filters, page })}`;

export async function JobResults({ filters }: { filters: JobFilters }) {
  const { jobs, total, now } = await searchJobs(filters);
  if (jobs.length === 0) {
    return filters.view === "closing" ? (
      <EmptyState title="Nothing closing in the next two weeks">Most companies don&apos;t publish a closing date, so this list is often short.</EmptyState>
    ) : (
      <EmptyState title="No jobs match" action={<Button asChild variant="outline"><Link href="/dashboard/jobs">Clear everything</Link></Button>}>
        Try fewer filters, or add more companies under job sources.
      </EmptyState>
    );
  }
  return (
    <section aria-label="Results" className="min-w-0 space-y-3">
      <p className="text-sm text-muted-foreground" role="status">
        {total.toLocaleString("en-US")} {total === 1 ? "job" : "jobs"}
        {filters.sort === "salary" && filters.currency && ` with a stated ${filters.currency} salary`}
      </p>
      {jobs.map((job) => <JobCard key={job.id} job={job} now={now} />)}
      <Pagination page={filters.page} pages={Math.ceil(total / PAGE_SIZE)} href={(page) => pageHref(filters, page)} />
    </section>
  );
}
