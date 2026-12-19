import { cn } from '@ncthub/utils/format';
import { ActionForm, Initials } from '@/shared/ui';
import { respondProposal } from '../application/actions';

const BG: Record<string, string> = {
  tech: 'Tech',
  business: 'Business',
  design: 'Design',
  other: 'Other',
};

interface Props {
  proposal: {
    proposal_id: string;
    status: string;
    accept_until: string;
    commitment_text: string;
    teammates: unknown;
  };
  acceptUntilText: string;
}

/** R2.match.accept-window */
export function MatchProposalCard({ proposal, acceptUntilText }: Props) {
  const mates =
    (proposal.teammates as {
      full_name: string;
      university: string;
      background: string;
      status: string;
    }[]) ?? [];
  const STATUS: Record<string, string> = {
    proposed: 'Waiting',
    accepted: 'Accepted',
    declined: 'Declined',
    expired: 'Expired',
  };
  return (
    <section className="flex flex-col gap-5 rounded-xl border bg-card p-5 shadow-sm sm:p-6">
      <div>
        <h2 className="font-semibold text-lg">Your proposed team</h2>
        <p className="text-muted-foreground text-sm">
          Answer by {acceptUntilText}. The team is created if 3 or more people
          accept.
        </p>
      </div>
      <ul className="flex flex-col divide-y rounded-lg border">
        {mates.map((m) => (
          <li key={m.full_name} className="flex items-center gap-3 px-4 py-3">
            <Initials name={m.full_name} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{m.full_name}</p>
              <p className="text-muted-foreground text-sm">
                {m.university} · {BG[m.background]}
              </p>
            </div>
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 font-semibold text-xs',
                m.status === 'accepted'
                  ? 'bg-[var(--nl-success-bg)] text-[var(--nl-success)]'
                  : 'bg-secondary text-muted-foreground'
              )}
            >
              {STATUS[m.status] ?? m.status}
            </span>
          </li>
        ))}
      </ul>
      {proposal.status === 'proposed' ? (
        <div className="flex flex-col gap-4 border-t pt-5">
          <ActionForm action={respondProposal} submitLabel="Accept">
            <input type="hidden" name="id" value={proposal.proposal_id} />
            <input type="hidden" name="accept" value="true" />
            <label className="flex items-start gap-3 rounded-lg border bg-secondary/60 p-3 text-sm leading-relaxed">
              <input
                type="checkbox"
                name="commitment"
                className="mt-0.5 size-4 shrink-0"
              />
              <span>{proposal.commitment_text}</span>
            </label>
          </ActionForm>
          <ActionForm
            action={respondProposal}
            submitLabel="Decline"
            variant="outline"
          >
            <input type="hidden" name="id" value={proposal.proposal_id} />
            <input type="hidden" name="accept" value="false" />
          </ActionForm>
        </div>
      ) : (
        <p className="rounded-lg bg-secondary px-4 py-3 text-sm" role="status">
          You have {proposal.status} this proposal.
        </p>
      )}
    </section>
  );
}
