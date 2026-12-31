import type { Metadata } from "next";
import { ManualJobForm } from "@/components/jobs/manual-job-form";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Add a job" };

export default function NewJobPage() {
  return (
    <>
      <PageHeader title="Add a job" description="For jobs from LinkedIn, Indeed or any site we can't read. Only you can see it." />
      <ManualJobForm />
    </>
  );
}
