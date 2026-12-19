import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import type { ReactNode } from 'react';
import { ActionForm, Initials } from '@/shared/ui';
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

function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm sm:p-6">
      <div>
        <h2 className="font-semibold text-lg">{title}</h2>
        {description ? (
          <p className="text-muted-foreground text-sm">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-secondary px-2 py-0.5 font-medium text-secondary-foreground text-xs">
      {children}
    </span>
  );
}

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
        <Panel title="Pending requests and invites">
          <div className="flex flex-col gap-3">
            {requests.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center gap-3 rounded-lg border bg-secondary/40 p-3 text-sm"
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
                    size="sm"
                    className="flex gap-2"
                  >
                    <input type="hidden" name="id" value={r.id} />
                  </ActionForm>
                ) : (
                  <div className="flex gap-2">
                    <ActionForm
                      action={respondRequest}
                      submitLabel="Accept"
                      size="sm"
                      className="flex gap-2"
                    >
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="accept" value="true" />
                    </ActionForm>
                    <ActionForm
                      action={respondRequest}
                      submitLabel="Decline"
                      variant="outline"
                      size="sm"
                      className="flex gap-2"
                    >
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="accept" value="false" />
                    </ActionForm>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Panel>
      ) : null}

      {team === null ? (
        <Panel
          title="Your Team Finder card"
          description="Others see your name, university, background and this intro. Never your email or student ID."
        >
          <ActionForm action={saveCard} submitLabel="Save card">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="intro">One-line intro</Label>
              <Input
                id="intro"
                name="intro"
                maxLength={140}
                defaultValue={data.card?.intro ?? ''}
                placeholder="What you are good at and what you are looking for"
              />
              <p className="text-muted-foreground text-xs">
                Up to 140 characters.
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="published"
                defaultChecked={data.card?.is_published ?? true}
                className="size-4"
              />
              Show my card in Team Finder
            </label>
          </ActionForm>
        </Panel>
      ) : team.isCaptain ? (
        <Panel
          title="Open your team to new members"
          description="Listed teams show their name, member count, members' backgrounds and what they are looking for — never the invite code or names."
        >
          <ActionForm action={setOpenness} submitLabel="Save">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="open"
                defaultChecked={team.open}
                disabled={team.full}
                className="size-4"
              />
              Open to new members
              {team.full ? ' (team is full)' : ''}
            </label>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="lookingFor">Who you are looking for</Label>
              <Input
                id="lookingFor"
                name="lookingFor"
                maxLength={200}
                defaultValue={team.lookingFor ?? ''}
              />
              <p className="text-muted-foreground text-xs">
                Up to 200 characters.
              </p>
            </div>
          </ActionForm>
        </Panel>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-label="Teams looking for members"
          className="flex flex-col gap-3"
        >
          <h2 className="font-semibold text-lg">Teams looking for members</h2>
          {data.teams.length === 0 ? (
            <p className="rounded-xl border border-dashed p-5 text-muted-foreground text-sm">
              No open teams yet. Captains can open their team on this page.
            </p>
          ) : null}
          {data.teams.map((t) => (
            <div
              key={t.team_id}
              className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm"
              data-testid="finder-team"
            >
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold">{t.name}</p>
                <span className="shrink-0 text-muted-foreground text-sm tabular-nums">
                  {t.member_count} / 4 members
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {t.backgrounds.map((b, i) => (
                  <Tag key={`${t.team_id}-${i}`}>{BG[b]}</Tag>
                ))}
              </div>
              {t.looking_for ? (
                <p className="text-sm">
                  <span className="text-muted-foreground">Looking for: </span>
                  {t.looking_for}
                </p>
              ) : null}
              {team === null ? (
                <ActionForm
                  action={sendRequest}
                  submitLabel="Ask to join"
                  variant="outline"
                  size="sm"
                  className="flex flex-col gap-2 border-t pt-3"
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
            <p className="rounded-xl border border-dashed p-5 text-muted-foreground text-sm">
              No published cards yet.
            </p>
          ) : null}
          {data.people.map((p) => (
            <div
              key={p.user_id}
              className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm"
              data-testid="finder-person"
            >
              <div className="flex items-center gap-3">
                <Initials name={p.full_name} />
                <div className="min-w-0">
                  <p className="font-semibold">{p.full_name}</p>
                  <p className="text-muted-foreground text-sm">
                    {p.university} · {BG[p.background]}
                  </p>
                </div>
              </div>
              {p.intro ? <p className="text-sm">{p.intro}</p> : null}
              {team?.isCaptain && !team.full ? (
                <ActionForm
                  action={sendRequest}
                  submitLabel="Invite to my team"
                  variant="outline"
                  size="sm"
                  className="flex flex-col gap-2 border-t pt-3"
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
