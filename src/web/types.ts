export type Standing = {
  teamId: string;
  cartoleiroName: string;
  cartolaTeamName: string;
  countryName: string;
  groupCode: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  victoryBalance: number;
  cumulativeScore: number;
  position: number;
  qualified?: boolean;
};

export type MatchView = {
  id: string;
  phase: string;
  roundNumber: number;
  groupCode: string | null;
  bracketSlot: string | null;
  homeScore: number | null;
  awayScore: number | null;
  status: string;
  resultType: string | null;
  winnerTeamId?: string | null;
  isManualReview: boolean;
  homeTeam: {
    id: string;
    cartoleiroName: string;
    cartolaTeamName: string;
    cartolaTeamId?: number | null;
    countryName: string;
  } | null;
  awayTeam: {
    id: string;
    cartoleiroName: string;
    cartolaTeamName: string;
    cartolaTeamId?: number | null;
    countryName: string;
  } | null;
};

export type TournamentState = {
  id: string;
  name: string;
  season: string;
  currentPhase: string;
  currentRound: number;
};
