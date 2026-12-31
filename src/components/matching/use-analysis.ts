"use client";

import { useState, useTransition } from "react";
import { analyzeJobAction } from "@/services/matching/actions";
import type { MatchReport } from "@/services/matching/types";

export function useAnalysis(jobId: string) {
  const [report, setReport] = useState<MatchReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  function analyze() {
    setError(null);
    startTransition(async () => {
      const result = await analyzeJobAction(jobId).catch(() => ({ ok: false as const, message: "The server couldn't be reached. Please try again." }));
      if (result.ok) setReport(result.report);
      else setError(result.message);
    });
  }
  return { report, error, pending, analyze };
}
