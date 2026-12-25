export type ScreenView = 'menu' | 'gameplay' | 'map' | 'codex';

export type CharacterId = 'evil-nun' | 'cursed-santa' | 'ghost-girl' | 'survivor';

export type ZoneId =
  | 'forest'
  | 'village'
  | 'orphanage'
  | 'church'
  | 'belltower'
  | 'mansion'
  | 'crypt';

export type ZoneStatus = 'cleared' | 'active' | 'locked' | 'final';

export type Difficulty = 'story' | 'normal' | 'nightmare';

export interface GameSettings {
  audioEnabled: boolean;
  volume: number;
  difficulty: Difficulty;
  snowIntensity: 'low' | 'normal' | 'blizzard';
  flashlightTracking: boolean;
}

export interface ChapterInfo {
  id: number;
  code: string;
  title: string;
  zoneId: ZoneId;
  location: string;
  summary: string;
  objectiveHint: string;
}

export interface ZoneData {
  id: ZoneId;
  number: string;
  stepLabel: string;
  shortLabel: string;
  title: string;
  threat: string;
  desc: string;
  items: string;
  next: string;
  leftPct: number;
  topPct: number;
  svgX: number;
  svgY: number;
  defaultStatus: ZoneStatus;
  chapterId: number;
}

export interface CharacterAbility {
  iconName:
    | 'waves'
    | 'footprints'
    | 'ear'
    | 'church'
    | 'bell'
    | 'flame'
    | 'snowflake'
    | 'door-open'
    | 'lightbulb'
    | 'sparkles'
    | 'shield'
    | 'eye'
    | 'flashlight'
    | 'door-closed'
    | 'wind'
    | 'backpack';
  title: string;
  desc: string;
}

export interface CharacterProfile {
  id: CharacterId;
  counter: string;
  code: string;
  roleLabel: string;
  roleTone: 'tertiary' | 'primary' | 'secondary';
  name: string;
  epithet: string;
  badge: string;
  badgeTone: 'error' | 'primary' | 'secondary';
  image: string | null;
  description: string;
  territory: string;
  audio: string;
  countermeasure: string;
  abilities: CharacterAbility[];
}

export interface SaveProgress {
  currentChapter: number;
  unlockedChapters: number;
  clearedZones: ZoneId[];
  activeZone: ZoneId;
  vestryUnlocked: boolean;
  bellSilenced: boolean;
  bestTimeSeconds: number | null;
}

export interface InventoryItem {
  slot: number;
  id: string | null;
  label: string;
  icon: 'flashlight' | 'key' | 'battery' | 'relic' | null;
  usable: boolean;
  description?: string;
}
