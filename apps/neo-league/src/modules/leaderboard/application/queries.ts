import * as repo from '../infrastructure/repository';

export type { BoardRow } from '../infrastructure/repository';
export const getAdminLeaderboard = repo.adminLeaderboard;
export const getMyScores = repo.myScores;
export const getDisplayBoard = repo.displayBoard;
export const getDisplayToken = repo.displayToken;
