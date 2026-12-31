import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { DeleteButton } from "@/components/resume/delete-button";
import { ResumeEditor } from "@/components/resume/resume-editor";
import { StartFromProfile, UploadForm } from "@/components/resume/upload-form";
import { VersionList } from "@/components/resume/version-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Template } from "@/lib/validation/resume";
import { deleteResumeAction } from "@/services/resume/actions";
import { missingGlyphs } from "@/services/resume/export-pdf";
import { getMaster, getResumeFile, listVersions } from "@/services/resume/queries";

export const metadata: Metadata = { title: "Resume Studio" };
export const maxDuration = 60;

export default async function ResumePage() {
  const master = await getMaster();
  if (!master) {
    return (
      <>
        <PageHeader title="Resume Studio" description="Add your resume once, then tailor a copy for each job." />
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle><h2>Add your resume</h2></CardTitle>
            <CardDescription>We&apos;ll read it into sections you can edit. Your file stays private to your account.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <UploadForm />
            <div className="space-y-3 border-t pt-6">
              <p className="text-sm text-muted-foreground">No file to hand? Begin with the details in your profile and fill in the rest.</p>
              <StartFromProfile />
            </div>
          </CardContent>
        </Card>
      </>
    );
  }
  const [file, versions] = await Promise.all([getResumeFile(), listVersions()]);
  return (
    <>
      <PageHeader
        title="Resume Studio" description="This is your master resume. Tailored copies are made from it."
        action={<Button asChild variant="outline"><Link href="/dashboard/ats">Check ATS fit</Link></Button>}
      />
      <ResumeEditor
        key={master.id} versionId={master.id} content={master.content} template={master.template as Template} details={master.details}
        tailored={false} missingGlyphs={missingGlyphs(master.content)}
      />
      <div className="mt-8 space-y-4">
        <VersionList title="Tailored copies" description="Made for one job. To add one, open a job and choose Tailor my resume." versions={versions.tailored} now={versions.now} />
        <VersionList title="Version history" description="Every save is kept. Open one to look at it or bring it back." versions={versions.master} now={versions.now} currentId={master.id} />
        <Card>
          <CardHeader>
            <CardTitle><h2>Your file</h2></CardTitle>
            <CardDescription>{file?.original_filename ? <>Stored: {file.original_filename}</> : "You haven't uploaded a file."}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {file?.raw_text && (
              <details className="text-sm">
                <summary className="cursor-pointer">Show the text we read from it</summary>
                <pre className="mt-3 max-h-96 overflow-auto rounded-lg border p-3 font-sans whitespace-pre-wrap text-muted-foreground">{file.raw_text}</pre>
              </details>
            )}
            <UploadForm replacing />
            <DeleteButton label="Delete my resume" confirm="Delete the file and every version" action={deleteResumeAction} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
