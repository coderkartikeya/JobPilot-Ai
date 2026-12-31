"use client";

import { useFormStatus } from "react-dom";
import type { ComponentProps, ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function AuthHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 space-y-1">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children && <p className="text-sm text-muted-foreground">{children}</p>}
    </div>
  );
}

type AuthFieldProps = ComponentProps<typeof Input> & { name: string; label: string; errors?: string[] };

export function AuthField({ name, label, errors, ...props }: AuthFieldProps) {
  const invalid = Boolean(errors?.length);
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input
        id={name}
        name={name}
        aria-invalid={invalid}
        aria-describedby={invalid ? `${name}-error` : undefined}
        {...props}
      />
      {invalid && <FieldError id={`${name}-error`}>{errors![0]}</FieldError>}
    </Field>
  );
}

export function SubmitButton({ children, ...props }: ComponentProps<typeof Button>) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" disabled={pending} aria-busy={pending} {...props}>
      {pending ? "Please wait…" : children}
    </Button>
  );
}

export function FormMessage({ message, success }: { message?: string; success?: boolean }) {
  if (!message) return null;
  return (
    <Alert variant={success ? "default" : "destructive"} role={success ? "status" : "alert"}>
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}
