"use client";

import { useTransition } from "react";
import { FormProvider } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ProfileFormValues } from "@/lib/validation/profile";
import { saveProfileAction } from "@/services/profile/actions";
import { PROFILE_SECTIONS } from "./profile-sections";
import { useProfileForm } from "./use-profile-form";

type Props = { defaultValues: ProfileFormValues; skillSuggestions: string[] };

export function ProfileSettingsForm({ defaultValues, skillSuggestions }: Props) {
  const form = useProfileForm(defaultValues);
  const [saving, startSaving] = useTransition();
  const { isDirty } = form.formState;

  const onSubmit = form.handleSubmit(
    () => {
      const values = form.getValues();
      startSaving(async () => {
        const result = await saveProfileAction(values);
        if (!result.ok) return void toast.error(result.message);
        form.reset(values);
        toast.success("Changes saved");
      });
    },
    () => void toast.error("Fix the highlighted fields first"),
  );

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {PROFILE_SECTIONS.map((section) => (
          <Card key={section.id}>
            <CardHeader>
              <CardTitle><h2>{section.title}</h2></CardTitle>
              <CardDescription>{section.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">{section.render({ skillSuggestions })}</CardContent>
          </Card>
        ))}
        <div className="sticky bottom-0 flex items-center justify-end gap-3 border-t bg-background py-4">
          {isDirty && <p className="text-sm text-muted-foreground">Unsaved changes</p>}
          <Button type="submit" disabled={saving || !isDirty} aria-busy={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
