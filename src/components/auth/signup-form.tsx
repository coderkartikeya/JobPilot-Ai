"use client";

import { useActionState } from "react";
import { signup } from "@/app/(auth)/actions";
import { AuthField, FormMessage, SubmitButton } from "./form-parts";

export function SignupForm() {
  const [state, action] = useActionState(signup, {});
  if (state.success) return <FormMessage success message={state.message} />;
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage message={state.message} />
      <AuthField
        name="fullName" label="Full name" autoComplete="name"
        defaultValue={state.values?.fullName} errors={state.fieldErrors?.fullName}
      />
      <AuthField
        name="email" label="Email" type="email" autoComplete="email"
        defaultValue={state.values?.email} errors={state.fieldErrors?.email}
      />
      <AuthField
        name="password" label="Password (8 or more characters)" type="password" autoComplete="new-password"
        errors={state.fieldErrors?.password}
      />
      <SubmitButton>Create account</SubmitButton>
    </form>
  );
}
