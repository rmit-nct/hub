'use client';

import { Button } from '@ncthub/ui/button';
import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import { useActionState, useState } from 'react';
import { type ProfileFormState, saveProfile } from '../application/actions';
import {
  BACKGROUND_LABELS,
  BACKGROUNDS,
  CONSENT_TEXT,
  OTHER_UNIVERSITY,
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
  const e = state.fieldErrors;

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-1.5">
        <Label>Email</Label>
        <p className="text-muted-foreground text-sm">
          {email} (from your Google account; cannot be changed)
        </p>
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
          className="h-9 rounded-md border bg-background px-3 text-sm"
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
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 font-medium text-sm">Background</legend>
        <div className="flex flex-wrap gap-4">
          {BACKGROUNDS.map((b) => (
            <label key={b} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="background"
                value={b}
                defaultChecked={initial?.background === b}
              />
              {BACKGROUND_LABELS[b]}
            </label>
          ))}
        </div>
        <FieldError text={e.background} />
      </fieldset>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          name="isAdult"
          defaultChecked={!!initial}
          className="mt-1"
        />
        I am 18 or older
      </label>
      <FieldError text={e.isAdult} />
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          name="isUndergrad"
          defaultChecked={!!initial}
          className="mt-1"
        />
        I am currently enrolled as an undergraduate
      </label>
      <FieldError text={e.isUndergrad} />
      {initial ? (
        <input type="hidden" name="consent" value="on" />
      ) : (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="consent" className="mt-1" />
          <span>{CONSENT_TEXT}</span>
        </label>
      )}
      <FieldError text={e.consent} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : initial ? 'Save changes' : 'Complete profile'}
        </Button>
      </div>
      {state.message ? (
        <p role="alert" className="text-destructive text-sm">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
