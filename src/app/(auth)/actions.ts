"use server";

import type { AuthError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { z } from "zod";
import { siteUrl } from "@/config/env";
import { safeNextPath } from "@/lib/auth/redirects";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema, loginSchema, resetPasswordSchema, signupSchema,
} from "@/lib/validation/auth";

export type AuthState = {
  message?: string;
  success?: boolean;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Echoed back because React resets uncontrolled forms after an action. Never passwords. */
  values?: { email?: string; fullName?: string };
};

const callbackUrl = (next: string) => `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`;

function describe(error: AuthError): string {
  switch (error.code) {
    case "invalid_credentials":
      return "That email and password don't match.";
    case "email_not_confirmed":
      return "Confirm your email first. Check your inbox for the link.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Wait a minute and try again.";
    case "weak_password":
      return "Choose a stronger password.";
    case "same_password":
      return "Choose a password you haven't used here before.";
    case "signup_disabled":
      return "New sign-ups are turned off.";
    default:
      console.error("Auth error", error.code, error.status, error.message);
      return "Something went wrong. Please try again.";
  }
}

function parse<T extends z.ZodType>(schema: T, formData: FormData) {
  const raw = Object.fromEntries(formData);
  const result = schema.safeParse(raw);
  const echo = {
    email: typeof raw.email === "string" ? raw.email : undefined,
    fullName: typeof raw.fullName === "string" ? raw.fullName : undefined,
  };
  return result.success
    ? { data: result.data, echo }
    : {
        failure: {
          fieldErrors: z.flattenError(result.error).fieldErrors as AuthState["fieldErrors"],
          values: echo,
        } satisfies AuthState,
      };
}

export async function login(_: AuthState, formData: FormData): Promise<AuthState> {
  const { data, echo, failure } = parse(loginSchema, formData);
  if (!data) return failure;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(data);
  if (error) return { message: describe(error), values: echo };
  redirect(safeNextPath(formData.get("next")));
}

export async function signup(_: AuthState, formData: FormData): Promise<AuthState> {
  const { data, echo, failure } = parse(signupSchema, formData);
  if (!data) return failure;
  const supabase = await createClient();
  const { data: result, error } = await supabase.auth.signUp({
    email: data.email,
    password: data.password,
    options: { data: { full_name: data.fullName }, emailRedirectTo: callbackUrl("/onboarding") },
  });
  if (error && error.code !== "user_already_exists") return { message: describe(error), values: echo };
  if (result.session) redirect("/onboarding");
  // Same reply for a registered address, so sign-up can't be used to probe for accounts.
  return { success: true, message: `We sent a confirmation link to ${data.email}.` };
}

export async function forgotPassword(_: AuthState, formData: FormData): Promise<AuthState> {
  const { data, echo, failure } = parse(forgotPasswordSchema, formData);
  if (!data) return failure;
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(data.email, {
    redirectTo: callbackUrl("/reset-password"),
  });
  if (error) return { message: describe(error), values: echo };
  return { success: true, message: `If ${data.email} has an account, a reset link is on its way.` };
}

export async function resetPassword(_: AuthState, formData: FormData): Promise<AuthState> {
  const { data, failure } = parse(resetPasswordSchema, formData);
  if (!data) return failure;
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: data.password });
  if (error) return { message: describe(error) };
  // Whoever knew the old password loses access.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/dashboard");
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(safeNextPath(formData.get("next"))) },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
