'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { type FormState, NL_ERROR_MESSAGES } from '@/shared/errors';
import {
  type CheckpointKey,
  checkPdf,
  descriptionProblem,
  type FileCheck,
  looksLikePdf,
  MAX_FILES,
  type UrlCheck,
} from '../domain';
import { countPdfPages, demoUrlDeps } from '../infrastructure/outside';
import * as repo from '../infrastructure/repository';
import { checkDemoUrl } from './url-check';

const isKey = (v: unknown): v is CheckpointKey =>
  v === 'cp1' || v === 'cp2' || v === 'cp3';

export type UploadSlot =
  | { ok: true; uploadUrl: string; path: string }
  | { ok: false; message: string };

/** Step 1 of an upload: may the team submit now, and a one-time upload link. */
export async function prepareUpload(
  key: CheckpointKey,
  kind: 'file' | 'flow'
): Promise<UploadSlot> {
  if (!isKey(key) || (kind !== 'file' && kind !== 'flow')) {
    return { ok: false, message: 'Unknown checkpoint.' };
  }
  const team = await repo.prepare(key);
  if (!team.ok) return { ok: false, message: team.error.message };
  const path = `${team.data}/${key}/${kind}-${randomUUID()}.pdf`;
  const uploadUrl = await repo.createUploadUrl(path);
  if (!uploadUrl) {
    if ((await repo.countFiles(`${team.data}/${key}`)) >= MAX_FILES) {
      return { ok: false, message: NL_ERROR_MESSAGES.NL_FILE_LIMIT };
    }
    return { ok: false, message: 'The upload could not start. Try again.' };
  }
  return { ok: true, uploadUrl, path };
}

/** Reads a stored file and runs the PDF checks on the server. */
async function inspect(
  key: CheckpointKey,
  path: string,
  kind: 'file' | 'flow'
): Promise<FileCheck> {
  const bytes = await repo.downloadFile(path);
  if (!bytes) {
    return {
      ok: false,
      code: 'NL_NOT_A_PDF',
      message: 'The file was not found. Upload it again.',
    };
  }
  const isPdf = looksLikePdf(bytes);
  const pages = isPdf ? await countPdfPages(bytes) : null;
  // The CP3 flow PDF has no page minimum.
  return checkPdf(
    kind === 'flow' ? 'cp1' : key,
    bytes.byteLength,
    isPdf,
    pages
  );
}

/** Step 2: R4.submit.cp1 / cp2 — the form shows pages or the problem. */
export async function checkUpload(
  key: CheckpointKey,
  path: string,
  kind: 'file' | 'flow'
): Promise<FileCheck> {
  if (!isKey(key)) {
    return { ok: false, code: 'NL_NOT_A_PDF', message: 'Unknown checkpoint.' };
  }
  return inspect(key, path, kind);
}

/**
 * R4.submit.cp3: the demo link check (D17), shown before submitting. Only
 * for a member of a team that may submit CP3 right now, so the server's
 * outgoing requests cannot be used by anyone else.
 */
export async function checkDemoLink(url: string): Promise<UrlCheck> {
  const team = await repo.prepare('cp3');
  if (!team.ok) {
    return {
      allowed: false,
      reachable: false,
      status: null,
      reason: team.error.message,
      final_url: null,
    };
  }
  return checkDemoUrl(String(url).slice(0, 2048), demoUrlDeps());
}

const text = (form: FormData, name: string) =>
  String(form.get(name) ?? '').trim();

/**
 * R4.submit.*: everything is checked again here, then stored by the
 * service role; nothing the browser claims about validity is used.
 */
export async function submitCheckpoint(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const key = text(form, 'key');
  if (!isKey(key)) return { status: 'error', message: 'Unknown checkpoint.' };
  const viewer = await repo.viewerId();
  if (!viewer.ok) return { status: 'error', message: viewer.error.message };
  const userId = viewer.data;
  if (!userId) return { status: 'error', message: 'Please sign in first.' };
  // Before any file read or outgoing request: may this team submit now?
  const team = await repo.prepare(key);
  if (!team.ok) return { status: 'error', message: team.error.message };

  // CP3 has no main file; CP1/CP2 have no flow file.
  const filePath = key === 'cp3' ? null : text(form, 'filePath') || null;
  const flowPath = key === 'cp3' ? text(form, 'flowPath') || null : null;
  let file: FileCheck | null = null;
  let flow: FileCheck | null = null;
  if (key !== 'cp3') {
    if (!filePath) return { status: 'error', message: 'Attach the PDF first.' };
    file = await inspect(key, filePath, 'file');
    if (!file.ok) return { status: 'error', message: file.message };
  }
  let demoUrl: string | null = null;
  let urlCheck: UrlCheck | null = null;
  let aiTools: string | null = null;
  let description: string | null = null;
  if (key === 'cp3') {
    demoUrl = text(form, 'demoUrl');
    aiTools = text(form, 'aiTools');
    description = text(form, 'description');
    const words = descriptionProblem(description);
    if (words) return { status: 'error', message: `Description: ${words}` };
    if (!aiTools) {
      return { status: 'error', message: 'List the AI tools you used.' };
    }
    urlCheck = await checkDemoUrl(demoUrl, demoUrlDeps());
    if (!urlCheck.allowed) {
      return {
        status: 'error',
        message: urlCheck.reason ?? 'This link cannot be used.',
      };
    }
    if (flowPath) {
      flow = await inspect(key, flowPath, 'flow');
      if (!flow.ok)
        return { status: 'error', message: `Flow PDF: ${flow.message}` };
    }
  }

  const r = await repo.submit({
    userId,
    key,
    filePath,
    filePages: file?.ok ? file.pages : null,
    fileSize: file?.ok ? file.size : null,
    demoUrl,
    urlCheck,
    aiTools,
    description,
    flowPath: flow?.ok ? flowPath : null,
    flowSize: flow?.ok ? flow.size : null,
  });
  if (!r.ok) return { status: 'error', message: r.error.message };
  revalidatePath('/submissions');
  return {
    status: 'ok',
    message:
      key === 'cp3' && urlCheck && !urlCheck.reachable
        ? 'Submitted. The demo link did not answer, so this submission earns no Speed Points.'
        : 'Submitted.',
  };
}
