import { Button } from '@ncthub/ui/button';
import { TbBrandGoogle } from '@ncthub/ui/icons';
import type { ReactNode } from 'react';
import { Notice } from '@/shared/ui';
import { signInWithGoogle } from '../application/actions';
import { AUTH_COPY, SIGN_IN_COPY } from '../domain';
import { EmailSignInForm, LoginCodeForm } from './email-auth-forms';
import { Wordmark } from './platform-header';

/** The card every sign-in, sign-up and password page sits in. */
export function AuthCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-[0_12px_32px_-16px_rgb(31_40_68/0.25)] sm:p-8">
      <Wordmark />
      <h1 className="mt-6 font-bold text-2xl tracking-tight">{title}</h1>
      {description ? (
        <p className="mt-1 text-muted-foreground text-sm">{description}</p>
      ) : null}
      <div className="mt-6">{children}</div>
    </div>
  );
}

/** R1.auth.sign-in-options: Google first, then email and password. */
export function SignInCard({
  opensAt,
  linkError = false,
}: {
  opensAt: string | null;
  linkError?: boolean;
}) {
  return (
    <AuthCard title="Sign in to NEO League" description={SIGN_IN_COPY.hint}>
      {linkError ? (
        <Notice tone="danger" role="alert" className="mb-4">
          {AUTH_COPY.linkInvalid}
        </Notice>
      ) : null}
      <form action={signInWithGoogle}>
        <Button type="submit" size="lg" className="w-full">
          <TbBrandGoogle aria-hidden />
          {SIGN_IN_COPY.button}
        </Button>
      </form>
      <p className="mt-3 text-muted-foreground text-sm leading-relaxed">
        {SIGN_IN_COPY.rmitNote}
      </p>
      <div className="my-6 flex items-center gap-3 text-muted-foreground text-xs uppercase tracking-wide">
        <span className="h-px flex-1 bg-border" />
        or with email
        <span className="h-px flex-1 bg-border" />
      </div>
      <EmailSignInForm />
      <div className="mt-6 border-t pt-4">
        <LoginCodeForm />
      </div>
      {opensAt ? (
        <p className="mt-6 rounded-lg bg-secondary px-3 py-2 text-sm">
          Participant registration opens <strong>{opensAt}</strong>.
        </p>
      ) : null}
    </AuthCard>
  );
}
