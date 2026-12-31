"use client";

import { useActionState } from "react";
import { resetPassword } from "@/app/(auth)/actions";
import { AuthField, FormMessage, SubmitButton } from "./form-parts";

export function ResetPasswordForm() {
  const [state, action] = useActionState(resetPassword, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage message={state.message} />
      <AuthField
        name="password" label="New password (8 or more characters)" type="password"
        autoComplete="new-password" errors={state.fieldErrors?.password}
      />
      <AuthField
        name="confirmPassword" label="Repeat new password" type="password"
        autoComplete="new-password" errors={state.fieldErrors?.confirmPassword}
      />
      <SubmitButton>Save new password</SubmitButton>
    </form>
  );
}
