import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JobFilters } from "@/components/jobs/job-filters";
import { JobListSkeleton } from "@/components/jobs/job-list-skeleton";
import { JobResults } from "@/components/jobs/job-results";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { filtersToQuery, parseFilters, VIEWS } from "@/services/jobs/discovery/filters";
import { getProfile } from "@/services/profile/profile-service";

export const metadata: Metadata = { title: "Discover Jobs" };

export default async function JobsPage({ searchParams }: PageProps<"/dashboard/jobs">) {
  const [params, { values: profile }] = await Promise.all([searchParams, getProfile()]);
  const parsed = parseFilters(params);
  const needsCurrency = parsed.salary !== null || parsed.sort === "salary";
  const filters = { ...parsed, currency: parsed.currency ?? (needsCurrency ? profile.salaryCurrency : null) };
  const key = filtersToQuery(filters);

  return (
    <>
      <PageHeader
        title="Discover jobs"
        description="Openings from the company job boards you follow."
        action={
          <div className="flex gap-2">
            <Button asChild variant="outline"><Link href="/dashboard/settings/sources">Job sources</Link></Button>
            <Button asChild variant="outline"><Link href="/dashboard/jobs/new">Add a job</Link></Button>
          </div>
        }
      />
      <nav aria-label="Job lists" className="mb-4 flex gap-1 border-b">
        {VIEWS.map((view) => (
          <Link
            key={view.value}
            href={`/dashboard/jobs${filtersToQuery({ ...filters, view: view.value, page: 1 })}`}
            aria-current={filters.view === view.value ? "page" : undefined}
            className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground"
          >
            {view.label}
          </Link>
        ))}
      </nav>
      {profile.jobTitles.length > 0 && !filters.q && (
        <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          Search your roles:
          {profile.jobTitles.slice(0, 5).map((title) => (
            <Button key={title} asChild variant="secondary" size="sm">
              <Link href={`/dashboard/jobs${filtersToQuery({ ...filters, q: title, titles: true, page: 1 })}`}>{title}</Link>
            </Button>
          ))}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <JobFilters key={key} filters={filters} defaultCurrency={profile.salaryCurrency} />
        <Suspense key={`results${key}`} fallback={<JobListSkeleton />}><JobResults filters={filters} /></Suspense>
      </div>
    </>
  );
}
