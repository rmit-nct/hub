'use client';

import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import { useId, useState } from 'react';
import { checkUpload, prepareUpload } from '../application/actions';
import type { CheckpointKey, FileCheck } from '../domain';
import { MAX_FILE_BYTES } from '../domain';

export type UploadState =
  | { status: 'empty' }
  | { status: 'working'; step: string }
  | { status: 'ready'; path: string; pages: number; size: number }
  | { status: 'error'; message: string };

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/**
 * Uploads a PDF straight to the team's private folder, then has the server
 * check it (real PDF, size, pages) and shows the result before Submit.
 */
export function PdfUpload({
  checkpointKey,
  kind,
  label,
  hint,
  value,
  onChange,
}: {
  checkpointKey: CheckpointKey;
  kind: 'file' | 'flow';
  label: string;
  hint: string;
  value: UploadState;
  onChange: (next: UploadState) => void;
}) {
  const id = useId();
  const [inputKey, setInputKey] = useState(0);

  async function upload(file: File) {
    if (file.size > MAX_FILE_BYTES) {
      onChange({ status: 'error', message: 'The file is larger than 20 MB.' });
      return;
    }
    onChange({ status: 'working', step: 'Uploading…' });
    const slot = await prepareUpload(checkpointKey, kind);
    if (!slot.ok) {
      onChange({ status: 'error', message: slot.message });
      return;
    }
    const put = await fetch(slot.uploadUrl, {
      method: 'PUT',
      body: file,
      headers: { 'content-type': 'application/pdf', 'x-upsert': 'false' },
    }).catch(() => null);
    if (!put?.ok) {
      onChange({
        status: 'error',
        message:
          put?.status === 400 || put?.status === 415
            ? 'The upload was refused. Choose a PDF of at most 20 MB and try again.'
            : 'The upload failed. Check your connection and try again.',
      });
      return;
    }
    onChange({ status: 'working', step: 'Checking the PDF…' });
    const check: FileCheck = await checkUpload(checkpointKey, slot.path, kind);
    onChange(
      check.ok
        ? {
            status: 'ready',
            path: slot.path,
            pages: check.pages,
            size: check.size,
          }
        : { status: 'error', message: check.message }
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        key={inputKey}
        id={id}
        type="file"
        accept="application/pdf,.pdf"
        disabled={value.status === 'working'}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          if (file) void upload(file);
        }}
      />
      <p className="text-muted-foreground text-xs">{hint}</p>
      {value.status === 'working' ? (
        <p role="status" className="text-sm">
          {value.step}
        </p>
      ) : value.status === 'ready' ? (
        <p
          role="status"
          data-testid={`${kind}-check`}
          className="text-[var(--nl-success)] text-sm"
        >
          PDF checked: {value.pages} page{value.pages === 1 ? '' : 's'},{' '}
          {mb(value.size)}.
        </p>
      ) : value.status === 'error' ? (
        <p
          role="alert"
          data-testid={`${kind}-check`}
          className="text-destructive text-sm"
        >
          {value.message}{' '}
          <button
            type="button"
            className="underline"
            onClick={() => {
              setInputKey((k) => k + 1);
              onChange({ status: 'empty' });
            }}
          >
            Choose another file
          </button>
        </p>
      ) : null}
    </div>
  );
}
