import {
  createServerSupabase,
  createServiceSupabase,
  isAuthBusy,
} from '@/shared/db';
import type { Database } from '@/shared/db/database.types';
import { type ActionResult, toNlError } from '@/shared/errors';
import { type CheckpointKey, MAX_FILES, type UrlCheck } from '../domain';

export const BUCKET = 'nl-submissions';

export type SubmissionVersion =
  Database['public']['Tables']['nl_submission_versions']['Row'];

type DbError = { message: string; details: string } | null;

function fail(error: NonNullable<DbError>): {
  ok: false;
  error: ReturnType<typeof toNlError>;
} {
  return { ok: false, error: toNlError(error) };
}

/** The signed-in person's id, null when signed out. */
export async function viewerId(): Promise<ActionResult<string | null>> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.getClaims();
  if (isAuthBusy(error)) return fail({ message: 'busy', details: '' });
  return { ok: true, data: data?.claims.sub ?? null };
}

/** May the caller's team submit this checkpoint now? Its folder (team id). */
export async function prepare(
  key: CheckpointKey
): Promise<ActionResult<string>> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('nl_submission_prepare', {
    p_key: key,
  });
  if (error) return fail(error);
  return { ok: true, data: data as string };
}

/** A one-time upload link into the team's folder (Storage RLS checks it). */
export async function createUploadUrl(path: string) {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUploadUrl(path);
  if (error || !data) return null;
  return data.signedUrl;
}

/**
 * R4.submit.file-limit: with 10 files stored, removes the team's oldest one
 * that was never submitted, so files that failed the check or were replaced
 * never stop a team from submitting. Call it only with the folder the
 * database returned for this team (prepare).
 */
export async function makeRoom(
  teamId: string,
  key: CheckpointKey
): Promise<void> {
  // Read as the member (own team only); only the removal needs the server's key.
  const supabase = await createServerSupabase();
  const { data: stored } = await supabase.storage
    .from(BUCKET)
    .list(`${teamId}/${key}`, {
      limit: 100,
      sortBy: { column: 'created_at', order: 'asc' },
    });
  if (!stored || stored.length < MAX_FILES) return;
  const { data: versions } = await supabase
    .from('nl_submission_versions')
    .select(
      'file_path, flow_path, nl_submissions!nl_submission_versions_submission_id_fkey!inner(team_id)'
    )
    .eq('nl_submissions.team_id', teamId);
  if (!versions) return;
  const submitted = new Set(
    versions.flatMap((v) => [v.file_path, v.flow_path])
  );
  const spare = stored
    .map((f) => `${teamId}/${key}/${f.name}`)
    .find((path) => !submitted.has(path));
  if (!spare) return;
  const { error } = await createServiceSupabase()
    .storage.from(BUCKET)
    .remove([spare]);
  if (error) console.error('no room made for a new file', error);
}

/** The uploaded file's bytes, read as the signed-in member (RLS applies). */
export async function downloadFile(path: string): Promise<Uint8Array | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error || !data) return null;
  return new Uint8Array(await data.arrayBuffer());
}

/** R4.submit.files-private: a link that works for 5 minutes. */
export async function signedFileUrl(path: string): Promise<string | null> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

export interface SubmitInput {
  userId: string;
  key: CheckpointKey;
  filePath: string | null;
  filePages: number | null;
  fileSize: number | null;
  demoUrl: string | null;
  urlCheck: UrlCheck | null;
  aiTools: string | null;
  description: string | null;
  flowPath: string | null;
  flowSize: number | null;
}

/** Records a version; only the server's service role may call this. */
export async function submit(
  input: SubmitInput
): Promise<ActionResult<SubmissionVersion>> {
  const supabase = createServiceSupabase();
  const { data, error } = await supabase.rpc('nl_submit_checkpoint', {
    p_user: input.userId,
    p_key: input.key,
    p_file_path: input.filePath as string,
    p_file_pages: input.filePages as number,
    p_file_size: input.fileSize as number,
    p_demo_url: input.demoUrl as string,
    p_url_check: input.urlCheck as never,
    p_ai_tools: input.aiTools as string,
    p_description: input.description as string,
    p_flow_path: input.flowPath as string,
    p_flow_size: input.flowSize as number,
  });
  if (error) return fail(error);
  return { ok: true, data: data as SubmissionVersion };
}

/** The caller's team's submissions with every version (RLS: own team). */
export async function teamSubmissions() {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('nl_submissions')
    .select(
      'id, checkpoint_key, current_version_id, nl_submission_versions!nl_submission_versions_submission_id_fkey(*)'
    )
    .order('checkpoint_key');
  return data ?? [];
}

/** A version the caller may see (own team or admin), for file links. */
export async function findVersion(
  id: string
): Promise<SubmissionVersion | null> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('nl_submission_versions')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  return data;
}
