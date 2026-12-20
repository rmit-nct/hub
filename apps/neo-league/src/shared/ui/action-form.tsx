'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@ncthub/ui/alert-dialog';
import { Button } from '@ncthub/ui/button';
import { Label } from '@ncthub/ui/label';
import { Textarea } from '@ncthub/ui/textarea';
import type React from 'react';
import {
  type ReactNode,
  startTransition,
  useActionState,
  useId,
  useRef,
  useState,
} from 'react';
import { type FormState, IDLE_FORM } from '@/shared/errors';

export interface ConfirmCopy {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  /** Optional single element (link/button) that closes the dialog, e.g. "Hand over captaincy instead". */
  alternative?: React.ReactElement;
}

/** Asks for the audit-log reason in the dialog instead of an inline field. */
export interface ReasonPrompt {
  title: string;
  body?: ReactNode;
  confirmLabel: string;
}

interface Props {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  submitLabel: string;
  children?: ReactNode;
  confirm?: ConfirmCopy;
  reason?: ReasonPrompt;
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost';
  size?: 'default' | 'sm';
  className?: string;
  /** Keeps the submit button disabled (e.g. until a file passed its checks). */
  disabled?: boolean;
  /** Called after the server action answered ok. */
  onDone?: () => void;
}

/** A form posting to a server action, with an optional confirmation dialog. */
export function ActionForm({
  action,
  submitLabel,
  children,
  confirm,
  reason,
  variant,
  size,
  className,
  disabled,
  onDone,
}: Props) {
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, form: FormData) => {
      const next = await action(prev, form);
      if (next.status === 'ok') {
        formRef.current?.reset();
        onDone?.();
      }
      return next;
    },
    IDLE_FORM
  );
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  const formId = useId();
  const dialog = confirm ?? reason;

  return (
    <form
      ref={formRef}
      id={formId}
      className={className ?? 'flex flex-col gap-3'}
      onSubmit={(e) => {
        // Dispatched by hand so a refused submission keeps what was typed
        // (a form action would clear the fields); cleared only on success.
        e.preventDefault();
        if (dialog && !confirmed.current) {
          setOpen(true);
          return;
        }
        confirmed.current = false;
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      {children}
      <div>
        <Button
          type="submit"
          variant={variant}
          size={size}
          disabled={pending || disabled}
        >
          {pending ? 'Working…' : submitLabel}
        </Button>
      </div>
      {state.message ? (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          className={
            state.status === 'error'
              ? 'text-destructive text-sm'
              : 'text-[var(--nl-success)] text-sm'
          }
        >
          {state.message}
        </p>
      ) : null}
      {dialog ? (
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
            <AlertDialogHeader>
              <AlertDialogTitle>{dialog.title}</AlertDialogTitle>
              {dialog.body ? (
                <AlertDialogDescription asChild>
                  <div className="space-y-2 text-sm">{dialog.body}</div>
                </AlertDialogDescription>
              ) : null}
            </AlertDialogHeader>
            {reason ? (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${formId}-reason`}>
                  Reason (kept in the audit log)
                </Label>
                <Textarea
                  id={`${formId}-reason`}
                  name="reason"
                  form={formId}
                  rows={2}
                  required
                />
              </div>
            ) : null}
            {confirm?.alternative ? (
              // A plain wrapper, not AlertDialogCancel: its button styles
              // force whitespace-nowrap and push a long link out of the dialog.
              <div
                className="min-w-0 text-sm"
                onClickCapture={() => setOpen(false)}
              >
                {confirm.alternative}
              </div>
            ) : null}
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className={
                  variant === 'destructive'
                    ? 'bg-destructive text-white hover:bg-destructive/90'
                    : undefined
                }
                onClick={(e) => {
                  const form = formRef.current;
                  if (reason && form && !form.checkValidity()) {
                    e.preventDefault();
                    form.reportValidity();
                    return;
                  }
                  confirmed.current = true;
                  form?.requestSubmit();
                }}
              >
                {dialog.confirmLabel}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </form>
  );
}
