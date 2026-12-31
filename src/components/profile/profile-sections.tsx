"use client";

import type { ReactNode } from "react";
import { useController, useFormContext } from "react-hook-form";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CURRENCIES, EMPLOYMENT_TYPES, WORK_MODES } from "@/constants/profile";
import type { ProfileFormValues } from "@/lib/validation/profile";
import { EducationFields } from "./education-fields";
import { ChoiceField, TagField, TextField } from "./form-fields";

function AboutSection() {
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="fullName" label="Full name" autoComplete="name" />
        <TextField name="contactEmail" label="Contact email" type="email" autoComplete="email" hint="Used on your resumes." />
        <TextField name="phone" label="Phone (optional)" type="tel" autoComplete="tel" />
        <TextField name="jobTitle" label="Current job title (optional)" autoComplete="organization-title" />
        <TextField name="yearsExperience" label="Years of experience" inputMode="decimal" hint="Use 0 if you're a student or new graduate." />
        <TextField name="noticePeriodDays" label="Notice period in days (optional)" inputMode="numeric" hint="Use 0 if you can start right away." />
      </div>
    </>
  );
}

function CurrencyField() {
  const { control } = useFormContext<ProfileFormValues>();
  const { field } = useController({ control, name: "salaryCurrency" });
  return (
    <Field>
      <FieldLabel htmlFor="salaryCurrency">Currency</FieldLabel>
      <Select value={field.value} onValueChange={field.onChange}>
        <SelectTrigger id="salaryCurrency" className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          {CURRENCIES.map((code) => <SelectItem key={code} value={code}>{code}</SelectItem>)}
        </SelectContent>
      </Select>
    </Field>
  );
}

function TargetSection() {
  return (
    <>
      <TagField name="jobTitles" label="Job titles you want" placeholder="e.g. Frontend Engineer" />
      <TagField name="locations" label="Preferred locations (optional)" placeholder="e.g. Bengaluru" hint="Leave empty to consider anywhere." />
      <ChoiceField name="workModes" label="Work mode" options={WORK_MODES} />
      <ChoiceField name="employmentTypes" label="Job type" options={EMPLOYMENT_TYPES} />
      <div className="grid gap-5 sm:grid-cols-[1fr_8rem]">
        <TextField name="salaryMin" label="Minimum yearly salary (optional)" inputMode="numeric" placeholder="e.g. 90000" />
        <CurrencyField />
      </div>
      <TagField name="industries" label="Preferred industries (optional)" placeholder="e.g. Fintech" />
    </>
  );
}

export type ProfileSection = {
  id: string;
  title: string;
  description: string;
  fields: (keyof ProfileFormValues)[];
  render: (props: { skillSuggestions: string[] }) => ReactNode;
};

/** Shared by the onboarding wizard (one per step) and settings (all on one page). */
export const PROFILE_SECTIONS: ProfileSection[] = [
  {
    id: "about",
    title: "About you",
    description: "The basics that go on every application.",
    fields: ["fullName", "contactEmail", "phone", "jobTitle", "yearsExperience", "noticePeriodDays"],
    render: () => <AboutSection />,
  },
  {
    id: "target",
    title: "The job you want",
    description: "These decide which openings get recommended to you.",
    fields: ["jobTitles", "locations", "workModes", "employmentTypes", "salaryMin", "salaryCurrency", "industries"],
    render: () => <TargetSection />,
  },
  {
    id: "skills",
    title: "Skills",
    description: "Only list skills you'd be comfortable discussing in an interview.",
    fields: ["skills"],
    render: ({ skillSuggestions }) => (
      <TagField
        name="skills" label="Technical skills" placeholder="e.g. TypeScript" suggestions={skillSuggestions}
        hint="Press Enter after each one, or paste a comma-separated list."
      />
    ),
  },
  {
    id: "education",
    title: "Education",
    description: "Some roles require a degree or a graduation year.",
    fields: ["education"],
    render: () => <EducationFields />,
  },
];
