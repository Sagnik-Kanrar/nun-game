export type EscapeRouteId = 'main_door' | 'basement' | 'attic';

export type ItemGlowCategory = 'key' | 'mission' | 'puzzle' | 'final_key' | 'document';

export type DifficultyLevel = 'normal' | 'hard' | 'nightmare';

export type ItemModelKind =
  | 'key_brass'
  | 'key_red'
  | 'door_handle'
  | 'fuse'
  | 'diary'
  | 'wrench'
  | 'component'
  | 'symbol'
  | 'rope';

export interface EscapeItemDef {
  id: string;
  name: string;
  category: ItemGlowCategory;
  kind: ItemModelKind;
  route: EscapeRouteId;
  description: string;
  locationHint: string;
  icon: string;
  x: number;
  y: number;
  z: number;
  /** Optional document text opened on inspect */
  readableText?: string;
  /** Optional code revealed inside document */
  revealsCode?: string;
  /** Optional: only visible after a puzzle flag is solved */
  requiresFlag?: string;
}

export interface MissionObjectiveDef {
  id: string;
  route: EscapeRouteId;
  title: string;
  hint: string;
  completedByItemIds?: string[];
  completedByFlags?: string[];
}

export interface EscapeRouteDef {
  id: EscapeRouteId;
  name: string;
  shortName: string;
  subtitle: string;
  endingTitle: string;
  endingSceneLabel: string;
  endingDescription: string;
  objectives: MissionObjectiveDef[];
}

export interface EscapeSaveState {
  mapId: string;
  activeRoute: EscapeRouteId;
  difficulty: DifficultyLevel;
  collectedItemIds: string[];
  flags: string[];
  readDocumentIds: string[];
  selectedItemId: string | null;
  checkpoint: { x: number; y: number; z: number; yaw: number } | null;
  elapsedSeconds: number;
}

export interface MissionSnapshot {
  activeRoute: EscapeRouteId;
  difficulty: DifficultyLevel;
  collectedItemIds: string[];
  flags: string[];
  readDocumentIds: string[];
  selectedItemId: string | null;
  currentObjective: MissionObjectiveDef | null;
  completedCount: number;
  totalCount: number;
  routeObjectives: Array<MissionObjectiveDef & { completed: boolean }>;
  allRouteProgress: Record<EscapeRouteId, { done: number; total: number }>;
  escapedRoute: EscapeRouteId | null;
}

export const GLOW_PALETTE: Record<
  ItemGlowCategory,
  { color: string; emissive: string; emissiveIntensity: number; lightIntensity: number; label: string }
> = {
  key: {
    color: '#d8b45c',
    emissive: '#c89b32',
    emissiveIntensity: 0.42,
    lightIntensity: 0.32,
    label: 'Important Key',
  },
  mission: {
    color: '#6ea8dc',
    emissive: '#3d7ec0',
    emissiveIntensity: 0.38,
    lightIntensity: 0.28,
    label: 'Mission Object',
  },
  puzzle: {
    color: '#a380d8',
    emissive: '#7e55b8',
    emissiveIntensity: 0.44,
    lightIntensity: 0.3,
    label: 'Puzzle Object',
  },
  final_key: {
    color: '#d95858',
    emissive: '#b82e2e',
    emissiveIntensity: 0.48,
    lightIntensity: 0.36,
    label: 'Final Escape Key',
  },
  document: {
    color: '#e6cf74',
    emissive: '#bfa13b',
    emissiveIntensity: 0.34,
    lightIntensity: 0.24,
    label: 'Document',
  },
};

export const DIFFICULTY_MULTIPLIERS: Record<
  DifficultyLevel,
  { label: string; nunSpeed: number; nunHearing: number; nunSight: number; desc: string }
> = {
  normal: {
    label: 'Normal',
    nunSpeed: 0.92,
    nunHearing: 0.85,
    nunSight: 0.9,
    desc: 'Forgiving patrol speed and lower sound sensitivity.',
  },
  hard: {
    label: 'Hard',
    nunSpeed: 1.12,
    nunHearing: 1.18,
    nunSight: 1.12,
    desc: 'Faster pursuit and keener hearing for doors and footsteps.',
  },
  nightmare: {
    label: 'Nightmare',
    nunSpeed: 1.28,
    nunHearing: 1.4,
    nunSight: 1.3,
    desc: 'Relentless hunter. Every mistake draws her close.',
  },
};
