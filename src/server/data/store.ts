import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  GROUP_MATCH_PATTERNS,
  SEEDED_TEAMS,
  type Phase
} from "../../shared/world-cup.js";
import { prisma } from "../lib/prisma.js";

export type AdminUserRecord = {
  id: string;
  username: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
};

export type TournamentStateRecord = {
  id: string;
  name: string;
  season: string;
  currentPhase: Phase;
  currentRound: number;
  registrationOpen: boolean;
  createdAt: string;
  updatedAt: string;
};

export type TeamRecord = {
  id: string;
  cartoleiroName: string;
  cartolaTeamName: string;
  cartolaTeamId: number | null;
  cartolaSlug: string | null;
  cartolaShieldUrl: string | null;
  countryName: string;
  groupCode: string;
  groupPosition: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type MatchRecord = {
  id: string;
  phase: Phase | "GROUP_STAGE";
  roundNumber: number;
  groupCode: string | null;
  bracketSlot: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  liveHomeScore: number | null;
  liveAwayScore: number | null;
  resultType: string | null;
  winnerTeamId: string | null;
  loserTeamId: string | null;
  isManualReview: boolean;
  status: string;
  scoreSource: string | null;
  scoreSourceRound: number | null;
  scoreSyncedAt: string | null;
  liveScoreUpdatedAt: string | null;
  sourceHomeMatchId: string | null;
  sourceHomeOutcome: "WINNER" | "LOSER" | null;
  sourceAwayMatchId: string | null;
  sourceAwayOutcome: "WINNER" | "LOSER" | null;
  createdAt: string;
  updatedAt: string;
};

export type RoundControlRecord = {
  id: string;
  phase: Phase | "GROUP_STAGE";
  roundNumber: number;
  isOpen: boolean;
  state: string;
  cartolaRound: number | null;
  lastMarketStatus: number | null;
  lastCartolaSyncAt: string | null;
  lastSnapshotAt: string | null;
  lastSyncMessage: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DatabaseRecord = {
  adminUsers: AdminUserRecord[];
  tournament: TournamentStateRecord;
  teams: TeamRecord[];
  matches: MatchRecord[];
  roundControls: RoundControlRecord[];
};

const legacyDatabasePath = resolve(process.cwd(), "data", "database.json");

function nowIso() {
  return new Date().toISOString();
}

function serializeAdminUser(record: {
  id: string;
  username: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}): AdminUserRecord {
  return {
    ...record,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}

function serializeTournament(record: {
  id: string;
  name: string;
  season: string;
  currentPhase: string;
  currentRound: number;
  registrationOpen: boolean;
  createdAt: Date;
  updatedAt: Date;
}): TournamentStateRecord {
  return {
    ...record,
    currentPhase: record.currentPhase as Phase,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}

function serializeTeam(record: {
  id: string;
  cartoleiroName: string;
  cartolaTeamName: string;
  cartolaTeamId: number | null;
  cartolaSlug: string | null;
  cartolaShieldUrl: string | null;
  countryName: string;
  groupCode: string;
  groupPosition: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): TeamRecord {
  return {
    ...record,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}

function serializeMatch(record: {
  id: string;
  phase: string;
  roundNumber: number;
  groupCode: string | null;
  bracketSlot: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  liveHomeScore: number | null;
  liveAwayScore: number | null;
  resultType: string | null;
  winnerTeamId: string | null;
  loserTeamId: string | null;
  isManualReview: boolean;
  status: string;
  scoreSource: string | null;
  scoreSourceRound: number | null;
  scoreSyncedAt: Date | null;
  liveScoreUpdatedAt: Date | null;
  sourceHomeMatchId: string | null;
  sourceHomeOutcome: string | null;
  sourceAwayMatchId: string | null;
  sourceAwayOutcome: string | null;
  createdAt: Date;
  updatedAt: Date;
}): MatchRecord {
  return {
    ...record,
    phase: record.phase as Phase | "GROUP_STAGE",
    sourceHomeOutcome: record.sourceHomeOutcome as "WINNER" | "LOSER" | null,
    sourceAwayOutcome: record.sourceAwayOutcome as "WINNER" | "LOSER" | null,
    scoreSyncedAt: record.scoreSyncedAt?.toISOString() ?? null,
    liveScoreUpdatedAt: record.liveScoreUpdatedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}

function serializeRoundControl(record: {
  id: string;
  phase: string;
  roundNumber: number;
  isOpen: boolean;
  state: string;
  cartolaRound: number | null;
  lastMarketStatus: number | null;
  lastCartolaSyncAt: Date | null;
  lastSnapshotAt: Date | null;
  lastSyncMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}): RoundControlRecord {
  return {
    ...record,
    phase: record.phase as Phase | "GROUP_STAGE",
    lastCartolaSyncAt: record.lastCartolaSyncAt?.toISOString() ?? null,
    lastSnapshotAt: record.lastSnapshotAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}

function buildSeedDatabase(passwordHash: string): DatabaseRecord {
  const timestamp = nowIso();

  const teams = SEEDED_TEAMS.map((team) => ({
    id: randomUUID(),
    cartoleiroName: team.cartoleiroName,
    cartolaTeamName: team.cartolaTeamName,
    cartolaTeamId: team.cartolaTeamId,
    cartolaSlug: null,
    cartolaShieldUrl: null,
    countryName: team.countryName,
    groupCode: team.groupCode,
    groupPosition: team.groupPosition,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp
  }));

  const teamByKey = new Map(
    teams.map((team) => [`${team.groupCode}-${team.groupPosition}`, team])
  );

  const matches: MatchRecord[] = [];
  for (const groupCode of [...new Set(teams.map((team) => team.groupCode))]) {
    for (const pattern of GROUP_MATCH_PATTERNS) {
      const homeTeam = teamByKey.get(`${groupCode}-${pattern.homePosition}`);
      const awayTeam = teamByKey.get(`${groupCode}-${pattern.awayPosition}`);

      if (!homeTeam || !awayTeam) {
        continue;
      }

      matches.push({
        id: randomUUID(),
        phase: "GROUP_STAGE",
        roundNumber: pattern.roundNumber,
        groupCode,
        bracketSlot: null,
        homeTeamId: homeTeam.id,
        awayTeamId: awayTeam.id,
        homeScore: null,
        awayScore: null,
        liveHomeScore: null,
        liveAwayScore: null,
        resultType: null,
        winnerTeamId: null,
        loserTeamId: null,
        isManualReview: false,
        status: "pending",
        scoreSource: null,
        scoreSourceRound: null,
        scoreSyncedAt: null,
        liveScoreUpdatedAt: null,
        sourceHomeMatchId: null,
        sourceHomeOutcome: null,
        sourceAwayMatchId: null,
        sourceAwayOutcome: null,
        createdAt: timestamp,
        updatedAt: timestamp
      });
    }
  }

  return {
    adminUsers: [
      {
        id: randomUUID(),
        username: process.env.ADMIN_USERNAME ?? "admin",
        passwordHash,
        createdAt: timestamp,
        updatedAt: timestamp
      }
    ],
    tournament: {
      id: randomUUID(),
      name: "Interacao Champs 2026",
      season: "2026",
      currentPhase: "GROUP_STAGE",
      currentRound: 1,
      registrationOpen: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    teams,
    matches,
    roundControls: []
  };
}

async function replaceDatabaseSnapshot(database: DatabaseRecord) {
  const roundControls = database.roundControls ?? [];

  await prisma.$transaction(async (tx) => {
    const roundControlRepository = (tx as typeof tx & {
      roundControl: {
        deleteMany: () => Promise<unknown>;
        createMany: (args: { data: Array<Record<string, unknown>> }) => Promise<unknown>;
      };
    }).roundControl;

    await tx.match.deleteMany();
    await roundControlRepository.deleteMany();
    await tx.team.deleteMany();
    await tx.tournamentState.deleteMany();
    await tx.adminUser.deleteMany();

    if (database.adminUsers.length > 0) {
      await tx.adminUser.createMany({
        data: database.adminUsers.map((user) => ({
          ...user,
          createdAt: new Date(user.createdAt),
          updatedAt: new Date(user.updatedAt)
        }))
      });
    }

    await tx.tournamentState.create({
      data: {
        ...database.tournament,
        createdAt: new Date(database.tournament.createdAt),
        updatedAt: new Date(database.tournament.updatedAt)
      }
    });

    if (database.teams.length > 0) {
      await tx.team.createMany({
        data: database.teams.map((team) => ({
          ...team,
          createdAt: new Date(team.createdAt),
          updatedAt: new Date(team.updatedAt)
        }))
      });
    }

    if (database.matches.length > 0) {
      await tx.match.createMany({
        data: database.matches.map((match) => ({
          ...match,
          scoreSyncedAt: match.scoreSyncedAt ? new Date(match.scoreSyncedAt) : null,
          liveScoreUpdatedAt: match.liveScoreUpdatedAt ? new Date(match.liveScoreUpdatedAt) : null,
          sourceHomeOutcome: match.sourceHomeOutcome,
          sourceAwayOutcome: match.sourceAwayOutcome,
          createdAt: new Date(match.createdAt),
          updatedAt: new Date(match.updatedAt)
        }))
      });
    }

    if (roundControls.length > 0) {
      await roundControlRepository.createMany({
        data: roundControls.map((control) => ({
          ...control,
          lastCartolaSyncAt: control.lastCartolaSyncAt ? new Date(control.lastCartolaSyncAt) : null,
          lastSnapshotAt: control.lastSnapshotAt ? new Date(control.lastSnapshotAt) : null,
          createdAt: new Date(control.createdAt),
          updatedAt: new Date(control.updatedAt)
        }))
      });
    }
  });
}

export async function initializeDatabase() {
  const tournamentCount = await prisma.tournamentState.count();

  if (tournamentCount > 0) {
    return;
  }

  if (existsSync(legacyDatabasePath)) {
    const content = readFileSync(legacyDatabasePath, "utf-8");
    const legacyDatabase = JSON.parse(content) as DatabaseRecord;
    await replaceDatabaseSnapshot(legacyDatabase);
    return;
  }

  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD ?? "admin123", 10);
  const database = buildSeedDatabase(passwordHash);
  await replaceDatabaseSnapshot(database);
}

export async function readDatabase(): Promise<DatabaseRecord> {
  const roundControlRepository = prisma as typeof prisma & {
    roundControl: {
      findMany: (args: { orderBy: Array<Record<string, "asc" | "desc">> }) => Promise<
        Array<{
          id: string;
          phase: string;
          roundNumber: number;
          isOpen: boolean;
          state: string;
          cartolaRound: number | null;
          lastMarketStatus: number | null;
          lastCartolaSyncAt: Date | null;
          lastSnapshotAt: Date | null;
          lastSyncMessage: string | null;
          createdAt: Date;
          updatedAt: Date;
        }>
      >;
    };
  };

  const [adminUsers, tournament, teams, matches, roundControls] = await Promise.all([
    prisma.adminUser.findMany({
      orderBy: { createdAt: "asc" }
    }),
    prisma.tournamentState.findFirst(),
    prisma.team.findMany({
      orderBy: [{ groupCode: "asc" }, { groupPosition: "asc" }]
    }),
    prisma.match.findMany({
      orderBy: [{ createdAt: "asc" }]
    }),
    roundControlRepository.roundControl.findMany({
      orderBy: [{ phase: "asc" }, { roundNumber: "asc" }]
    })
  ]);

  if (!tournament) {
    throw new Error("TOURNAMENT_NOT_INITIALIZED");
  }

  return {
    adminUsers: adminUsers.map(serializeAdminUser),
    tournament: serializeTournament(tournament),
    teams: teams.map(serializeTeam),
    matches: matches.map(serializeMatch),
    roundControls: roundControls.map(serializeRoundControl)
  };
}

export async function writeDatabase(database: DatabaseRecord) {
  await replaceDatabaseSnapshot(database);
}

export async function withDatabase<T>(
  updater: (database: DatabaseRecord) => T | Promise<T>
): Promise<T> {
  const database = await readDatabase();
  const result = await updater(database);
  await writeDatabase(database);
  return result;
}
