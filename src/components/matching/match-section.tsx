"use client";

import { Button } from "@/components/ui/button";
import type { MatchReport as Report } from "@/services/matching/types";
import { MatchReport } from "./match-report";
import { useAnalysis } from "./use-analysis";

/** The job page's analysis. `saved` is null when there is none for the current profile and posting. */
export function MatchSection({ jobId, saved }: { jobId: string; saved: Report | null }) {
  const { report, error, pending, analyze } = useAnalysis(jobId);
  const shown = report ?? saved;
  return (
    <section aria-labelledby="match-heading" className="rounded-xl border p-4">
      <h2 id="match-heading" className="mb-3 text-sm font-medium">How you match</h2>
      {shown ? <MatchReport report={shown} /> : (
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>This job hasn&apos;t been compared with your current profile yet.</p>
          <Button size="sm" disabled={pending} onClick={analyze}>{pending ? "Analyzing…" : "Analyze"}</Button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    </section>
  );
}
