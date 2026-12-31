"use client";

import { SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { CURRENCIES, EMPLOYMENT_TYPES, WORK_MODES } from "@/constants/profile";
import { SOURCE_LABELS } from "@/lib/format";
import { activeFilterCount, filtersToQuery, parseFilters, SOURCES, type JobFilters as Filters } from "@/services/jobs/discovery/filters";

const PATH = "/dashboard/jobs";

function TextFilter({ name, label, value, ...props }: { name: string; label: string; value: string | number | null } & Omit<React.ComponentProps<typeof Input>, "value">) {
  return (
    <Field>
      <FieldLabel htmlFor={`filter-${name}`}>{label}</FieldLabel>
      <Input id={`filter-${name}`} name={name} defaultValue={value ?? ""} {...props} />
    </Field>
  );
}

function SelectFilter({ name, label, value, options }: { name: string; label: string; value: string; options: [string, string][] }) {
  return (
    <Field>
      <FieldLabel htmlFor={`filter-${name}`}>{label}</FieldLabel>
      <NativeSelect id={`filter-${name}`} name={name} defaultValue={value} className="w-full">
        {options.map(([key, text]) => <NativeSelectOption key={key} value={key}>{text}</NativeSelectOption>)}
      </NativeSelect>
    </Field>
  );
}

function CheckboxFilter({ name, legend, selected, options }: { name: string; legend: string; selected: string[]; options: readonly { value: string; label: string }[] }) {
  return (
    <FieldSet className="gap-2">
      <FieldLegend variant="label">{legend}</FieldLegend>
      {options.map((option) => (
        <label key={option.value} className="flex items-center gap-2 text-sm">
          <Checkbox name={name} value={option.value} defaultChecked={selected.includes(option.value)} />
          {option.label}
        </label>
      ))}
    </FieldSet>
  );
}

/** Filters live in the URL. The parent keys this by URL so Back restores the fields. */
export function JobFilters({ filters, defaultCurrency }: { filters: Filters; defaultCurrency: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const count = activeFilterCount(filters);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params: Record<string, string[]> = {};
    for (const [key, value] of new FormData(event.currentTarget)) (params[key] ??= []).push(String(value));
    const next = parseFilters(Object.fromEntries(Object.entries(params).map(([key, all]) => [key, all.length > 1 ? all : all[0]])));
    // Currency only matters alongside a salary filter or salary sort.
    if (next.salary === null && next.sort !== "salary") next.currency = null;
    startTransition(() => router.push(PATH + filtersToQuery({ ...next, view: filters.view, page: 1 })));
  }

  return (
    <form action={PATH} onSubmit={onSubmit} role="search" className="contents">
      <div className="flex gap-2 lg:col-span-2">
        <Input name="q" type="search" defaultValue={filters.q} aria-label="Search jobs" placeholder="Job title, company or keyword" />
        <Button type="submit" disabled={pending}>{pending ? "Searching…" : "Search"}</Button>
        <Button
          type="button" variant="outline" className="lg:hidden" aria-expanded={open} aria-controls="job-filters"
          onClick={() => setOpen(!open)}
        >
          <SlidersHorizontal /> Filters{count > 0 && ` (${count})`}
        </Button>
      </div>
      <div id="job-filters" className={`${open ? "block" : "hidden"} space-y-5 self-start rounded-xl border p-4 lg:block`}>
        <label className="flex items-start gap-2 text-sm">
          <Checkbox name="titles" value="1" defaultChecked={filters.titles} className="mt-0.5" />
          Search job titles only
        </label>
        <SelectFilter name="sort" label="Sort by" value={filters.sort} options={[["newest", "Newest"], ["match", "Best match"], ["salary", "Highest salary"]]} />
        <TextFilter name="location" label="Location" value={filters.location} placeholder="City or country" />
        <TextFilter name="skills" label="Skills" value={filters.skills.join(", ")} placeholder="e.g. React, Node.js" />
        <TextFilter name="company" label="Company" value={filters.company} />
        <CheckboxFilter name="work" legend="Work mode" selected={filters.work} options={WORK_MODES} />
        <CheckboxFilter name="type" legend="Job type" selected={filters.type} options={EMPLOYMENT_TYPES} />
        <TextFilter name="years" label="Your years of experience" value={filters.years} type="number" min={0} max={60} />
        <div className="grid grid-cols-[1fr_5.5rem] gap-2">
          <TextFilter name="salary" label="Yearly salary from" value={filters.salary} type="number" min={0} />
          <SelectFilter name="currency" label="Currency" value={filters.currency ?? defaultCurrency} options={CURRENCIES.map((c) => [c, c])} />
        </div>
        <SelectFilter
          name="days" label="Posted" value={String(filters.days ?? "")}
          options={[["", "Any time"], ["1", "Past day"], ["7", "Past week"], ["30", "Past month"]]}
        />
        <SelectFilter
          name="source" label="Source" value={filters.source ?? ""}
          options={[["", "All sources"], ...SOURCES.map((s): [string, string] => [s, SOURCE_LABELS[s]!])]}
        />
        <label className="flex items-start gap-2 text-sm">
          <Checkbox name="strict" value="1" defaultChecked={filters.strict} className="mt-0.5" />
          Hide jobs that don&apos;t state what I filtered on
        </label>
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={pending}>Apply filters</Button>
          {count > 0 && (
            <Button type="button" size="sm" variant="ghost" onClick={() => startTransition(() => router.push(PATH + filtersToQuery({ view: filters.view, q: filters.q })))}>
              Clear
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
