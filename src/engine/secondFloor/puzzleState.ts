export interface SecondFloorPuzzleState {
  libraryBookPulled: boolean;
  medicalCabinetUnlocked: boolean;
  musicBoxOpened: boolean;
  jewelryBoxUnlocked: boolean;
  chapelChalicePlaced: boolean;
  nunSecretOpen: boolean;
  nunChestUnlocked: boolean;
}

export function createSecondFloorPuzzleState(): SecondFloorPuzzleState {
  return {
    libraryBookPulled: false,
    medicalCabinetUnlocked: false,
    musicBoxOpened: false,
    jewelryBoxUnlocked: false,
    chapelChalicePlaced: false,
    nunSecretOpen: false,
    nunChestUnlocked: false,
  };
}
