"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Props = { label: string; confirm: string; action: () => Promise<{ message: string } | void> };

export function DeleteButton({ label, confirm, action }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  if (!confirming) return <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(true)}>{label}</Button>;
  const run = () => startTransition(async () => {
    const result = await action();
    if (result) toast.error(result.message);
  });
  return (
    <span className="inline-flex flex-wrap gap-2">
      <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={run}>{pending ? "Deleting…" : confirm}</Button>
      <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>Cancel</Button>
    </span>
  );
}
