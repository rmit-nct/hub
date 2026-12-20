import { ActionForm } from '@/shared/ui';
import { joinTeam } from '../application/actions';

/** Invite link /join/[code] (R1.team.join-by-code). */
export function JoinLinkForm({ code }: { code: string }) {
  return (
    <ActionForm action={joinTeam} submitLabel={`Join team ${code}`}>
      <input type="hidden" name="code" value={code} />
    </ActionForm>
  );
}
