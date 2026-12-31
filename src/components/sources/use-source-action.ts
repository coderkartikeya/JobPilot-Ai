"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { toast } from "sonner";
import type { SourceResult } from "@/services/jobs/source-actions";

/** Runs an action, shows its result, then refreshes for a while as syncs finish. */
export function useSourceAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);

  function run(action: () => Promise<SourceResult>, options?: { watch?: boolean; onSuccess?: () => void }) {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) return void toast.error(result.message);
      toast.success(result.message);
      options?.onSuccess?.();
      if (!options?.watch) return;
      let ticks = 0;
      clearInterval(timer.current);
      timer.current = setInterval(() => {
        router.refresh();
        if (++ticks >= 15) clearInterval(timer.current);
      }, 2000);
    });
  }
  return { run, pending };
}
