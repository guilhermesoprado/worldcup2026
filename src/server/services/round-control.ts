import { randomUUID } from "node:crypto";
import type { Phase } from "../../shared/world-cup.js";
import type { DatabaseRecord, RoundControlRecord } from "../data/store.js";

export type CompetitionPhase = Phase | "GROUP_STAGE";
export type RoundLifecycleState =
  | "scheduled"
  | "live_sync"
  | "awaiting_snapshot"
  | "snapshotted"
  | "homologated";

type RoundMetadataUpdate = {
  cartolaRound?: number | null;
  state?: RoundLifecycleState;
  lastMarketStatus?: number | null;
  lastCartolaSyncAt?: string | null;
  lastSnapshotAt?: string | null;
  lastSyncMessage?: string | null;
};

export function buildDefaultRoundControl(phase: CompetitionPhase, roundNumber: number) {
  return {
    id: null,
    phase,
    roundNumber,
    isOpen: true,
    state: "scheduled" as RoundLifecycleState,
    cartolaRound: null,
    lastMarketStatus: null,
    lastCartolaSyncAt: null,
    lastSnapshotAt: null,
    lastSyncMessage: null,
    createdAt: null,
    updatedAt: null
  };
}

export function getRoundControl(
  database: Pick<DatabaseRecord, "roundControls">,
  phase: CompetitionPhase,
  roundNumber: number
) {
  return (
    database.roundControls.find(
      (control) => control.phase === phase && control.roundNumber === roundNumber
    ) ?? null
  );
}

export function isRoundOpen(
  database: Pick<DatabaseRecord, "roundControls">,
  phase: CompetitionPhase,
  roundNumber: number
) {
  const control = getRoundControl(database, phase, roundNumber);
  return control?.isOpen ?? true;
}

export function setRoundOpenState(
  database: Pick<DatabaseRecord, "roundControls">,
  phase: CompetitionPhase,
  roundNumber: number,
  isOpen: boolean
) {
  const timestamp = new Date().toISOString();
  const existing = getRoundControl(database, phase, roundNumber);

  if (existing) {
    existing.isOpen = isOpen;
    existing.updatedAt = timestamp;
    return existing;
  }

  const created: RoundControlRecord = {
    id: randomUUID(),
    phase,
    roundNumber,
    isOpen,
    state: "scheduled",
    cartolaRound: null,
    lastMarketStatus: null,
    lastCartolaSyncAt: null,
    lastSnapshotAt: null,
    lastSyncMessage: null,
    createdAt: timestamp,
    updatedAt: timestamp
  };

  database.roundControls.push(created);
  return created;
}

export function upsertRoundMetadata(
  database: Pick<DatabaseRecord, "roundControls">,
  phase: CompetitionPhase,
  roundNumber: number,
  updates: RoundMetadataUpdate
) {
  const control =
    getRoundControl(database, phase, roundNumber) ??
    setRoundOpenState(database, phase, roundNumber, true);

  Object.assign(control, updates, {
    updatedAt: new Date().toISOString()
  });

  return control;
}

export function assertRoundIsOpen(
  database: Pick<DatabaseRecord, "roundControls">,
  phase: CompetitionPhase,
  roundNumber: number
) {
  if (!isRoundOpen(database, phase, roundNumber)) {
    throw new Error("ROUND_CLOSED");
  }
}
