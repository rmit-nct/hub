'use client';

import { Button } from '@ncthub/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@ncthub/ui/dialog';
import { CircleCheck } from '@ncthub/ui/icons';
import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import { useActionState, useState } from 'react';
import { type ProfileFormState, saveProfile } from '../application/actions';
import {
  BACKGROUND_LABELS,
  BACKGROUNDS,
  OTHER_UNIVERSITY,
  PARTICIPANT_TERMS,
} from '../domain';

interface Props {
  universities: string[];
  initial: {
    fullName: string;
    university: string;
    universityIsOther: boolean;
    studentId: string;
    background: string;
  } | null;
  email: string;
}

const INITIAL: ProfileFormState = { ok: false, message: null, fieldErrors: {} };

function FieldError({ text }: { text?: string }) {
  return text ? (
    <p role="alert" className="text-destructive text-sm">
      {text}
    </p>
  ) : null;
}

/** R1.profile.fields: every rule is also enforced by the database. */
export function ProfileForm({ universities, initial, email }: Props) {
  const [state, action, pending] = useActionState(saveProfile, INITIAL);
  const startUni = initial
    ? initial.universityIsOther || !universities.includes(initial.university)
      ? OTHER_UNIVERSITY
      : initial.university
    : '';
  const [uni, setUni] = useState(startUni);
  const [accepted, setAccepted] = useState(!!initial);
  // A field's error hides once the user edits it, until the next submit.
  const [edited, setEdited] = useState<ReadonlySet<string>>(new Set());
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    setEdited(new Set());
  }
  const e = Object.fromEntries(
    Object.entries(state.fieldErrors).filter(
      ([k]) =>
        !edited.has(k) &&
        !(accepted && ['isAdult', 'isUndergrad', 'consent'].includes(k))
    )
  ) as ProfileFormState['fieldErrors'];
  const termsError =
    e.isAdult || e.isUndergrad || e.consent
      ? 'Read and accept the participant terms to continue.'
      : undefined;

  return (
    <form
      action={action}
      className="flex flex-col gap-5 rounded-xl border bg-card p-5 shadow-sm sm:p-6"
      noValidate
      onChange={(ev) => {
        const target = ev.target;
        const name = 'name' in target ? String(target.name) : '';
        if (!name || edited.has(name)) return;
        const keys = name === 'universityOther' ? [name, 'university'] : [name];
        setEdited(new Set([...edited, ...keys]));
      }}
    >
      <div className="flex flex-col gap-1 rounded-lg bg-secondary px-3 py-2">
        <span className="font-medium text-muted-foreground text-xs">
          Google account
        </span>
        <span className="break-all text-sm">{email}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="fullName">Full name</Label>
        <Input
          id="fullName"
          name="fullName"
          defaultValue={initial?.fullName}
          aria-invalid={!!e.fullName}
        />
        <FieldError text={e.fullName} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="university">University</Label>
        <select
          id="university"
          name="university"
          value={uni}
          onChange={(ev) => setUni(ev.target.value)}
          className="h-9 rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          aria-invalid={!!e.university}
        >
          <option value="" disabled>
            Choose your university
          </option>
          {universities.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
          <option value={OTHER_UNIVERSITY}>Other (type it)</option>
        </select>
        {uni === OTHER_UNIVERSITY ? (
          <Input
            name="universityOther"
            placeholder="Your university"
            defaultValue={
              initial?.universityIsOther ||
              (initial && !universities.includes(initial.university))
                ? initial?.university
                : ''
            }
            aria-label="Your university"
            aria-invalid={!!e.universityOther}
          />
        ) : null}
        <FieldError text={e.university ?? e.universityOther} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="studentId">Student ID</Label>
        <Input
          id="studentId"
          name="studentId"
          defaultValue={initial?.studentId}
          aria-invalid={!!e.studentId}
        />
        <p className="text-muted-foreground text-xs">
          3–20 letters or digits. Never shown to other participants.
        </p>
        <FieldError text={e.studentId} />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-medium text-sm">Background</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {BACKGROUNDS.map((b) => (
            <label
              key={b}
              className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm transition-colors hover:bg-muted has-[:checked]:border-primary has-[:checked]:bg-secondary has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50"
            >
              <input
                type="radio"
                name="background"
                value={b}
                defaultChecked={initial?.background === b}
                className="size-4"
              />
              {BACKGROUND_LABELS[b]}
            </label>
          ))}
        </div>
        <FieldError text={e.background} />
      </fieldset>
      <div className="flex flex-col gap-2">
        <span className="font-medium text-sm">Participant terms</span>
        {accepted ? (
          <>
            <input type="hidden" name="isAdult" value="on" />
            <input type="hidden" name="isUndergrad" value="on" />
            <input type="hidden" name="consent" value="on" />
          </>
        ) : null}
        <div
          className={
            accepted
              ? 'flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--nl-success)]/30 bg-[var(--nl-success-bg)] px-3 py-2.5 text-[var(--nl-success)] text-sm'
              : 'flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2.5 text-muted-foreground text-sm'
          }
          data-testid="terms-status"
        >
          <span className="flex items-center gap-2">
            {accepted ? <CircleCheck aria-hidden className="size-4" /> : null}
            {accepted
              ? 'You accepted the participant terms.'
              : 'You have not accepted the participant terms yet.'}
          </span>
          <Dialog>
            <DialogTrigger asChild>
              <Button
                type="button"
                variant={accepted ? 'ghost' : 'default'}
                size="sm"
              >
                {accepted ? 'Read terms' : 'Read and accept terms'}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Participant terms</DialogTitle>
                <DialogDescription>
                  By accepting, you confirm all of the following.
                </DialogDescription>
              </DialogHeader>
              <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm leading-relaxed">
                {PARTICIPANT_TERMS.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="outline">
                    {accepted ? 'Close' : 'Not now'}
                  </Button>
                </DialogClose>
                {accepted ? null : (
                  <DialogClose asChild>
                    <Button type="button" onClick={() => setAccepted(true)}>
                      I agree
                    </Button>
                  </DialogClose>
                )}
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <FieldError text={termsError} />
      </div>
      <div className="border-t pt-5">
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : initial ? 'Save changes' : 'Complete profile'}
        </Button>
      </div>
      {state.message &&
      !(
        Object.keys(state.fieldErrors).length > 0 && Object.keys(e).length === 0
      ) ? (
        <p role="alert" className="text-destructive text-sm">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
