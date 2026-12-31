import type { Metadata } from "next";
import Link from "next/link";
import { ProfileStatusCard } from "@/components/dashboard/profile-status-card";
import { SearchTargetCard } from "@/components/dashboard/search-target-card";
import { SkillsCard } from "@/components/dashboard/skills-card";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { countActiveJobs } from "@/services/jobs/discovery/job-queries";
import { isAdmin } from "@/services/jobs/source-queries";
import { getProfile } from "@/services/profile/profile-service";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage() {
  const [{ values, recognizedSkills }, jobCount, canManage] = await Promise.all([getProfile(), countActiveJobs(), isAdmin()]);
  return (
    <>
      <PageHeader
        title={`Welcome, ${values.fullName.split(/\s+/)[0]}`}
        description="What JobPilot knows about you and the roles you want."
        action={<Button asChild variant="outline"><Link href="/dashboard/settings">Edit profile</Link></Button>}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>{jobCount.toLocaleString("en-US")} open jobs</CardTitle>
            <CardDescription>
              {jobCount > 0 ? "Collected from company job boards." : canManage ? "Add companies to start collecting openings." : "Openings will appear here once the owner of this site adds companies."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              {jobCount > 0 ? <Link href="/dashboard/jobs">Discover jobs</Link> : canManage ? <Link href="/dashboard/settings/sources">Add job sources</Link> : <Link href="/dashboard/jobs/new">Add a job yourself</Link>}
            </Button>
          </CardContent>
        </Card>
        <ProfileStatusCard profile={values} />
        <SearchTargetCard profile={values} />
        <SkillsCard skills={values.skills} recognized={recognizedSkills} />
      </div>
    </>
  );
}
