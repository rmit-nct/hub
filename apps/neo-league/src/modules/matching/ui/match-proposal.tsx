import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ncthub/ui/card';
import { ActionForm } from '@/shared/ui';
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
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your proposed team</CardTitle>
        <CardDescription>
          Answer by {acceptUntilText}. The team is created if 3 or more people
          accept.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="flex flex-col divide-y rounded-md border">
          {mates.map((m) => (
            <li key={m.full_name} className="p-3 text-sm">
              <strong>{m.full_name}</strong> · {m.university} ·{' '}
              {BG[m.background]}{' '}
              <span className="text-muted-foreground">({m.status})</span>
            </li>
          ))}
        </ul>
        {proposal.status === 'proposed' ? (
          <div className="flex flex-wrap items-start gap-4">
            <ActionForm action={respondProposal} submitLabel="Accept">
              <input type="hidden" name="id" value={proposal.proposal_id} />
              <input type="hidden" name="accept" value="true" />
              <label className="flex max-w-md items-start gap-2 text-sm">
                <input type="checkbox" name="commitment" className="mt-1" />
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
          <p className="text-sm" role="status">
            You have {proposal.status} this proposal.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
