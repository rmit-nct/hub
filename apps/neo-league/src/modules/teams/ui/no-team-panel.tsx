import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import type { ReactNode } from 'react';
import { ActionForm } from '@/shared/ui';
import { createTeam, joinTeam } from '../application/actions';

function Choice({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm sm:p-6">
      <div>
        <h2 className="font-semibold text-lg">{title}</h2>
        <p className="text-muted-foreground text-sm">{description}</p>
      </div>
      {children}
    </section>
  );
}

export function NoTeamPanel() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Choice
        title="Create a team"
        description="You become the captain and get an invite code to share."
      >
        <ActionForm action={createTeam} submitLabel="Create team">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="team-name">Team name</Label>
            <Input id="team-name" name="name" required maxLength={40} />
            <p className="text-muted-foreground text-xs">3–40 characters.</p>
          </div>
        </ActionForm>
      </Choice>
      <Choice
        title="Join with a code"
        description="Ask your captain for the team's invite code."
      >
        <ActionForm action={joinTeam} submitLabel="Join team">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="team-code">Invite code</Label>
            <Input
              id="team-code"
              name="code"
              required
              placeholder="NEO-7KQ2M9XH"
              className="font-mono uppercase"
            />
          </div>
        </ActionForm>
      </Choice>
    </div>
  );
}
