export interface BasementPuzzleState {
  // Room 1: Entrance
  entranceBoxSearched: boolean;
  checkpointLogged: boolean;
  // Room 2: Storage
  storageChestUnlocked: boolean;
  storageFuseCollected: boolean;
  storageSecretOpen: boolean;
  // Room 3: Experiment Room
  medicalRecordsCollected: number;
  experimentCabinetUnlocked: boolean;
  experimentDiaryRead: boolean;
  // Room 4: Prison
  prisonCellOpen: boolean;
  prisonFuseCollected: boolean;
  secretPassageOpen: boolean;
  // Room 5: Generator Rooms
  fusesInstalled: number;
  overdriveActive: boolean;
  // Room 6: Water Tunnel
  drainValveTurned: boolean;
  drainGateOpen: boolean;
  // Room 7: Final Chamber
  altarMechanismUnlocked: boolean;
}

export function createBasementPuzzleState(): BasementPuzzleState {
  return {
    entranceBoxSearched: false,
    checkpointLogged: false,
    storageChestUnlocked: false,
    storageFuseCollected: false,
    storageSecretOpen: false,
    medicalRecordsCollected: 0,
    experimentCabinetUnlocked: false,
    experimentDiaryRead: false,
    prisonCellOpen: false,
    prisonFuseCollected: false,
    secretPassageOpen: false,
    fusesInstalled: 0,
    overdriveActive: false,
    drainValveTurned: false,
    drainGateOpen: false,
    altarMechanismUnlocked: false,
  };
}
