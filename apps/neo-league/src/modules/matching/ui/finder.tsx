import { Badge } from '@ncthub/ui/badge';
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
import {
  cancelRequest,
  respondRequest,
  saveCard,
  sendRequest,
  setOpenness,
} from '../application/actions';

const BG: Record<string, string> = {
  tech: 'Tech',
  business: 'Business',
  design: 'Design',
  other: 'Other',
};

type Finder = Awaited<
  ReturnType<typeof import('../application/queries').getFinderData>
>;

interface Props {
  data: Finder;
  /** null = no team; otherwise the viewer's team and whether they are its captain. */
  team: {
    isCaptain: boolean;
    open: boolean;
    lookingFor: string | null;
    full: boolean;
  } | null;
}

/** R2 Team Finder: cards, open teams, requests and invites. */
export function FinderView({ data, team }: Props) {
  const requests = data.requests;
  return (
    <div className="flex flex-col gap-6">
      {requests.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Pending requests and invites</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {requests.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm"
                data-testid="request-row"
              >
                <div className="min-w-0 flex-1">
                  <p>
                    {r.direction === 'user_to_team' ? (
                      <>
                        <strong>{r.full_name}</strong> ({r.university} ·{' '}
                        {BG[r.background]}) asks to join{' '}
                        <strong>{r.team_name}</strong>
                      </>
                    ) : (
                      <>
                        <strong>{r.team_name}</strong> invites{' '}
                        <strong>{r.full_name}</strong>
                      </>
                    )}
                  </p>
                  {r.message ? (
                    <p className="text-muted-foreground">“{r.message}”</p>
                  ) : null}
                </div>
                {r.is_mine ? (
                  <ActionForm
                    action={cancelRequest}
                    submitLabel="Cancel"
                    variant="outline"
                    className="flex gap-2"
                  >
                    <input type="hidden" name="id" value={r.id} />
                  </ActionForm>
                ) : (
                  <div className="flex gap-2">
                    <ActionForm
                      action={respondRequest}
                      submitLabel="Accept"
                      className="flex gap-2"
                    >
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="accept" value="true" />
                    </ActionForm>
                    <ActionForm
                      action={respondRequest}
                      submitLabel="Decline"
                      variant="outline"
                      className="flex gap-2"
                    >
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="accept" value="false" />
                    </ActionForm>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {team === null ? (
        <Card>
          <CardHeader>
            <CardTitle>Your Team Finder card</CardTitle>
            <CardDescription>
              Others see your name, university, background and this intro. Never
              your email or student ID.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ActionForm action={saveCard} submitLabel="Save card">
              <Label htmlFor="intro">One-line intro (max 140 characters)</Label>
              <Input
                id="intro"
                name="intro"
                maxLength={140}
                defaultValue={data.card?.intro ?? ''}
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="published"
                  defaultChecked={data.card?.is_published ?? true}
                />{' '}
                Show my card in Team Finder
              </label>
            </ActionForm>
          </CardContent>
        </Card>
      ) : team.isCaptain ? (
        <Card>
          <CardHeader>
            <CardTitle>Open your team to new members</CardTitle>
            <CardDescription>
              Listed teams show their name, member count, members' backgrounds
              and what they are looking for — never the invite code or names.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ActionForm action={setOpenness} submitLabel="Save">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="open"
                  defaultChecked={team.open}
                  disabled={team.full}
                />{' '}
                Open to new members
                {team.full ? ' (team is full)' : ''}
              </label>
              <Label htmlFor="lookingFor">
                Who you are looking for (max 200 characters)
              </Label>
              <Input
                id="lookingFor"
                name="lookingFor"
                maxLength={200}
                defaultValue={team.lookingFor ?? ''}
              />
            </ActionForm>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-label="Teams looking for members"
          className="flex flex-col gap-3"
        >
          <h2 className="font-semibold text-lg">Teams looking for members</h2>
          {data.teams.length === 0 ? (
            <p className="text-muted-foreground text-sm">No open teams yet.</p>
          ) : null}
          {data.teams.map((t) => (
            <div
              key={t.team_id}
              className="flex flex-col gap-2 rounded-md border p-3"
              data-testid="finder-team"
            >
              <p className="font-medium">
                {t.name}{' '}
                <span className="text-muted-foreground text-sm">
                  · {t.member_count}/4
                </span>
              </p>
              <div className="flex flex-wrap gap-1">
                {t.backgrounds.map((b, i) => (
                  <Badge key={`${t.team_id}-${i}`} variant="secondary">
                    {BG[b]}
                  </Badge>
                ))}
              </div>
              {t.looking_for ? (
                <p className="text-sm">Looking for: {t.looking_for}</p>
              ) : null}
              {team === null ? (
                <ActionForm
                  action={sendRequest}
                  submitLabel="Ask to join"
                  variant="outline"
                  className="flex flex-col gap-2"
                >
                  <input type="hidden" name="teamId" value={t.team_id} />
                  <Input
                    name="message"
                    maxLength={280}
                    placeholder="Message to the captain (optional)"
                    aria-label="Message to the captain"
                  />
                </ActionForm>
              ) : null}
            </div>
          ))}
        </section>
        <section
          aria-label="People looking for a team"
          className="flex flex-col gap-3"
        >
          <h2 className="font-semibold text-lg">People looking for a team</h2>
          {data.people.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No published cards yet.
            </p>
          ) : null}
          {data.people.map((p) => (
            <div
              key={p.user_id}
              className="flex flex-col gap-1 rounded-md border p-3"
              data-testid="finder-person"
            >
              <p className="font-medium">{p.full_name}</p>
              <p className="text-muted-foreground text-sm">
                {p.university} · {BG[p.background]}
              </p>
              {p.intro ? <p className="text-sm">{p.intro}</p> : null}
              {team?.isCaptain && !team.full ? (
                <ActionForm
                  action={sendRequest}
                  submitLabel="Invite to my team"
                  variant="outline"
                  className="mt-1 flex flex-col gap-2"
                >
                  <input type="hidden" name="userId" value={p.user_id} />
                </ActionForm>
              ) : null}
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
