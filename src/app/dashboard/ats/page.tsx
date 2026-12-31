import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { AtsForm } from "@/components/resume/ats-form";
import { Button } from "@/components/ui/button";
import { analyzeAtsAction } from "@/services/resume/actions";
import { getMaster, getTargetJob, listJobChoices, listVersions } from "@/services/resume/queries";

export const metadata: Metadata = { title: "ATS Analyzer" };

export default async function AtsPage({ searchParams }: PageProps<"/dashboard/ats">) {
  const params = await searchParams;
  const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");
  const [master, versions, choices, job] = await Promise.all([getMaster(), listVersions(), listJobChoices(), getTargetJob(one(params.job))]);
  const header = <PageHeader title="ATS Analyzer" description="See how well your resume covers a job description, and what to fix. ATS means applicant tracking system." />;
  if (!master) {
    return (
      <>
        {header}
        <EmptyState title="Add your resume first" action={<Button asChild><Link href="/dashboard/resume">Open Resume Studio</Link></Button>}>
          The analyzer compares your resume with a job description.
        </EmptyState>
      </>
    );
  }
  const resumes = [{ id: master.id, label: "Master resume" }, ...versions.tailored.map((item) => ({ id: item.id, label: item.label ?? `Version ${item.version}` }))];
  const wanted = one(params.version);
  resumes.sort((a, b) => Number(b.id === wanted) - Number(a.id === wanted));
  const jobs = job && !choices.some((item) => item.id === job.id) ? [{ id: job.id, label: `${job.title}, ${job.company}` }, ...choices] : choices;
  const initial = job ? await analyzeAtsAction({ versionId: resumes[0]!.id, jobId: job.id, title: "", description: "" }) : null;
  return <>{header}<AtsForm key={`${job?.id}-${resumes[0]!.id}`} resumes={resumes} jobs={jobs} jobId={job?.id ?? ""} initial={initial} /></>;
}
