'use client';

import { Button } from '@ncthub/ui/button';
import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import { Textarea } from '@ncthub/ui/textarea';
import { useId, useState, useTransition } from 'react';
import { ActionForm, Notice } from '@/shared/ui';
import { checkDemoLink, submitCheckpoint } from '../application/actions';
import {
  type CheckpointKey,
  DESCRIPTION_WORDS,
  descriptionProblem,
  submitConfirmText,
  type UrlCheck,
  wordCount,
} from '../domain';
import { PdfUpload, type UploadState } from './pdf-upload';

/** R4.submit.cp1 / cp2: one PDF, checked before Submit is enabled. */
export function PdfSubmitForm({
  checkpointKey,
  submitted,
  hint,
}: {
  checkpointKey: CheckpointKey;
  submitted: number;
  hint: string;
}) {
  const [file, setFile] = useState<UploadState>({ status: 'empty' });
  return (
    <ActionForm
      action={submitCheckpoint}
      submitLabel={submitted > 0 ? 'Submit again' : 'Submit'}
      disabled={file.status !== 'ready'}
      onDone={() => setFile({ status: 'empty' })}
      confirm={{
        title: 'Submit this PDF?',
        body: submitConfirmText(submitted),
        confirmLabel: 'Submit',
      }}
    >
      <input type="hidden" name="key" value={checkpointKey} />
      <input
        type="hidden"
        name="filePath"
        value={file.status === 'ready' ? file.path : ''}
      />
      <PdfUpload
        checkpointKey={checkpointKey}
        kind="file"
        label="PDF"
        hint={hint}
        value={file}
        onChange={setFile}
      />
    </ActionForm>
  );
}

/** R4.submit.cp3: demo link (checked by the server), AI tools, description, optional flow PDF. */
export function DemoSubmitForm({ submitted }: { submitted: number }) {
  const id = useId();
  const [url, setUrl] = useState('');
  const [check, setCheck] = useState<{ url: string; result: UrlCheck } | null>(
    null
  );
  const [checking, startCheck] = useTransition();
  const [tools, setTools] = useState('');
  const [description, setDescription] = useState('');
  const [flow, setFlow] = useState<UploadState>({ status: 'empty' });

  const current = check && check.url === url.trim() ? check.result : null;
  const words = wordCount(description);
  const descProblem = descriptionProblem(description);
  const ready =
    current?.allowed === true &&
    tools.trim().length > 0 &&
    !descProblem &&
    flow.status !== 'working' &&
    flow.status !== 'error';
  const reason = !current
    ? 'Check the demo link first.'
    : !current.allowed
      ? 'This link cannot be submitted.'
      : !tools.trim()
        ? 'List the AI tools you used.'
        : descProblem
          ? `Description: ${descProblem}`
          : null;

  return (
    <ActionForm
      action={submitCheckpoint}
      submitLabel={submitted > 0 ? 'Submit again' : 'Submit'}
      disabled={!ready}
      onDone={() => {
        setFlow({ status: 'empty' });
      }}
      confirm={{
        title: 'Submit your demo?',
        body: (
          <>
            {current && !current.reachable ? (
              <p className="font-medium text-destructive">
                The demo link did not answer ({current.reason}). You can still
                submit, but this submission will earn no Speed Points.
              </p>
            ) : null}
            <p>{submitConfirmText(submitted)}</p>
          </>
        ),
        confirmLabel: 'Submit',
      }}
    >
      <input type="hidden" name="key" value="cp3" />
      <input
        type="hidden"
        name="flowPath"
        value={flow.status === 'ready' ? flow.path : ''}
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-url`}>Demo link</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id={`${id}-url`}
            name="demoUrl"
            type="url"
            inputMode="url"
            placeholder="https://your-demo.vercel.app"
            value={url}
            onChange={(e) => setUrl(e.currentTarget.value)}
            className="min-w-0 flex-1"
          />
          <Button
            type="button"
            variant="outline"
            disabled={checking || !url.trim()}
            onClick={() =>
              startCheck(async () => {
                const target = url.trim();
                setCheck({ url: target, result: await checkDemoLink(target) });
              })
            }
          >
            {checking ? 'Checking…' : 'Check link'}
          </Button>
        </div>
        {current ? (
          <p
            role="status"
            data-testid="url-check"
            className={
              current.reachable
                ? 'text-[var(--nl-success)] text-sm'
                : current.allowed
                  ? 'text-[var(--nl-warn)] text-sm'
                  : 'text-destructive text-sm'
            }
          >
            {current.reachable
              ? `Reachable (answered ${current.status}).`
              : current.allowed
                ? `Not reachable: ${current.reason} You can still submit, without Speed Points.`
                : `Not allowed: ${current.reason}`}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-tools`}>AI tools you used</Label>
        <Input
          id={`${id}-tools`}
          name="aiTools"
          placeholder="e.g. Claude, Cursor, v0"
          value={tools}
          onChange={(e) => setTools(e.currentTarget.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-desc`}>How to use your website</Label>
        <Textarea
          id={`${id}-desc`}
          name="description"
          rows={7}
          value={description}
          onChange={(e) => setDescription(e.currentTarget.value)}
        />
        <p
          data-testid="word-count"
          className={
            descProblem && words > 0
              ? 'text-destructive text-xs tabular-nums'
              : 'text-muted-foreground text-xs tabular-nums'
          }
        >
          {words} / {DESCRIPTION_WORDS.min}–{DESCRIPTION_WORDS.max} words
        </p>
      </div>
      <PdfUpload
        checkpointKey="cp3"
        kind="flow"
        label="Website flow PDF (optional)"
        hint="Screens or a diagram of how judges should move through your site. PDF, at most 20 MB."
        value={flow}
        onChange={setFlow}
      />
      {reason ? (
        <Notice role="status" className="text-xs">
          {reason}
        </Notice>
      ) : null}
    </ActionForm>
  );
}
