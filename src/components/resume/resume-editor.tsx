"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { resumeSchema, TEMPLATES, type ResumeContent, type Template, type VersionDetails } from "@/lib/validation/resume";
import { saveResumeAction } from "@/services/resume/actions";
import { ResumeFields } from "./resume-fields";
import { ResumePreview } from "./resume-preview";
import { TailoringReview } from "./tailoring-review";

type Props = {
  versionId: string;
  content: ResumeContent;
  template: Template;
  details: VersionDetails;
  tailored: boolean;
  /** An earlier master version: saving brings it back as the newest one. */
  older?: boolean;
  /** Characters the PDF can't show. */
  missingGlyphs: string[];
};

export function ResumeEditor({ versionId, content, template: savedTemplate, details, tailored, older = false, missingGlyphs }: Props) {
  const router = useRouter();
  const form = useForm<ResumeContent, unknown, ResumeContent>({ resolver: zodResolver(resumeSchema), defaultValues: content, mode: "onSubmit" });
  const values = useWatch({ control: form.control }) as ResumeContent;
  const [template, setTemplate] = useState(savedTemplate);
  const [view, setView] = useState<"edit" | "preview">(tailored ? "preview" : "edit");
  const [saving, startSaving] = useTransition();
  const dirty = form.formState.isDirty || template !== savedTemplate;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = form.handleSubmit(
    (data) => startSaving(async () => {
      const result = await saveResumeAction(versionId, data, template, older).catch(() => ({ ok: false as const, message: "The server couldn't be reached. Please try again." }));
      if (!result.ok) return void toast.error(result.message);
      toast.success(older ? "This is your current resume again" : "Saved as a new version");
      form.reset(data);
      if (tailored) router.replace(`/dashboard/resume/${result.id}`);
      else if (older) router.push("/dashboard/resume");
    }),
    () => {
      setView("edit");
      toast.error("Some fields need fixing. They're marked below.");
    },
  );

  function revert(after: string, before: string) {
    const swap = (text: string) => (text === after ? before : text);
    const now = form.getValues();
    form.setValue("summary", swap(now.summary), { shouldDirty: true });
    now.experience.forEach((entry, i) => form.setValue(`experience.${i}.bullets`, entry.bullets.map(swap), { shouldDirty: true }));
    now.projects.forEach((entry, i) => form.setValue(`projects.${i}.bullets`, entry.bullets.map(swap), { shouldDirty: true }));
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={save} noValidate className="space-y-4">
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b bg-background py-3">
          <div role="group" aria-label="View" className="flex gap-1">
            {(["edit", "preview"] as const).map((item) => (
              <Button key={item} type="button" size="sm" variant={view === item ? "secondary" : "ghost"} aria-pressed={view === item} onClick={() => setView(item)}>
                {item === "edit" ? "Edit" : "Preview"}
              </Button>
            ))}
          </div>
          <NativeSelect size="sm" aria-label="Template" value={template} onChange={(event) => setTemplate(event.target.value as Template)}>
            {TEMPLATES.map((item) => <NativeSelectOption key={item.value} value={item.value}>{item.label}</NativeSelectOption>)}
          </NativeSelect>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {dirty ? <span className="text-sm text-muted-foreground" role="status">Save to download</span> : (
              <>
                <Button asChild size="sm" variant="outline"><a href={`/dashboard/resume/${versionId}/download?format=pdf`} download>PDF</a></Button>
                <Button asChild size="sm" variant="outline"><a href={`/dashboard/resume/${versionId}/download?format=docx`} download>Word</a></Button>
              </>
            )}
            <Button type="submit" size="sm" disabled={saving || (!dirty && !older)} aria-busy={saving}>{saving ? "Saving…" : older ? "Use this version" : "Save"}</Button>
          </div>
        </div>
        {missingGlyphs.length > 0 && (
          <p role="note" className="text-sm text-muted-foreground">The PDF can&apos;t show these characters: {missingGlyphs.slice(0, 20).join(" ")}. Download the Word file instead.</p>
        )}
        <TailoringReview details={details} resume={values} onRevert={revert} />
        {view === "edit" ? <ResumeFields /> : <ResumePreview resume={values} template={template} />}
      </form>
    </FormProvider>
  );
}
