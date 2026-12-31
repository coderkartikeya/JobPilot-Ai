import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { DeleteButton } from "@/components/resume/delete-button";
import { ResumeEditor } from "@/components/resume/resume-editor";
import { TailorButton } from "@/components/resume/tailor-button";
import { Button } from "@/components/ui/button";
import type { Template } from "@/lib/validation/resume";
import { deleteVersionAction } from "@/services/resume/actions";
import { missingGlyphs } from "@/services/resume/export-pdf";
import { getMaster, getVersion } from "@/services/resume/queries";

export const metadata: Metadata = { title: "Resume" };
/** Tailoring again waits for a language model. */
export const maxDuration = 120;

export default async function VersionPage({ params }: PageProps<"/dashboard/resume/[id]">) {
  const { id } = await params;
  const [version, master] = await Promise.all([getVersion(id), getMaster()]);
  if (!version) notFound();
  if (version.id === master?.id) redirect("/dashboard/resume");
  const { jobs: job } = version;
  return (
    <>
      <Link href="/dashboard/resume" className="mb-4 text-sm text-muted-foreground underline-offset-4 hover:underline">Resume Studio</Link>
      <PageHeader
        title={version.label ?? `Version ${version.version}`}
        description={version.tailored ? "A copy for this job. Your master resume hasn't changed." : "An earlier version of your master resume."}
        action={version.tailored && (
          <div className="flex flex-wrap gap-2">
            {job && <Button asChild size="sm" variant="outline"><Link href={`/dashboard/jobs/${job.id}`}>View job</Link></Button>}
            {job && <Button asChild size="sm" variant="outline"><Link href={`/dashboard/ats?job=${job.id}&version=${version.id}`}>Check ATS fit</Link></Button>}
            {job && <TailorButton jobId={job.id} fresh />}
            <DeleteButton label="Delete" confirm="Delete this copy" action={deleteVersionAction.bind(null, version.id)} />
          </div>
        )}
      />
      <ResumeEditor
        key={version.id} versionId={version.id} content={version.content} template={version.template as Template} details={version.details}
        tailored={version.tailored} older={!version.tailored} missingGlyphs={missingGlyphs(version.content)}
      />
    </>
  );
}
