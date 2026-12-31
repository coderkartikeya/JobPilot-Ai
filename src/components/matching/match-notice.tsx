"use client";

import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { refreshMatchesAction } from "@/services/matching/actions";
import type { MatchStatus } from "@/services/matching/queries";

const TEXT: Record<Exclude<MatchStatus["state"], "ready">, string> = {
  none: "Your jobs haven't been scored yet.",
  running: "Updating your scores. This page refreshes by itself.",
  outdated: "Your profile changed since these scores were worked out.",
  failed: "The last scoring run didn't finish.",
};

export function MatchNotice({ state }: { state: MatchStatus["state"] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    if (state !== "running") return;
    const timer = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(timer);
  }, [state, router]);

  if (state === "ready") return null;
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/50 px-4 py-3 text-sm">
      <p>{TEXT[state]}</p>
      {state !== "running" && (
        <Button
          size="sm" variant="outline" disabled={pending}
          onClick={() => startTransition(async () => {
            const result = await refreshMatchesAction();
            if (!result.ok) toast.error(result.message);
          })}
        >
          {pending ? "Starting…" : state === "none" ? "Score my jobs" : "Update scores"}
        </Button>
      )}
    </div>
  );
}
