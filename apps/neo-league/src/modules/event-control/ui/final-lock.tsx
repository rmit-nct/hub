import { ActionForm } from '@/shared/ui';
import { finalLockAction } from '../application/actions';

/** R8.control.final-lock, with a confirmation (D29). */
export function FinalLockButton() {
  return (
    <ActionForm
      action={finalLockAction}
      submitLabel="Lock the results"
      variant="destructive"
      confirm={{
        title: 'Lock the results?',
        body: 'After this nobody can change scores, Speed Points, assignments or team status. Only the project owner can undo it. The Reveal can start afterwards.',
        confirmLabel: 'Lock the results',
      }}
    />
  );
}
