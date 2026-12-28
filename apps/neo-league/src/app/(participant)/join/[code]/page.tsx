import type { Metadata } from 'next';
import { requireParticipant } from '@/modules/identity';
import { JoinLinkForm } from '@/modules/teams';

export const metadata: Metadata = { title: 'Join a team' };

export default async function JoinPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await requireParticipant();
  const { code } = await params;
  return (
    <div className="mx-auto flex max-w-md flex-col gap-5 rounded-xl border bg-card p-6 shadow-sm">
      <div className="flex flex-col gap-1">
        <h1 className="font-bold text-2xl tracking-tight">Join a team</h1>
        <p className="text-muted-foreground text-sm">
          You were invited with this code. Joining puts you in the team right
          away; you can leave again before registration closes.
        </p>
      </div>
      <p className="rounded-lg bg-secondary px-4 py-3 text-center font-bold font-mono text-primary text-xl tracking-wider">
        {decodeURIComponent(code).toUpperCase()}
      </p>
      <JoinLinkForm code={decodeURIComponent(code).toUpperCase()} />
    </div>
  );
}
