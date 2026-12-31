"use client";

import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { FormMessage, SubmitButton } from "@/components/auth/form-parts";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MAX_FILE_MB } from "@/lib/validation/resume";
import { startFromProfileAction, uploadResumeAction } from "@/services/resume/actions";

export function UploadForm({ replacing = false }: { replacing?: boolean }) {
  const [{ message }, action] = useActionState(uploadResumeAction, {});
  return (
    <form action={action} className="space-y-4">
      <FormMessage message={message} />
      <Field>
        <FieldLabel htmlFor="resume-file">{replacing ? "Upload a new file" : "Your resume"}</FieldLabel>
        <Input id="resume-file" name="file" type="file" required accept=".pdf,.docx" aria-describedby="resume-file-hint" />
        <FieldDescription id="resume-file-hint">
          PDF or Word (.docx), up to {MAX_FILE_MB} MB.{replacing && " This replaces the stored file. Your earlier versions stay in the history."}
        </FieldDescription>
      </Field>
      <SubmitButton className="w-auto">{replacing ? "Replace file" : "Upload"}</SubmitButton>
    </form>
  );
}

export function StartFromProfile() {
  const [pending, startTransition] = useTransition();
  const run = () => startTransition(async () => {
    const result = await startFromProfileAction();
    if (result) toast.error(result.message);
  });
  return <Button type="button" variant="outline" disabled={pending} onClick={run}>{pending ? "Creating…" : "Start from my profile"}</Button>;
}
