"use client";

import { Fragment, startTransition, useActionState } from "react";
import { useTranslations } from "next-intl";
import type { ActionState } from "@/actions/coffee";
import { Button } from "@/components/ui/button";

/**
 * Form bound to a server action: shows the translated error and a success note.
 * What was typed stays after a refusal and after saving; `clearOnDone` empties the fields once saved, for "add" forms.
 */
export function ActionForm({
  action,
  submitLabel,
  doneLabel,
  variant = "default",
  className,
  clearOnDone = false,
  children,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  submitLabel: string;
  doneLabel?: string;
  variant?: "default" | "outline" | "destructive";
  className?: string;
  clearOnDone?: boolean;
  children?: React.ReactNode;
}) {
  const t = useTranslations("errors");
  const [state, formAction, pending] = useActionState(
    async (prev: { result: ActionState; saved: number }, formData: FormData) => {
      const result = await action(prev.result, formData);
      return { result, saved: prev.saved + (result?.done ? 1 : 0) };
    },
    { result: undefined, saved: 0 },
  );
  const { result, saved } = state;

  // Dispatched by hand: a form's own `action` empties every field afterwards, also when the server refused.
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }
  return (
    <form onSubmit={onSubmit} className={className ?? "grid gap-3"}>
      <Fragment key={clearOnDone ? saved : 0}>{children}</Fragment>
      {result?.error ? (
        <p role="alert" className="text-sm text-destructive">
          {t(result.error)}
        </p>
      ) : null}
      {result?.done && doneLabel ? (
        <p role="status" className="text-sm text-muted-foreground">
          {doneLabel}
        </p>
      ) : null}
      <Button type="submit" size="lg" variant={variant} disabled={pending} aria-busy={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
