'use client';

import { Button } from '@ncthub/ui/button';

/** Shown when a page cannot be built, for example while the site is very busy. */
export default function ErrorPage({
  unstable_retry: retry,
}: {
  unstable_retry: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="font-bold text-2xl">This page did not load</h1>
      <p className="text-muted-foreground">
        The site may be busy. Wait a few seconds and try again. If you were
        sending something, check whether it arrived.
      </p>
      <Button onClick={retry}>Try again</Button>
    </main>
  );
}
