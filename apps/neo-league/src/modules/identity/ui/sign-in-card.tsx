import { Button } from '@ncthub/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ncthub/ui/card';
import { signInWithGoogle } from '../application/actions';
import { SIGN_IN_COPY } from '../domain';

/** R1.auth.google-only: the only way in is Google. */
export function SignInCard({ opensAt }: { opensAt: string | null }) {
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Sign in to NEO League</CardTitle>
        <CardDescription>{SIGN_IN_COPY.hint}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form action={signInWithGoogle}>
          <Button type="submit" className="w-full">
            {SIGN_IN_COPY.button}
          </Button>
        </form>
        <p className="text-muted-foreground text-sm">{SIGN_IN_COPY.rmitNote}</p>
        {opensAt ? (
          <p className="text-sm">
            Participant registration opens <strong>{opensAt}</strong>.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
