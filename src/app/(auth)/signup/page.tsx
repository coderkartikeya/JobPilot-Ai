import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthHeading } from "@/components/auth/form-parts";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = { title: "Create an account" };

export default function SignupPage() {
  return (
    <>
      <AuthHeading title="Create an account">
        Already have one? <Link href="/login" className="text-foreground underline underline-offset-4">Log in</Link>
      </AuthHeading>
      <Suspense><GoogleSignIn next="/onboarding" /></Suspense>
      <SignupForm />
    </>
  );
}
