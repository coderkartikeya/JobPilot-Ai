"use client";

import { useActionState } from "react";
import { forgotPassword } from "@/app/(auth)/actions";
import { AuthField, FormMessage, SubmitButton } from "./form-parts";

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPassword, {});
  if (state.success) return <FormMessage success message={state.message} />;
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage message={state.message} />
      <AuthField
        name="email" label="Email" type="email" autoComplete="email"
        defaultValue={state.values?.email} errors={state.fieldErrors?.email}
      />
      <SubmitButton>Send reset link</SubmitButton>
    </form>
  );
}
