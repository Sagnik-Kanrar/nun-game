export type ThemeId = 'mansion' | 'hospital' | 'bunker' | 'hotel';

export type LightingProfile =
  | 'warm_interior'
  | 'cold_fluorescent'
  | 'emergency_red'
  | 'moonlit_noir'
  | 'flicker_horror'
  | 'amber_artdeco';

export interface WindowDef {
  wall: 'north' | 'south' | 'east' | 'west';
  offset: number; // offset along wall from center
  width: number;
  height: number;
  sillHeight: number;
  moonlit?: boolean;
}

export interface RoomDef {
  id: string;
  name: string;
  x: number; // center X
  z: number; // center Z
  width: number;
  depth: number;
  height: number;
  floorY?: number; // elevation of room floor (default 0)
  floorTex: string;
  wallTex: string;
  ceilingTex: string;
  wainscotTex?: string;
  windows?: WindowDef[];
  floorHole?: { minX: number; maxX: number; minZ: number; maxZ: number };
  ceilHole?: { minX: number; maxX: number; minZ: number; maxZ: number };
  skipCeiling?: boolean;
}

export interface DoorDef {
  id: string;
  x: number;
  z: number;
  floorY?: number;
  rotY: number; // 0 = spans X axis (north/south wall), Math.PI/2 = spans Z axis (east/west wall)
  model: string;
  label: string;
  locked?: boolean;
  requiredItem?: string;
  isExit?: boolean;
}

export interface PropDef {
  model: string;
  x: number;
  y: number;
  z: number;
  rotX?: number;
  rotY?: number;
  rotZ?: number;
  scale?: number;
  collide?: boolean;
  colliderSize?: [number, number]; // [halfW, halfD]
  inspectText?: string;
}

export interface LightDef {
  type: 'point' | 'spot';
  x: number;
  y: number;
  z: number;
  color: string;
  intensity: number;
  distance: number;
  decay?: number;
  flicker?: 'none' | 'subtle' | 'broken' | 'emergency_pulse';
  castShadow?: boolean;
  target?: [number, number, number];
  angle?: number;
}

export interface StorytellingDef {
  type: 'papers' | 'broken_glass' | 'water_puddle' | 'dust_motes' | 'wiring_sparks';
  x: number;
  y: number;
  z: number;
  rotY?: number;
  scale?: number;
}

export interface ObjectiveItemDef {
  id: string;
  name: string;
  model: string;
  x: number;
  y: number;
  z: number;
  description: string;
}

export interface WalkableSurfaceDef {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  yStart: number;
  yEnd: number;
  axis: 'x' | 'z' | 'flat';
  dir?: 1 | -1; // 1 = rises toward +axis, -1 = rises toward -axis
}

export interface RugDef {
  x: number;
  z: number;
  width: number;
  depth: number;
  tex: string;
  rotY?: number;
}

export interface ExteriorDef {
  groundTex: string;
  rain?: boolean;
  snow?: boolean;
  size?: number;
}

export interface EscapeMapDef {
  id: string;
  name: string;
  theme: ThemeId;
  subtitle: string;
  description: string;
  difficulty: 'Standard' | 'Hard' | 'Nightmare';
  lightingProfile: LightingProfile;
  fogColor: string;
  fogDensity: number;
  ambientColor: string;
  ambientIntensity: number;
  spawn: { x: number; y: number; z: number; yaw: number };
  escapeObjective: string;
  exterior?: ExteriorDef;
  rooms: RoomDef[];
  doors: DoorDef[];
  props: PropDef[];
  lights: LightDef[];
  storytelling: StorytellingDef[];
  items: ObjectiveItemDef[];
  walkables?: WalkableSurfaceDef[];
  rugs?: RugDef[];
}

export interface AssetManifest {
  version: string;
  generator: string;
  note: string;
  textureSets: Array<{
    name: string;
    resolution: [number, number];
    maps: {
      albedo: string;
      normal: string;
      roughness: string;
      ao: string;
    };
  }>;
  models: Array<{
    name: string;
    category: string;
    filePath: string;
    license: string;
    source: string;
    textures: string[];
    lod: string;
    triangles: number;
    vertices: number;
    sizeBytes: number;
  }>;
}
