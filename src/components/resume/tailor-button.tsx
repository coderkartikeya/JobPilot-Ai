"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { tailorResumeAction } from "@/services/resume/actions";

/** Opens the earlier copy for this job if nothing has changed; `fresh` makes a new one. */
export function TailorButton({ jobId, fresh = false }: { jobId: string; fresh?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = () => startTransition(async () => {
    const result = await tailorResumeAction(jobId, fresh).catch(() => ({ ok: false as const, message: "The server couldn't be reached. Please try again." }));
    if (result.ok) router.push(`/dashboard/resume/${result.id}`);
    else toast.error(result.message);
  });
  return (
    <Button type="button" size="sm" variant={fresh ? "outline" : "default"} disabled={pending} aria-busy={pending} onClick={run}>
      {pending ? "Tailoring, up to a minute…" : fresh ? "Tailor again" : "Tailor my resume"}
    </Button>
  );
}
