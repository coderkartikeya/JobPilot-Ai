import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { WeightsForm } from "@/components/matching/weights-form";
import { ProfileSettingsForm } from "@/components/profile/profile-settings-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/session";
import { getMatchSettings } from "@/services/matching/queries";
import { getProfile, listSkillNames } from "@/services/profile/profile-service";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const [user, profile, skillSuggestions, matching] = await Promise.all([requireUser(), getProfile(), listSkillNames(), getMatchSettings()]);
  return (
    <>
      <PageHeader title="Settings" description="Your profile, preferences and account." />
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle><h2>Account</h2></CardTitle>
            <CardDescription>You log in as {user.email}.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline"><Link href="/reset-password">Change password</Link></Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle><h2>Job sources</h2></CardTitle>
            <CardDescription>The companies whose job boards are checked for you.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline"><Link href="/dashboard/settings/sources">Manage job sources</Link></Button>
          </CardContent>
        </Card>
        <Card id="matching" className="scroll-mt-4">
          <CardHeader>
            <CardTitle><h2>Matching</h2></CardTitle>
            <CardDescription>
              How much each part counts towards a match score.{" "}
              {matching.semantic
                ? `Wording similarity is on, using ${matching.semantic}.`
                : "Wording similarity is off. To turn it on, set AI_PROVIDER in the server's environment file. Scores work without it."}
            </CardDescription>
          </CardHeader>
          <CardContent><WeightsForm weights={matching.weights} /></CardContent>
        </Card>
        <ProfileSettingsForm defaultValues={profile.values} skillSuggestions={skillSuggestions} />
      </div>
    </>
  );
}
