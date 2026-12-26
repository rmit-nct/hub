import * as repo from '../infrastructure/repository';

export type {
  BoardRow,
  DisplayRow,
  EventStatus,
  FeedLine,
} from '../infrastructure/repository';
export const getAdminLeaderboard = repo.adminLeaderboard;
export const getAdminBoardExtras = repo.adminExtras;
export const getMyScores = repo.myScores;
export const getPublicBoardState = repo.publicBoardState;
export const getDisplay = repo.display;
export const getDisplayToken = repo.displayToken;
