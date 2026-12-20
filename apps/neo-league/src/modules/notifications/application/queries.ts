import * as repo from '../infrastructure/repository';

export type { FailedEmail } from '../infrastructure/repository';
export const getFailedEmails = repo.failedEmails;
