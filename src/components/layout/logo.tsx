import { Navigation } from "lucide-react";

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Navigation className="size-4" aria-hidden />
      </span>
      <span className="truncate group-data-[collapsible=icon]:hidden">JobPilot AI</span>
    </span>
  );
}
