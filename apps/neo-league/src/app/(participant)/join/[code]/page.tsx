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
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <h1 className="font-bold text-2xl">Join a team</h1>
      <p className="text-sm">
        You were invited with the code {decodeURIComponent(code).toUpperCase()}.
      </p>
      <JoinLinkForm code={decodeURIComponent(code).toUpperCase()} />
    </div>
  );
}
