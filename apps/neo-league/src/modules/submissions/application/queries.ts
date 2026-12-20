import { getDayPlan } from '@/modules/event-control';
import {
  findVersion,
  signedFileUrl,
  teamSubmissions,
} from '../infrastructure/repository';

export type { SubmissionVersion } from '../infrastructure/repository';

/** R4.submit.status: each checkpoint with the team's versions, oldest first. */
export async function getSubmissionsOverview() {
  const [plan, submissions] = await Promise.all([
    getDayPlan(),
    teamSubmissions(),
  ]);
  return plan.map((cp) => {
    const sub = submissions.find((s) => s.checkpoint_key === cp.key);
    const versions = [...(sub?.nl_submission_versions ?? [])].sort(
      (a, b) => a.version_no - b.version_no
    );
    return {
      key: cp.key,
      title: cp.title,
      opens_at: cp.opens_at,
      closes_at: cp.closes_at,
      max_score: cp.max_score,
      versions,
      currentId: sub?.current_version_id ?? null,
    };
  });
}

/** R4.submit.files-private: a 5-minute link, only if the caller may see the version. */
export async function fileLink(versionId: string, which: 'file' | 'flow') {
  const version = await findVersion(versionId);
  const path = which === 'flow' ? version?.flow_path : version?.file_path;
  if (!path) return null;
  return signedFileUrl(path);
}
