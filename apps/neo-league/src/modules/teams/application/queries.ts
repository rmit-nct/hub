import { headers } from 'next/headers';
import {
  adminListTeams,
  getMyTeam,
  registrationStatus,
} from '../infrastructure/repository';

export type {
  AdminTeamRow,
  RosterEntry,
  Team,
} from '../infrastructure/repository';
export { adminListTeams, getMyTeam, registrationStatus };

export async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:7804';
  const local = host.startsWith('localhost') || host.startsWith('127.');
  return `${h.get('x-forwarded-proto') ?? (local ? 'http' : 'https')}://${host}`;
}
