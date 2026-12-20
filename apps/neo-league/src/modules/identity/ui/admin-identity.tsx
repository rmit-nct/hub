import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import { Textarea } from '@ncthub/ui/textarea';
import { ActionForm } from '@/shared/ui';
import { inviteStaff, updateSettings } from '../application/actions';

export function StaffInviteForm() {
  return (
    <ActionForm action={inviteStaff} submitLabel="Send invite">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="invite-email">Email</Label>
        <Input id="invite-email" name="email" type="email" required />
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 font-medium text-sm">Role</legend>
        <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 has-[:checked]:border-primary has-[:checked]:bg-secondary">
            <input
              type="radio"
              name="role"
              value="judge"
              defaultChecked
              className="size-4"
            />
            Judge
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 has-[:checked]:border-primary has-[:checked]:bg-secondary">
            <input type="radio" name="role" value="admin" className="size-4" />
            Admin
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 has-[:checked]:border-primary has-[:checked]:bg-secondary">
            <input
              type="radio"
              name="role"
              value="checkin"
              className="size-4"
            />
            Check-in staff
          </label>
        </div>
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="invite-reason">Reason (audit log)</Label>
        <Input id="invite-reason" name="reason" required />
      </div>
    </ActionForm>
  );
}

export function SettingsForm({
  maxTeams,
  universities,
}: {
  maxTeams: number;
  universities: string[];
}) {
  return (
    <ActionForm action={updateSettings} submitLabel="Save settings">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="max-teams">Team cap</Label>
        <Input
          id="max-teams"
          name="max_teams"
          type="number"
          min={1}
          defaultValue={maxTeams}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="universities">University list (one per line)</Label>
        <Textarea
          id="universities"
          name="universities"
          rows={6}
          defaultValue={universities.join('\n')}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="settings-reason">Reason (audit log)</Label>
        <Input id="settings-reason" name="reason" required />
      </div>
    </ActionForm>
  );
}
