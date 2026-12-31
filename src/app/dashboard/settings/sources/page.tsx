import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { AddSourceForm, StarterButton, SyncAllButton } from "@/components/sources/add-source-form";
import { SourceRow } from "@/components/sources/source-row";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isAdmin, listSources } from "@/services/jobs/source-queries";

export const metadata: Metadata = { title: "Job sources" };

const UNAVAILABLE = [
  { name: "LinkedIn", reason: "Job search access is limited to approved LinkedIn partners, and its terms don't allow scraping." },
  { name: "Indeed", reason: "There is no open job search API, and its terms don't allow scraping." },
];

export default async function SourcesPage() {
  const [{ sources, now }, canManage] = await Promise.all([listSources(), isAdmin()]);
  return (
    <>
      <PageHeader
        title="Job sources"
        description="Public job boards that are checked for new openings every six hours."
        action={canManage && sources.length > 0 && <SyncAllButton />}
      />
      <div className="space-y-4">
        {canManage && (
          <Card>
            <CardHeader>
              <CardTitle><h2>Add a company</h2></CardTitle>
              <CardDescription>
                Works with Greenhouse, Lever and Ashby. To find the link, open a job on the company&apos;s careers page and look at the address.
              </CardDescription>
            </CardHeader>
            <CardContent><AddSourceForm /></CardContent>
          </Card>
        )}
        {sources.length === 0 ? (
          <EmptyState title="No sources yet" action={canManage && <StarterButton />}>
            {canManage ? "Add a company above, or start with a set of engineering employers." : "The owner of this installation hasn't added any."}
          </EmptyState>
        ) : (
          <Card>
            <CardHeader><CardTitle><h2>{sources.length} companies</h2></CardTitle></CardHeader>
            <CardContent>
              <ul className="divide-y">{sources.map((s) => <SourceRow key={s.id} source={s} now={now} canManage={canManage} />)}</ul>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle><h2>Not available</h2></CardTitle>
            <CardDescription>
              You can still <Link href="/dashboard/jobs/new" className="underline underline-offset-4">add a job from these sites yourself</Link>.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 text-sm">
              {UNAVAILABLE.map((item) => (
                <li key={item.name}>
                  <span className="font-medium">{item.name}</span> <Badge variant="outline">Needs partner access</Badge>
                  <p className="mt-1 text-muted-foreground">{item.reason}</p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
