"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { FormProvider } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { ProfileFormValues } from "@/lib/validation/profile";
import { saveProfileAction } from "@/services/profile/actions";
import { PROFILE_SECTIONS } from "./profile-sections";
import { useProfileForm } from "./use-profile-form";

type Props = { defaultValues: ProfileFormValues; skillSuggestions: string[] };

export function OnboardingWizard({ defaultValues, skillSuggestions }: Props) {
  const router = useRouter();
  const form = useProfileForm(defaultValues);
  const [step, setStep] = useState(0);
  const [saving, startSaving] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  // Move focus with the step so keyboard and screen reader users follow along.
  useEffect(() => {
    if (firstRender.current) firstRender.current = false;
    else heading.current?.focus();
  }, [step]);

  const section = PROFILE_SECTIONS[step]!;
  const isLast = step === PROFILE_SECTIONS.length - 1;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!(await form.trigger(section.fields, { shouldFocus: true }))) return;
    if (!isLast) return setStep(step + 1);
    startSaving(async () => {
      const result = await saveProfileAction(form.getValues());
      if (result.ok) router.replace("/dashboard");
      else toast.error(result.message);
    });
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate className="space-y-8">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Step {step + 1} of {PROFILE_SECTIONS.length}</p>
          <Progress value={((step + 1) / PROFILE_SECTIONS.length) * 100} aria-label="Setup progress" />
        </div>
        <div>
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">
            {section.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{section.description}</p>
        </div>
        <div key={section.id} className="space-y-6">{section.render({ skillSuggestions })}</div>
        <div className="flex justify-between border-t pt-6">
          <Button
            type="button" variant="ghost" onClick={() => setStep(step - 1)}
            disabled={saving} className={step === 0 ? "invisible" : undefined}
          >
            Back
          </Button>
          <Button type="submit" disabled={saving} aria-busy={saving}>
            {saving ? "Saving…" : isLast ? "Finish setup" : "Continue"}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
