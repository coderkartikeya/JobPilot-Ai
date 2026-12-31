"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login } from "@/app/(auth)/actions";
import { AuthField, FormMessage, SubmitButton } from "./form-parts";

export function LoginForm({ next, notice }: { next: string; notice?: string }) {
  const [state, action] = useActionState(login, { message: notice });
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage message={state.message} />
      <input type="hidden" name="next" value={next} />
      <AuthField
        name="email" label="Email" type="email" autoComplete="email"
        defaultValue={state.values?.email} errors={state.fieldErrors?.email}
      />
      <AuthField
        name="password" label="Password" type="password" autoComplete="current-password"
        errors={state.fieldErrors?.password}
      />
      <SubmitButton>Log in</SubmitButton>
      <p className="text-center text-sm">
        <Link href="/forgot-password" className="text-muted-foreground underline-offset-4 hover:underline">
          Forgot your password?
        </Link>
      </p>
    </form>
  );
}
