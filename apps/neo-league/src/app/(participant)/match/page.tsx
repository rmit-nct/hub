import type { Metadata } from 'next';
import { getSettings, requireParticipant } from '@/modules/identity';
import { MatchProposalCard, myProposal } from '@/modules/matching';
import { formatEventTime } from '@/shared/clock';

export const metadata: Metadata = { title: 'Matching' };

export default async function MatchPage() {
  await requireParticipant();
  const [settings, proposal] = await Promise.all([getSettings(), myProposal()]);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-bold text-2xl">Automatic matching</h1>
      {proposal ? (
        <MatchProposalCard
          proposal={proposal}
          acceptUntilText={formatEventTime(settings.match_accept_until_at)}
        />
      ) : (
        <p className="rounded-md border p-3 text-sm" role="status">
          Participants without a team when registration closes are matched into
          new teams. The proposals are published after{' '}
          {formatEventTime(settings.match_draft_at)}; you then have until{' '}
          {formatEventTime(settings.match_accept_until_at)} to accept.
        </p>
      )}
    </div>
  );
}
