import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { GROUP_MATCH_PATTERNS, SEEDED_TEAMS } from "../src/shared/world-cup.js";

const prisma = new PrismaClient();

async function main() {
  const username = process.env.ADMIN_USERNAME ?? "admin";
  const password = process.env.ADMIN_PASSWORD ?? "admin123";
  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.match.deleteMany();
  await prisma.team.deleteMany();
  await prisma.tournamentState.deleteMany();
  await prisma.adminUser.deleteMany();

  await prisma.adminUser.create({
    data: {
      id: randomUUID(),
      username,
      passwordHash
    }
  });

  await prisma.tournamentState.create({
    data: {
      id: randomUUID(),
      name: "Interacao Champs 2026",
      season: "2026",
      currentPhase: "GROUP_STAGE",
      currentRound: 1,
      registrationOpen: true
    }
  });

  await prisma.team.createMany({
    data: SEEDED_TEAMS.map((team) => ({
      id: randomUUID(),
      cartoleiroName: team.cartoleiroName,
      cartolaTeamName: team.cartolaTeamName,
      cartolaTeamId: team.cartolaTeamId,
      cartolaSlug: null,
      cartolaShieldUrl: null,
      countryName: team.countryName,
      groupCode: team.groupCode,
      groupPosition: team.groupPosition,
      isActive: true
    }))
  });

  const teams = await prisma.team.findMany();

  const teamByKey = new Map(
    teams.map((team) => [`${team.groupCode}-${team.groupPosition}`, team])
  );

  const matches = [];

  for (const groupCode of [...new Set(SEEDED_TEAMS.map((team) => team.groupCode))]) {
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
        homeTeamId: homeTeam.id,
        awayTeamId: awayTeam.id,
        bracketSlot: null,
        homeScore: null,
        awayScore: null,
        resultType: null,
        winnerTeamId: null,
        loserTeamId: null,
        isManualReview: false,
        status: "pending",
        sourceHomeMatchId: null,
        sourceHomeOutcome: null,
        sourceAwayMatchId: null,
        sourceAwayOutcome: null
      });
    }
  }

  await prisma.match.createMany({
    data: matches
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
