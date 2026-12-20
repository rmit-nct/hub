'use client';

import { Button } from '@ncthub/ui/button';
import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import Link from 'next/link';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Notice } from '@/shared/ui';
import {
  type AuthFormState,
  continueEmailLink,
  requestPasswordReset,
  resendConfirmationEmail,
  setNewPassword,
  signInWithCode,
  signInWithEmail,
  signUpWithEmail,
} from '../application/email-auth';
import { AUTH_COPY } from '../domain';

const INITIAL: AuthFormState = {
  status: 'idle',
  message: null,
  fieldErrors: {},
  email: '',
};

interface FieldProps {
  name: string;
  label: string;
  type: 'email' | 'password';
  autoComplete: string;
  error?: string;
  hint?: string;
  defaultValue?: string;
}

function Field({ name, label, error, hint, ...input }: FieldProps) {
  const id = `auth-${name}`;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        {...input}
      />
      {error ? (
        <p id={`${id}-note`} role="alert" className="text-destructive text-sm">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-note`} className="text-muted-foreground text-sm">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function FormMessage({ state }: { state: AuthFormState }) {
  if (!state.message || state.status === 'idle') return null;
  return (
    <Notice
      tone={state.status === 'error' ? 'danger' : 'info'}
      role={state.status === 'error' ? 'alert' : 'status'}
      data-testid="auth-message"
    >
      {state.message}
    </Notice>
  );
}

/** "Resend email" for an address that is waiting for its confirmation link. */
function ResendForm({ state }: { state: AuthFormState }) {
  const [resent, action, pending] = useActionState(
    resendConfirmationEmail,
    state
  );
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="email" value={state.email} />
      {resent !== state && resent.message ? (
        <p role="status" className="text-muted-foreground text-sm">
          {resent.message}
        </p>
      ) : null}
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? 'Sending…' : 'Resend email'}
      </Button>
    </form>
  );
}

/** R1.auth.email-sign-in */
export function EmailSignInForm() {
  const [state, action, pending] = useActionState(signInWithEmail, INITIAL);
  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-4" noValidate>
        <Field
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          defaultValue={state.email}
          error={state.fieldErrors.email}
        />
        <Field
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          error={state.fieldErrors.password}
        />
        <FormMessage state={state} />
        <Button type="submit" size="lg" variant="secondary" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      {state.status === 'not-confirmed' ? <ResendForm state={state} /> : null}
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <Link href="/sign-up" className="font-medium underline">
          Create an account
        </Link>
        <Link
          href="/forgot-password"
          className="text-muted-foreground underline"
        >
          Forgot password?
        </Link>
      </div>
    </div>
  );
}

/** R1.auth.email-sign-up */
export function SignUpForm() {
  const [state, action, pending] = useActionState(signUpWithEmail, INITIAL);
  if (state.status === 'check-inbox') {
    return (
      <div className="flex flex-col gap-4" data-testid="check-inbox">
        <Notice tone="success" title="Check your inbox" role="status">
          We sent a confirmation link to <strong>{state.email}</strong>. Open it
          and press Continue, then choose your password. The link expires after
          1 hour.
        </Notice>
        <ResendForm state={state} />
        <Link href="/sign-in" className="text-sm underline">
          Back to sign in
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        defaultValue={state.email}
        error={state.fieldErrors.email}
      />
      <FormMessage state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Sending…' : 'Create account'}
      </Button>
      <p className="text-muted-foreground text-sm">
        Already have an account?{' '}
        <Link href="/sign-in" className="font-medium text-foreground underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

/** R1.auth.password-reset: ask for the link. */
export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(
    requestPasswordReset,
    INITIAL
  );
  if (state.status === 'sent') {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="success" role="status" data-testid="reset-sent">
          {state.message}
        </Notice>
        <Link href="/sign-in" className="text-sm underline">
          Back to sign in
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        defaultValue={state.email}
        error={state.fieldErrors.email}
      />
      <FormMessage state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Sending…' : 'Send reset link'}
      </Button>
      <Link href="/sign-in" className="text-sm underline">
        Back to sign in
      </Link>
    </form>
  );
}

function ContinueButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending}>
      {pending ? 'Checking…' : 'Continue'}
    </Button>
  );
}

/**
 * The page an emailed link opens. Only pressing "Continue" uses the link,
 * so a mail scanner that opens it cannot use it up.
 */
export function ContinueLinkForm({
  tokenHash,
  type,
}: {
  tokenHash: string;
  type: string;
}) {
  return (
    <form action={continueEmailLink} className="flex flex-col gap-4">
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <ContinueButton />
    </form>
  );
}

/**
 * R1.auth.password-reset: choose the new password; R1.auth.email-sign-up:
 * choose the first one after confirming the address.
 */
export function NewPasswordForm({ first = false }: { first?: boolean }) {
  const [state, action, pending] = useActionState(setNewPassword, INITIAL);
  const label = first ? 'Password' : 'New password';
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field
        name="password"
        label={label}
        type="password"
        autoComplete="new-password"
        hint={AUTH_COPY.passwordRule}
        error={state.fieldErrors.password}
      />
      <Field
        name="confirmPassword"
        label={`${label} again`}
        type="password"
        autoComplete="new-password"
        error={state.fieldErrors.confirmPassword}
      />
      <FormMessage state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Saving…' : first ? 'Save password' : 'Save new password'}
      </Button>
    </form>
  );
}

/** R3.checkin.one-time-code: a code from an organiser on Hackathon Day. */
export function LoginCodeForm() {
  const [state, action, pending] = useActionState(signInWithCode, INITIAL);
  return (
    <details className="group text-sm">
      <summary className="cursor-pointer text-muted-foreground underline">
        Got a one-time code from an organiser?
      </summary>
      <form action={action} className="mt-3 flex flex-col gap-3" noValidate>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="auth-code">One-time code</Label>
          <Input
            id="auth-code"
            name="code"
            required
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="ABCD-EFGH"
            className="font-mono uppercase tracking-widest"
          />
        </div>
        <FormMessage state={state} />
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in with the code'}
        </Button>
      </form>
    </details>
  );
}
