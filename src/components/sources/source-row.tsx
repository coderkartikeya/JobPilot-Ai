"use client";

import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { SOURCE_LABELS, timeAgo } from "@/lib/format";
import { setSourceEnabledAction, syncSourcesAction } from "@/services/jobs/source-actions";
import type { SourceRow as Source } from "@/services/jobs/source-queries";
import { useSourceAction } from "./use-source-action";

export function SourceRow({ source, now, canManage }: { source: Source; now: number; canManage: boolean }) {
  const { run, pending } = useSourceAction();
  const status = source.running ? "Syncing now" : source.last_synced_at ? `Synced ${timeAgo(source.last_synced_at, now)}` : "Not synced yet";
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1 basis-60">
        <p className="text-sm font-medium">{source.name}</p>
        <p className="text-xs text-muted-foreground">
          {SOURCE_LABELS[source.kind]} · {source.activeJobs.toLocaleString("en-US")} open · {status}
        </p>
        {source.last_error && <p className="mt-1 line-clamp-2 text-xs break-words text-destructive">{source.last_error}</p>}
      </div>
      {canManage && (
        <div className="flex items-center gap-3">
          <Button
            type="button" size="sm" variant="ghost" disabled={pending || !source.enabled || source.running}
            aria-label={`Sync ${source.name}`} onClick={() => run(() => syncSourcesAction(source.id), { watch: true })}
          >
            <RefreshCw className={source.running ? "animate-spin" : undefined} /> Sync
          </Button>
          <Switch
            checked={source.enabled} disabled={pending} aria-label={`Keep ${source.name} in sync`}
            onCheckedChange={(enabled) => run(() => setSourceEnabledAction(source.id, enabled))}
          />
        </div>
      )}
    </li>
  );
}
