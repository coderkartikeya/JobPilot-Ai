import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { logout } from "@/app/(auth)/actions";
import { Logo } from "@/components/layout/logo";
import { OnboardingWizard } from "@/components/profile/onboarding-wizard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getProfile, listSkillNames } from "@/services/profile/profile-service";

export const metadata: Metadata = { title: "Set up your profile" };

async function OnboardingContent() {
  const [profile, skillSuggestions] = await Promise.all([getProfile(), listSkillNames()]);
  if (profile.onboarded) redirect("/dashboard");
  return <OnboardingWizard defaultValues={profile.values} skillSuggestions={skillSuggestions} />;
}

export default function OnboardingPage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex h-14 items-center justify-between px-4 md:px-6">
        <Logo />
        <form action={logout}><Button type="submit" variant="ghost" size="sm">Log out</Button></form>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
        <Suspense fallback={<Skeleton className="h-96 w-full" />}><OnboardingContent /></Suspense>
      </main>
    </div>
  );
}
