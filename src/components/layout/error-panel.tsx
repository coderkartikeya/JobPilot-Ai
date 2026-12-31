"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export function ErrorPanel({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold tracking-tight">This page didn&apos;t load</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Try again. If it keeps happening, check that the database is running.
        {error.digest && <span className="mt-2 block font-mono text-xs">Reference: {error.digest}</span>}
      </p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
