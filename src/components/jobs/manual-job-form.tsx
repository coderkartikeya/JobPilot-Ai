"use client";

import { useActionState } from "react";
import { AuthField, FormMessage, SubmitButton } from "@/components/auth/form-parts";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { EMPLOYMENT_TYPES, WORK_MODES } from "@/constants/profile";
import { addManualJob } from "@/services/jobs/actions";

function Choice({ name, label, value, options }: { name: string; label: string; value?: string; options: readonly { value: string; label: string }[] }) {
  return (
    <Field>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <NativeSelect id={name} name={name} defaultValue={value ?? ""} className="w-full">
        <NativeSelectOption value="">Not stated</NativeSelectOption>
        {options.map((o) => <NativeSelectOption key={o.value} value={o.value}>{o.label}</NativeSelectOption>)}
      </NativeSelect>
    </Field>
  );
}

export function ManualJobForm() {
  const [{ message, fieldErrors, values }, action] = useActionState(addManualJob, {});
  return (
    <form action={action} noValidate className="max-w-2xl space-y-5">
      <FormMessage message={message} />
      <AuthField name="url" label="Link to the job" type="url" placeholder="https://" defaultValue={values?.url} errors={fieldErrors?.url} />
      <div className="grid gap-5 sm:grid-cols-2">
        <AuthField name="title" label="Job title" defaultValue={values?.title} errors={fieldErrors?.title} />
        <AuthField name="company" label="Company" defaultValue={values?.company} errors={fieldErrors?.company} />
        <AuthField name="location" label="Location (optional)" defaultValue={values?.location} errors={fieldErrors?.location} />
        <div className="grid grid-cols-2 gap-3">
          <Choice name="workMode" label="Work mode" value={values?.workMode} options={WORK_MODES} />
          <Choice name="employmentType" label="Job type" value={values?.employmentType} options={EMPLOYMENT_TYPES} />
        </div>
      </div>
      <Field>
        <FieldLabel htmlFor="description">Job description (optional)</FieldLabel>
        <Textarea id="description" name="description" rows={10} defaultValue={values?.description} aria-describedby="description-hint" />
        <FieldDescription id="description-hint">Paste the full text. Skills and experience are read from it.</FieldDescription>
        {fieldErrors?.description && <FieldError>{fieldErrors.description[0]}</FieldError>}
      </Field>
      <SubmitButton className="w-auto">Add job</SubmitButton>
    </form>
  );
}
