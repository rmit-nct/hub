import {
  type Checkpoint,
  getEventStatus,
  listCheckpoints,
  listRubric,
  type RubricCriterion,
} from '../infrastructure/repository';

export {
  type Dashboard,
  dashboard as getAdminDashboard,
} from '../infrastructure/repository';
export type { Checkpoint, RubricCriterion };
export { getEventStatus };

/** Admin page: checkpoints in order, each with its rubric. */
export async function getDayPlan(): Promise<
  (Checkpoint & { rubric: RubricCriterion[] })[]
> {
  const [checkpoints, rubric] = await Promise.all([
    listCheckpoints(),
    listRubric(),
  ]);
  return checkpoints.map((c) => ({
    ...c,
    rubric: rubric.filter((r) => r.checkpoint_key === c.key),
  }));
}
