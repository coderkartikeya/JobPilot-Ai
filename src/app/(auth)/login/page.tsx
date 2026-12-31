import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthHeading } from "@/components/auth/form-parts";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { LoginForm } from "@/components/auth/login-form";
import { Skeleton } from "@/components/ui/skeleton";
import { safeNextPath } from "@/lib/auth/redirects";

export const metadata: Metadata = { title: "Log in" };

const NOTICES: Record<string, string> = {
  link: "That link has expired or was already used. Log in, or request a new one.",
  google: "Google sign-in didn't start. Try again or use your email.",
};

async function LoginContent({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { next, error } = await searchParams;
  const path = safeNextPath(next);
  return (
    <>
      <GoogleSignIn next={path} />
      <LoginForm next={path} notice={typeof error === "string" ? NOTICES[error] : undefined} />
    </>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <AuthHeading title="Log in">
        New here? <Link href="/signup" className="text-foreground underline underline-offset-4">Create an account</Link>
      </AuthHeading>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
