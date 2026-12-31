import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthHeading } from "@/components/auth/form-parts";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Choose a new password" };

async function ResetContent() {
  await requireUser();
  return <ResetPasswordForm />;
}

export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeading title="Choose a new password">You&apos;ll be logged out on your other devices.</AuthHeading>
      <Suspense fallback={<Skeleton className="h-52 w-full" />}><ResetContent /></Suspense>
    </>
  );
}
