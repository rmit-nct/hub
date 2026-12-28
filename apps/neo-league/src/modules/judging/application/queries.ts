import * as repo from '../infrastructure/repository';

export const getJudgeQueue = repo.judgeQueue;
export const getJudgeFileUrl = repo.judgeFileUrl;

/** R5.judge.viewer: the submission with its checkpoint's rubric, or null. */
export async function getJudgeSubmission(id: string) {
  const submission = await repo.judgeSubmission(id);
  if (!submission) return null;
  const criteria = await repo.rubric(submission.checkpoint_key);
  return { submission, criteria };
}

/** Admin: panels, the judges who can sit on them, and the split. */
export async function getAdminJudging() {
  const [panels, judges, overview] = await Promise.all([
    repo.panels(),
    repo.judges(),
    repo.judgingOverview(),
  ]);
  return { panels, judges, overview };
}
