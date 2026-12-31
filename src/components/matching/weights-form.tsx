"use client";

import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { weightsSchema, type WeightValues } from "@/lib/validation/matching";
import { saveWeightsAction } from "@/services/matching/actions";
import { PART_KEYS, PART_LABELS, type PartKey, type Weights } from "@/services/matching/types";

const HINTS: Record<PartKey, string> = {
  skills: "Required skills count four times as much as nice-to-have ones.",
  experience: "Your years against what the posting asks for.",
  responsibilities: "How close the job is to the titles you want.",
  projects: "How many of the job's skills your resume's projects show.",
  location: "Place, work mode, job type and pay.",
};
const toStrings = (weights: Weights) => Object.fromEntries(PART_KEYS.map((key) => [key, String(weights[key])])) as WeightValues;

export function WeightsForm({ weights }: { weights: Weights }) {
  const [values, setValues] = useState(() => toStrings(weights));
  const [saved, setSaved] = useState(values);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const total = PART_KEYS.reduce((sum, key) => sum + (Number(values[key]) || 0), 0);
  const dirty = PART_KEYS.some((key) => values[key] !== saved[key]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = weightsSchema.safeParse(values);
    if (!parsed.success) return setError(parsed.error.issues[0]!.message);
    setError(null);
    startSaving(async () => {
      const result = await saveWeightsAction(values);
      if (!result.ok) return void toast.error(result.message);
      setSaved(values);
      toast.success("Weights saved. Your scores are being updated.");
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        {PART_KEYS.map((key) => (
          <Field key={key}>
            <FieldLabel htmlFor={`weight-${key}`}>{PART_LABELS[key]} (%)</FieldLabel>
            <Input
              id={`weight-${key}`} inputMode="numeric" value={values[key]} aria-describedby={`weight-${key}-hint`}
              onChange={(event) => setValues({ ...values, [key]: event.target.value })}
            />
            <FieldDescription id={`weight-${key}-hint`}>{HINTS[key]}</FieldDescription>
          </Field>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        When a posting leaves something out, that part isn&apos;t counted and its weight is shared among the others.
      </p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex items-center justify-end gap-3">
        <p className="text-sm text-muted-foreground" role="status">Total {total}%</p>
        <Button type="submit" disabled={saving || !dirty} aria-busy={saving}>{saving ? "Saving…" : "Save weights"}</Button>
      </div>
    </form>
  );
}
