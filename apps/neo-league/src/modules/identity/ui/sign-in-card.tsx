import { Button } from '@ncthub/ui/button';
import { TbBrandGoogle } from '@ncthub/ui/icons';
import { signInWithGoogle } from '../application/actions';
import { SIGN_IN_COPY } from '../domain';
import { Wordmark } from './platform-header';

/** R1.auth.google-only: the only way in is Google. */
export function SignInCard({ opensAt }: { opensAt: string | null }) {
  return (
    <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-[0_12px_32px_-16px_rgb(31_40_68/0.25)] sm:p-8">
      <Wordmark />
      <h1 className="mt-6 font-bold text-2xl tracking-tight">
        Sign in to NEO League
      </h1>
      <p className="mt-1 text-muted-foreground text-sm">{SIGN_IN_COPY.hint}</p>
      <form action={signInWithGoogle} className="mt-6">
        <Button type="submit" size="lg" className="w-full">
          <TbBrandGoogle aria-hidden />
          {SIGN_IN_COPY.button}
        </Button>
      </form>
      <p className="mt-4 text-muted-foreground text-sm leading-relaxed">
        {SIGN_IN_COPY.rmitNote}
      </p>
      {opensAt ? (
        <p className="mt-4 rounded-lg bg-secondary px-3 py-2 text-sm">
          Participant registration opens <strong>{opensAt}</strong>.
        </p>
      ) : null}
    </div>
  );
}
