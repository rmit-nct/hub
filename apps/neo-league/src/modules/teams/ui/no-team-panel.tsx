import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ncthub/ui/card';
import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import { ActionForm } from '@/shared/ui';
import { createTeam, joinTeam } from '../application/actions';

export function NoTeamPanel() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Create a team</CardTitle>
          <CardDescription>
            You become the captain and get an invite code.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={createTeam} submitLabel="Create team">
            <Label htmlFor="team-name">Team name (3–40 characters)</Label>
            <Input id="team-name" name="name" required maxLength={40} />
          </ActionForm>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Join with a code</CardTitle>
          <CardDescription>
            Ask your captain for the code, like NEO-7KQ2.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={joinTeam} submitLabel="Join team">
            <Label htmlFor="team-code">Invite code</Label>
            <Input id="team-code" name="code" required placeholder="NEO-7KQ2" />
          </ActionForm>
        </CardContent>
      </Card>
    </div>
  );
}
