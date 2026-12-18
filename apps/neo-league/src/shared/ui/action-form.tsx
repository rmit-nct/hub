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
import type React from 'react';
import { type ReactNode, useActionState, useRef, useState } from 'react';
import { type FormState, IDLE_FORM } from '@/shared/errors';

export interface ConfirmCopy {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  /** Optional single element (link/button) that closes the dialog, e.g. "Hand over captaincy instead". */
  alternative?: React.ReactElement;
}

interface Props {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  submitLabel: string;
  children?: ReactNode;
  confirm?: ConfirmCopy;
  variant?: 'default' | 'destructive' | 'outline' | 'secondary';
  className?: string;
}

/** A form posting to a server action, with an optional confirmation dialog. */
export function ActionForm({
  action,
  submitLabel,
  children,
  confirm,
  variant,
  className,
}: Props) {
  const [state, formAction, pending] = useActionState(action, IDLE_FORM);
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);

  return (
    <form
      ref={formRef}
      action={formAction}
      className={className ?? 'flex flex-col gap-3'}
      onSubmit={(e) => {
        if (confirm && !confirmed.current) {
          e.preventDefault();
          setOpen(true);
        }
        confirmed.current = false;
      }}
    >
      {children}
      <div>
        <Button type="submit" variant={variant} disabled={pending}>
          {pending ? 'Working…' : submitLabel}
        </Button>
      </div>
      {state.message ? (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          className={
            state.status === 'error'
              ? 'text-destructive text-sm'
              : 'text-emerald-700 text-sm dark:text-emerald-400'
          }
        >
          {state.message}
        </p>
      ) : null}
      {confirm ? (
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
            <AlertDialogHeader>
              <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-2 text-sm">{confirm.body}</div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            {confirm.alternative ? (
              <AlertDialogCancel asChild>
                {confirm.alternative}
              </AlertDialogCancel>
            ) : null}
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  confirmed.current = true;
                  formRef.current?.requestSubmit();
                }}
              >
                {confirm.confirmLabel}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </form>
  );
}
