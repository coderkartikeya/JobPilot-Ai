"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { analyzeAtsAction } from "@/services/resume/actions";
import { AtsReportView } from "./ats-report";

type Option = { id: string; label: string };
type Result = Awaited<ReturnType<typeof analyzeAtsAction>>;

export function AtsForm({ resumes, jobs, jobId, initial }: { resumes: Option[]; jobs: Option[]; jobId: string; initial: Result | null }) {
  const [values, setValues] = useState({ versionId: resumes[0]!.id, jobId, title: "", description: "" });
  const [result, setResult] = useState(initial);
  const [pending, startTransition] = useTransition();
  const set = (change: Partial<typeof values>) => setValues({ ...values, ...change });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      setResult(await analyzeAtsAction(values).catch(() => ({ ok: false as const, message: "The server couldn't be reached. Please try again." })));
    });
  }
  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-xl border p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="ats-resume">Resume</FieldLabel>
            <NativeSelect id="ats-resume" className="w-full" value={values.versionId} onChange={(e) => set({ versionId: e.target.value })}>
              {resumes.map((item) => <NativeSelectOption key={item.id} value={item.id}>{item.label}</NativeSelectOption>)}
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor="ats-job">Job</FieldLabel>
            <NativeSelect id="ats-job" className="w-full" value={values.jobId} onChange={(e) => set({ jobId: e.target.value })}>
              <NativeSelectOption value="">Paste a description</NativeSelectOption>
              {jobs.map((item) => <NativeSelectOption key={item.id} value={item.id}>{item.label}</NativeSelectOption>)}
            </NativeSelect>
          </Field>
        </div>
        {!values.jobId && (
          <>
            <Field><FieldLabel htmlFor="ats-title">Job title</FieldLabel><Input id="ats-title" value={values.title} onChange={(e) => set({ title: e.target.value })} /></Field>
            <Field>
              <FieldLabel htmlFor="ats-description">Job description</FieldLabel>
              <Textarea id="ats-description" rows={8} value={values.description} aria-describedby="ats-description-hint" onChange={(e) => set({ description: e.target.value })} />
              <FieldDescription id="ats-description-hint">Paste the full text, including the requirements. It isn&apos;t saved.</FieldDescription>
            </Field>
          </>
        )}
        <Button type="submit" disabled={pending} aria-busy={pending}>{pending ? "Checking…" : "Check my resume"}</Button>
      </form>
      {result && !result.ok && <p role="alert" className="text-sm text-destructive">{result.message}</p>}
      {result?.ok && <AtsReportView report={result.report} job={result.job} />}
    </div>
  );
}
