"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { addSourceAction, addStarterSourcesAction, syncSourcesAction } from "@/services/jobs/source-actions";
import { useSourceAction } from "./use-source-action";

export function AddSourceForm() {
  const { run, pending } = useSourceAction();
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  return (
    <form
      className="grid gap-4 sm:grid-cols-[2fr_1fr_auto] sm:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => addSourceAction(url, name), { watch: true, onSuccess: () => { setUrl(""); setName(""); } });
      }}
    >
      <Field>
        <FieldLabel htmlFor="board-url">Job board link</FieldLabel>
        <Input id="board-url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://jobs.lever.co/company" />
      </Field>
      <Field>
        <FieldLabel htmlFor="board-name">Company name</FieldLabel>
        <Input id="board-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Button type="submit" disabled={pending}>{pending ? "Checking…" : "Add"}</Button>
    </form>
  );
}

export function StarterButton() {
  const { run, pending } = useSourceAction();
  return <Button disabled={pending} onClick={() => run(addStarterSourcesAction, { watch: true })}>Add 20 starter companies</Button>;
}

export function SyncAllButton() {
  const { run, pending } = useSourceAction();
  return <Button variant="outline" disabled={pending} onClick={() => run(() => syncSourcesAction(), { watch: true })}>Sync all</Button>;
}
