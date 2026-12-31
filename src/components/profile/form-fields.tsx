"use client";

import type { ComponentProps } from "react";
import { useController, useFormContext, type FieldPathByValue } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ProfileFormValues } from "@/lib/validation/profile";
import { TagInput } from "./tag-input";

type TextPath = FieldPathByValue<ProfileFormValues, string>;

type TextFieldProps = Omit<ComponentProps<typeof Input>, "name"> & {
  name: TextPath;
  label: string;
  hint?: string;
};

export function TextField({ name, label, hint, ...props }: TextFieldProps) {
  const { control } = useFormContext<ProfileFormValues>();
  const { field, fieldState } = useController({ control, name });
  return (
    <Field data-invalid={fieldState.invalid}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input
        id={name}
        {...field}
        aria-invalid={fieldState.invalid}
        aria-describedby={fieldState.error ? `${name}-error` : hint ? `${name}-hint` : undefined}
        {...props}
      />
      {hint && !fieldState.error && <FieldDescription id={`${name}-hint`}>{hint}</FieldDescription>}
      {fieldState.error && <FieldError id={`${name}-error`}>{fieldState.error.message}</FieldError>}
    </Field>
  );
}

type TagFieldProps = {
  name: "jobTitles" | "locations" | "industries" | "skills";
  label: string;
  hint?: string;
  placeholder?: string;
  suggestions?: string[];
};

export function TagField({ name, label, hint, ...props }: TagFieldProps) {
  const { control } = useFormContext<ProfileFormValues>();
  const { field, fieldState } = useController({ control, name });
  // Errors on a single entry arrive as an array; surface the first one.
  const error = fieldState.error;
  const message = error?.message ?? (Array.isArray(error) ? error.find(Boolean)?.message : undefined);
  return (
    <Field data-invalid={fieldState.invalid}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <TagInput
        id={name}
        value={field.value}
        onChange={field.onChange}
        onBlur={field.onBlur}
        invalid={fieldState.invalid}
        describedBy={message ? `${name}-error` : `${name}-hint`}
        {...props}
      />
      {message ? (
        <FieldError id={`${name}-error`}>{message}</FieldError>
      ) : (
        <FieldDescription id={`${name}-hint`}>{hint ?? "Press Enter after each one."}</FieldDescription>
      )}
    </Field>
  );
}

type ChoiceFieldProps = {
  name: "workModes" | "employmentTypes";
  label: string;
  options: readonly { value: string; label: string }[];
};

export function ChoiceField({ name, label, options }: ChoiceFieldProps) {
  const { control } = useFormContext<ProfileFormValues>();
  const { field, fieldState } = useController({ control, name });
  const selected: readonly string[] = field.value;
  return (
    <FieldSet>
      <FieldLegend variant="label">{label}</FieldLegend>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {options.map((option) => (
          <label key={option.value} className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={selected.includes(option.value)}
              onCheckedChange={(checked) =>
                field.onChange(
                  checked ? [...selected, option.value] : selected.filter((value) => value !== option.value),
                )
              }
              onBlur={field.onBlur}
            />
            {option.label}
          </label>
        ))}
      </div>
      {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
    </FieldSet>
  );
}
