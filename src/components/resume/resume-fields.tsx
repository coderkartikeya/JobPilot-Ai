"use client";

import { ArrowUp, Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useController, useFieldArray, useFormContext, type FieldPathByValue } from "react-hook-form";
import { TagInput } from "@/components/profile/tag-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ResumeContent } from "@/lib/validation/resume";

type TextPath = FieldPathByValue<ResumeContent, string>;
type ListPath = FieldPathByValue<ResumeContent, string[]>;

function useField<P extends TextPath | ListPath>(name: P) {
  const { control } = useFormContext<ResumeContent>();
  const { field, fieldState } = useController({ control, name });
  // An error on one line of a list arrives as an array.
  const error = fieldState.error as ({ message?: string } & { message?: string }[]) | undefined;
  return { field, message: error?.message ?? (Array.isArray(error) ? error.find(Boolean)?.message : undefined) };
}

function Text({ name, label, rows, ...props }: { name: TextPath; label: string; rows?: number; placeholder?: string; type?: string }) {
  const { field, message } = useField(name);
  const shared = { id: name, "aria-invalid": Boolean(message), "aria-describedby": message ? `${name}-error` : undefined, ...field, value: field.value as string, ...props };
  return (
    <Field data-invalid={Boolean(message)}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      {rows ? <Textarea rows={rows} {...shared} /> : <Input {...shared} />}
      {message && <FieldError id={`${name}-error`}>{message}</FieldError>}
    </Field>
  );
}

function Lines({ name, label, hint = "One per line.", rows = 4 }: { name: ListPath; label: string; hint?: string; rows?: number }) {
  const { field: { ref, onBlur, onChange, ...field }, message } = useField(name);
  const value = field.value as string[];
  return (
    <Field data-invalid={Boolean(message)}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Textarea
        id={name} ref={ref} rows={Math.max(rows, Math.min(value.length + 1, 14))} value={value.join("\n")} onBlur={onBlur}
        aria-invalid={Boolean(message)} aria-describedby={`${name}-hint`}
        onChange={(event) => onChange(event.target.value === "" ? [] : event.target.value.split("\n"))}
      />
      {message ? <FieldError id={`${name}-hint`}>{message}</FieldError> : <FieldDescription id={`${name}-hint`}>{hint}</FieldDescription>}
    </Field>
  );
}

function Tags({ name, label }: { name: ListPath; label: string }) {
  const { field, message } = useField(name);
  return (
    <Field data-invalid={Boolean(message)}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <TagInput id={name} value={field.value as string[]} onChange={field.onChange} onBlur={field.onBlur} invalid={Boolean(message)} describedBy={`${name}-hint`} />
      {message ? <FieldError id={`${name}-hint`}>{message}</FieldError> : <FieldDescription id={`${name}-hint`}>Press Enter after each one.</FieldDescription>}
    </Field>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card>
    <CardHeader><CardTitle><h2>{title}</h2></CardTitle></CardHeader>
    <CardContent className="space-y-4">{children}</CardContent>
  </Card>
);
const Pair = ({ children }: { children: ReactNode }) => <div className="grid gap-4 sm:grid-cols-2">{children}</div>;

type EntryKey = "experience" | "projects" | "education" | "other";
const NEW: { [K in EntryKey]: ResumeContent[K][number] } = {
  experience: { title: "", company: "", location: "", start: "", end: "", bullets: [] },
  projects: { name: "", tech: [], link: "", bullets: [] },
  education: { degree: "", institution: "", start: "", end: "", details: [] },
  other: { title: "", items: [] },
};

function Entries({ name, noun, children }: { name: EntryKey; noun: string; children: (index: number) => ReactNode }) {
  const { control } = useFormContext<ResumeContent>();
  const { fields, append, remove, move } = useFieldArray({ control, name });
  return (
    <>
      {fields.map((field, index) => (
        <fieldset key={field.id} className="space-y-4 rounded-lg border p-4">
          <legend className="sr-only">{noun} {index + 1}</legend>
          {children(index)}
          <div className="flex gap-2">
            {index > 0 && <Button type="button" variant="ghost" size="sm" onClick={() => move(index, index - 1)}><ArrowUp /> Move up</Button>}
            <Button type="button" variant="ghost" size="sm" onClick={() => remove(index)}><Trash2 /> Remove</Button>
          </div>
        </fieldset>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => append(NEW[name])}><Plus /> Add {noun}</Button>
    </>
  );
}

export function ResumeFields() {
  return (
    <div className="space-y-4">
      <Section title="Personal details">
        <Pair>
          <Text name="contact.name" label="Name" />
          <Text name="headline" label="Headline" placeholder="e.g. Frontend Developer" />
          <Text name="contact.email" label="Email" type="email" />
          <Text name="contact.phone" label="Phone" />
          <Text name="contact.location" label="Location" />
        </Pair>
        <Lines name="contact.links" label="Links" rows={2} />
      </Section>
      <Section title="Summary"><Text name="summary" label="Two or three sentences about the work you do" rows={4} /></Section>
      <Section title="Experience">
        <Entries name="experience" noun="job">
          {(i) => (
            <>
              <Pair>
                <Text name={`experience.${i}.title`} label="Job title" />
                <Text name={`experience.${i}.company`} label="Company" />
                <Text name={`experience.${i}.start`} label="Start" placeholder="Jan 2022" />
                <Text name={`experience.${i}.end`} label="End" placeholder="Present" />
                <Text name={`experience.${i}.location`} label="Location" />
              </Pair>
              <Lines name={`experience.${i}.bullets`} label="What you did" hint="One point per line." />
            </>
          )}
        </Entries>
      </Section>
      <Section title="Projects">
        <Entries name="projects" noun="project">
          {(i) => (
            <>
              <Pair>
                <Text name={`projects.${i}.name`} label="Project name" />
                <Text name={`projects.${i}.link`} label="Link" />
              </Pair>
              <Tags name={`projects.${i}.tech`} label="Technologies" />
              <Lines name={`projects.${i}.bullets`} label="What it does and what you did" hint="One point per line." />
            </>
          )}
        </Entries>
      </Section>
      <Section title="Skills"><Tags name="skills" label="Your skills" /></Section>
      <Section title="Education">
        <Entries name="education" noun="education">
          {(i) => (
            <>
              <Pair>
                <Text name={`education.${i}.degree`} label="Degree" />
                <Text name={`education.${i}.institution`} label="Institution" />
                <Text name={`education.${i}.start`} label="Start" />
                <Text name={`education.${i}.end`} label="End" />
              </Pair>
              <Lines name={`education.${i}.details`} label="Details" hint="Such as your grade. One per line." rows={2} />
            </>
          )}
        </Entries>
      </Section>
      <Section title="Certifications and achievements">
        <Lines name="certifications" label="Certifications" rows={3} />
        <Lines name="achievements" label="Achievements" rows={3} />
      </Section>
      <Section title="Other sections">
        <Entries name="other" noun="section">
          {(i) => (
            <>
              <Text name={`other.${i}.title`} label="Section title" placeholder="e.g. Languages" />
              <Lines name={`other.${i}.items`} label="Content" />
            </>
          )}
        </Entries>
      </Section>
    </div>
  );
}
