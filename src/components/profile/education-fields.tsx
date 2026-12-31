"use client";

import { Plus, Trash2 } from "lucide-react";
import { useFieldArray, useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import type { ProfileFormValues } from "@/lib/validation/profile";
import { TextField } from "./form-fields";

const EMPTY = { institution: "", degree: "", fieldOfStudy: "", graduationYear: "" };

export function EducationFields() {
  const { control } = useFormContext<ProfileFormValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "education" });
  return (
    <div className="space-y-4">
      {fields.length === 0 && (
        <p className="text-sm text-muted-foreground">No education added. You can skip this and add it later.</p>
      )}
      {fields.map((field, index) => (
        <fieldset key={field.id} className="space-y-4 rounded-lg border p-4">
          <legend className="sr-only">Education {index + 1}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name={`education.${index}.institution`} label="Institution" />
            <TextField name={`education.${index}.degree`} label="Degree" placeholder="e.g. B.Tech" />
            <TextField name={`education.${index}.fieldOfStudy`} label="Field of study (optional)" />
            <TextField
              name={`education.${index}.graduationYear`} label="Graduation year (optional)" inputMode="numeric"
            />
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => remove(index)}>
            <Trash2 /> Remove
          </Button>
        </fieldset>
      ))}
      {fields.length < 10 && (
        <Button type="button" variant="outline" size="sm" onClick={() => append(EMPTY)}>
          <Plus /> Add education
        </Button>
      )}
    </div>
  );
}
