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
  liveHomeScore: number | null;
  liveAwayScore: number | null;
  status: string;
  resultType: string | null;
  scoreSource?: string | null;
  scoreSourceRound?: number | null;
  scoreSyncedAt?: string | null;
  liveScoreUpdatedAt?: string | null;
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

export type RoundControl = {
  id: string | null;
  phase: string;
  roundNumber: number;
  isOpen: boolean;
  state: string;
  cartolaRound: number | null;
  lastMarketStatus: number | null;
  lastCartolaSyncAt: string | null;
  lastSnapshotAt: string | null;
  lastSyncMessage: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type CartolaCopaStatus = {
  rodada_atual: number;
  status_mercado: number;
  bola_rolando: boolean;
  mercado_pos_rodada: boolean;
  rodada_final: number;
  temporada: number;
};
