"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deleteManualJob } from "@/services/jobs/actions";

export function DeleteJobButton({ jobId }: { jobId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  if (!confirming) return <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(true)}>Delete</Button>;
  return (
    <>
      <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => startTransition(() => deleteManualJob(jobId))}>
        {pending ? "Deleting…" : "Delete this job"}
      </Button>
      <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>Cancel</Button>
    </>
  );
}
