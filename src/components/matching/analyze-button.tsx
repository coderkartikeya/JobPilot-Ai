"use client";

import { ScanSearch } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { MatchReport } from "./match-report";
import { useAnalysis } from "./use-analysis";

/** Recalculates on every open, so the result always reflects the current profile and posting. */
export function AnalyzeButton({ jobId, title, company }: { jobId: string; title: string; company: string }) {
  const [open, setOpen] = useState(false);
  const { report, error, pending, analyze } = useAnalysis(jobId);
  return (
    <>
      <Button type="button" variant="outline" size="sm" aria-label={`Analyze ${title}`} onClick={() => { setOpen(true); analyze(); }}>
        <ScanSearch /> Analyze
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="pr-8">{title}</SheetTitle>
            <SheetDescription>{company}</SheetDescription>
          </SheetHeader>
          <div className="p-4 pt-0">
            {error ? (
              <div role="alert" className="space-y-3 text-sm"><p>{error}</p><Button size="sm" variant="outline" onClick={analyze}>Try again</Button></div>
            ) : pending || !report ? (
              <div className="space-y-4" aria-busy="true" aria-label="Analyzing"><Skeleton className="h-10 w-28" /><Skeleton className="h-48 w-full" /></div>
            ) : (
              <MatchReport report={report} />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
