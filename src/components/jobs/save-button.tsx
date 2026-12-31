"use client";

import { Bookmark } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setJobSaved } from "@/services/jobs/actions";

export function SaveButton({ jobId, saved, title }: { jobId: string; saved: boolean; title: string }) {
  const [optimistic, setOptimistic] = useOptimistic(saved);
  const [, startTransition] = useTransition();
  return (
    <Button
      type="button" variant="outline" size="sm" aria-pressed={optimistic}
      aria-label={optimistic ? `Remove ${title} from saved jobs` : `Save ${title}`}
      onClick={() =>
        startTransition(async () => {
          setOptimistic(!optimistic);
          if (!(await setJobSaved(jobId, !optimistic)).ok) toast.error("That didn't save. Please try again.");
        })
      }
    >
      <Bookmark className={optimistic ? "fill-current" : undefined} />
      {optimistic ? "Saved" : "Save"}
    </Button>
  );
}
