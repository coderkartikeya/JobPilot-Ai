import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { timeAgo } from "@/lib/format";
import type { VersionSummary } from "@/services/resume/queries";

const SOURCES: Record<string, string> = { parsed: "From your file", manual: "Edited by you", ai_tailored: "Tailored with AI", rule_tailored: "Tailored" };

type Props = { title: string; description: string; versions: VersionSummary[]; now: number; currentId?: string };

export function VersionList({ title, description, versions, now, currentId }: Props) {
  if (versions.length === 0) return null;
  return (
    <Card>
      <CardHeader><CardTitle><h2>{title}</h2></CardTitle><CardDescription>{description}</CardDescription></CardHeader>
      <CardContent>
        <ul className="divide-y text-sm">
          {versions.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <Link className="font-medium underline-offset-4 hover:underline" href={`/dashboard/resume/${item.id}`}>{item.label ?? `Version ${item.version}`}</Link>
                <span className="text-muted-foreground"> · {SOURCES[item.source] ?? item.source} {timeAgo(item.created_at, now)}</span>
              </span>
              {item.id === currentId && <Badge variant="secondary">Current</Badge>}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
