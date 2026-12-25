import type {
  DoorDef,
  EscapeMapDef,
  LightDef,
  LightingProfile,
  PropDef,
  RoomDef,
  StorytellingDef,
  ThemeId,
} from '../types/map';

interface WingBlueprint {
  id: string;
  name: string;
  theme: ThemeId;
  subtitle: string;
  topology: number; // 0..6 distinct architectural layouts
  lightingProfile: LightingProfile;
  difficulty: 'Standard' | 'Hard' | 'Nightmare';
  seed: number;
  specialty?: 'school' | 'museum' | 'prison' | 'lab' | 'cabin' | 'factory' | 'metro' | 'mall' | 'vault' | 'arctic' | 'submarine' | 'railway' | 'mine' | 'orphanage' | 'gov';
  exteriorType?: 'rain_mud' | 'snow_ice';
}

const BLUEPRINTS: WingBlueprint[] = [
  // Exact 16 Named Maps from Section 3 (completing all 20 with the 4 Flagships)
  { id: 'school-boarding', name: 'Abandoned Boarding School', theme: 'mansion', subtitle: 'Classrooms, Headmaster Study & Dormitory', topology: 2, lightingProfile: 'flicker_horror', difficulty: 'Standard', seed: 101, specialty: 'school', exteriorType: 'rain_mud' },
  { id: 'museum-historical', name: 'Old Historical Museum', theme: 'hotel', subtitle: 'Marble Rotunda, Relic Hall & Archive', topology: 0, lightingProfile: 'amber_artdeco', difficulty: 'Standard', seed: 102, specialty: 'museum', exteriorType: 'rain_mud' },
  { id: 'prison-underground', name: 'Underground Prison', theme: 'bunker', subtitle: 'Cell Block C, Warden Office & Isolation', topology: 4, lightingProfile: 'emergency_red', difficulty: 'Nightmare', seed: 103, specialty: 'prison' },
  { id: 'lab-research', name: 'Abandoned Research Laboratory', theme: 'hospital', subtitle: 'Containment Wing, Observation & Bio-Lab', topology: 2, lightingProfile: 'cold_fluorescent', difficulty: 'Hard', seed: 104, specialty: 'lab' },
  { id: 'cabin-mountain', name: 'Mountain Cabin', theme: 'mansion', subtitle: 'Snowbound Timber Lodge & Cellar', topology: 1, lightingProfile: 'warm_interior', difficulty: 'Standard', seed: 105, specialty: 'cabin', exteriorType: 'snow_ice' },
  { id: 'factory-abandoned', name: 'Abandoned Factory', theme: 'bunker', subtitle: 'Assembly Floor, Boiler Room & Foreman Loft', topology: 6, lightingProfile: 'flicker_horror', difficulty: 'Hard', seed: 106, specialty: 'factory', exteriorType: 'rain_mud' },
  { id: 'metro-underground', name: 'Underground Metro Station', theme: 'bunker', subtitle: 'Ticket Concourse, Platform B & Control Booth', topology: 5, lightingProfile: 'cold_fluorescent', difficulty: 'Hard', seed: 107, specialty: 'metro' },
  { id: 'estate-ancient', name: 'Ancient Mansion Estate', theme: 'mansion', subtitle: 'Stone Courtyard, Banquet Wing & Wine Vault', topology: 6, lightingProfile: 'moonlit_noir', difficulty: 'Nightmare', seed: 108, exteriorType: 'rain_mud' },
  { id: 'mall-abandoned', name: 'Abandoned Shopping Mall', theme: 'hotel', subtitle: 'Atrium Concourse, Boutiques & Security', topology: 0, lightingProfile: 'flicker_horror', difficulty: 'Standard', seed: 109, specialty: 'mall' },
  { id: 'vault-bank', name: 'Underground Bank Vault', theme: 'bunker', subtitle: 'Teller Hall, Safety Deposit & Bullion Core', topology: 5, lightingProfile: 'amber_artdeco', difficulty: 'Nightmare', seed: 110, specialty: 'vault' },
  { id: 'arctic-station', name: 'Arctic Research Station', theme: 'hospital', subtitle: 'Blizzard Outpost, Comms & Cryo-Storage', topology: 3, lightingProfile: 'cold_fluorescent', difficulty: 'Hard', seed: 111, specialty: 'arctic', exteriorType: 'snow_ice' },
  { id: 'submarine-abandoned', name: 'Abandoned Submarine', theme: 'bunker', subtitle: 'Torpedo Bay, Control Room & Reactor Hull', topology: 5, lightingProfile: 'emergency_red', difficulty: 'Nightmare', seed: 112, specialty: 'submarine' },
  { id: 'railway-station', name: 'Old Railway Station', theme: 'hotel', subtitle: 'Waiting Hall, Ticket Office & Signal Tower', topology: 1, lightingProfile: 'warm_interior', difficulty: 'Standard', seed: 113, specialty: 'railway', exteriorType: 'rain_mud' },
  { id: 'mining-facility', name: 'Underground Mining Facility', theme: 'bunker', subtitle: 'Shaft Elevator, Ore Crushing & Tunnel 4', topology: 3, lightingProfile: 'flicker_horror', difficulty: 'Hard', seed: 114, specialty: 'mine' },
  { id: 'orphanage-abandoned', name: 'Abandoned Orphanage', theme: 'mansion', subtitle: 'Dormitory Hall, Matron Office & Playroom', topology: 4, lightingProfile: 'moonlit_noir', difficulty: 'Hard', seed: 115, specialty: 'orphanage', exteriorType: 'rain_mud' },
  { id: 'facility-government', name: 'Secret Government Facility', theme: 'bunker', subtitle: 'Black-Site Sector 7, Briefing & Server Core', topology: 2, lightingProfile: 'emergency_red', difficulty: 'Nightmare', seed: 116, specialty: 'gov' },

  // Additional curated variations (bringing total library to 32 maps)
  { id: 'mansion-west-conservatory', name: 'Ashford Conservatory', theme: 'mansion', subtitle: 'Moonlit Glasshouse & Portrait Gallery', topology: 0, lightingProfile: 'moonlit_noir', difficulty: 'Standard', seed: 11, exteriorType: 'rain_mud' },
  { id: 'mansion-archive-wing', name: 'Ravenscroft Archive', theme: 'mansion', subtitle: 'Twin-Corridor Private Library', topology: 2, lightingProfile: 'warm_interior', difficulty: 'Hard', seed: 12 },
  { id: 'mansion-servant-quarters', name: 'Holloway Servant Wing', theme: 'mansion', subtitle: 'L-Shaped Cellar & Pantry', topology: 1, lightingProfile: 'flicker_horror', difficulty: 'Hard', seed: 13 },
  { id: 'hospital-morgue-wing', name: 'Mercy Sub-Basement Morgue', theme: 'hospital', subtitle: 'Cold-Storage & Autopsy Wing', topology: 1, lightingProfile: 'cold_fluorescent', difficulty: 'Hard', seed: 21 },
  { id: 'hospital-psychiatric-b', name: 'Ward 4B Psychiatric', theme: 'hospital', subtitle: 'Cruciform Isolation Cells', topology: 0, lightingProfile: 'flicker_horror', difficulty: 'Nightmare', seed: 22 },
  { id: 'hospital-radiology-lab', name: 'St. Claire Radiology', theme: 'hospital', subtitle: 'Twin-Corridor Imaging Suite', topology: 2, lightingProfile: 'emergency_red', difficulty: 'Hard', seed: 23 },
  { id: 'bunker-comms-silo', name: 'Outpost Echo-7 Comms', theme: 'bunker', subtitle: 'Cruciform Signal & Relay Hub', topology: 0, lightingProfile: 'emergency_red', difficulty: 'Hard', seed: 31 },
  { id: 'bunker-coolant-tunnels', name: 'Sector 4 Coolant Ducts', theme: 'bunker', subtitle: 'L-Shaped Pipe & Valve Wing', topology: 1, lightingProfile: 'flicker_horror', difficulty: 'Nightmare', seed: 32 },
  { id: 'bunker-ordnance-vault', name: 'Bastion Ordnance Vault', theme: 'bunker', subtitle: 'Twin-Corridor Munitions Bay', topology: 2, lightingProfile: 'cold_fluorescent', difficulty: 'Hard', seed: 33 },
  { id: 'hotel-penthouse-west', name: 'The Astor Penthouse', theme: 'hotel', subtitle: 'Cruciform Roofline Suites', topology: 0, lightingProfile: 'amber_artdeco', difficulty: 'Standard', seed: 41 },
  { id: 'hotel-service-corridor', name: 'Continental Service Wing', theme: 'hotel', subtitle: 'L-Shaped Staff & Linen Hall', topology: 1, lightingProfile: 'flicker_horror', difficulty: 'Hard', seed: 42 },
  { id: 'hotel-ballroom-foyer', name: 'Imperial Ballroom Annex', theme: 'hotel', subtitle: 'Twin-Corridor VIP Lounges', topology: 2, lightingProfile: 'warm_interior', difficulty: 'Standard', seed: 43 },
];

function seededRng(seed: number): () => number {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function getThemeTextures(theme: ThemeId): {
  floor: string;
  wall: string;
  ceil: string;
  wainscot?: string;
  doorModel: string;
  itemName: string;
  itemModel: string;
} {
  switch (theme) {
    case 'mansion':
      return {
        floor: 'mansion_wood_parquet',
        wall: 'mansion_wallpaper_damask',
        ceil: 'mansion_plaster_ceiling',
        wainscot: 'mansion_wainscoting',
        doorModel: 'door_mansion_ornate',
        itemName: 'Ornate Manor Key',
        itemModel: 'key_brass',
      };
    case 'hospital':
      return {
        floor: 'hospital_tile_floor',
        wall: 'hospital_wall_paint',
        ceil: 'hospital_ceiling_acoustic',
        doorModel: 'door_hospital_double',
        itemName: 'Ward Access Keycard',
        itemModel: 'keycard_access',
      };
    case 'bunker':
      return {
        floor: 'bunker_metal_floorplate',
        wall: 'bunker_concrete_reinforced',
        ceil: 'bunker_steel_painted',
        doorModel: 'door_bunker_blast',
        itemName: 'Reactor Override Fuse',
        itemModel: 'fuse_box_fuse',
      };
    case 'hotel':
      return {
        floor: 'hotel_carpet_ornate',
        wall: 'hotel_wall_striped',
        ceil: 'mansion_plaster_ceiling',
        wainscot: 'hotel_wood_mahogany',
        doorModel: 'door_hotel_suite',
        itemName: 'Master Suite Key',
        itemModel: 'key_brass',
      };
  }
}

function getLightingConfig(profile: LightingProfile): {
  fogColor: string;
  fogDensity: number;
  ambientColor: string;
  ambientIntensity: number;
  mainColor: string;
  accentColor: string;
  flicker: LightDef['flicker'];
} {
  switch (profile) {
    case 'warm_interior':
      return { fogColor: '#0c0908', fogDensity: 0.038, ambientColor: '#2d231d', ambientIntensity: 0.35, mainColor: '#ffbe73', accentColor: '#ff7d3b', flicker: 'subtle' };
    case 'cold_fluorescent':
      return { fogColor: '#070f12', fogDensity: 0.046, ambientColor: '#1c3036', ambientIntensity: 0.30, mainColor: '#bfefff', accentColor: '#88e0d8', flicker: 'broken' };
    case 'emergency_red':
      return { fogColor: '#100505', fogDensity: 0.048, ambientColor: '#291212', ambientIntensity: 0.24, mainColor: '#ff3b2e', accentColor: '#ff9642', flicker: 'emergency_pulse' };
    case 'moonlit_noir':
      return { fogColor: '#070a14', fogDensity: 0.042, ambientColor: '#1b243b', ambientIntensity: 0.28, mainColor: '#8db4f2', accentColor: '#ffd499', flicker: 'none' };
    case 'flicker_horror':
      return { fogColor: '#08090a', fogDensity: 0.052, ambientColor: '#1c1f24', ambientIntensity: 0.22, mainColor: '#d9e4e8', accentColor: '#ff4838', flicker: 'broken' };
    case 'amber_artdeco':
      return { fogColor: '#120b09', fogDensity: 0.036, ambientColor: '#36231a', ambientIntensity: 0.38, mainColor: '#ffc278', accentColor: '#ff9e4a', flicker: 'subtle' };
  }
}

function buildTopology(
  bp: WingBlueprint,
  tex: ReturnType<typeof getThemeTextures>
): { rooms: RoomDef[]; doors: DoorDef[]; spawn: { x: number; y: number; z: number; yaw: number }; itemRoomIdx: number } {
  const mkRoom = (id: string, name: string, x: number, z: number, w: number, d: number, h = 3.4, win?: RoomDef['windows']): RoomDef => ({
    id,
    name,
    x,
    z,
    width: w,
    depth: d,
    height: h,
    floorTex: tex.floor,
    wallTex: tex.wall,
    ceilingTex: tex.ceil,
    wainscotTex: tex.wainscot,
    windows: win,
  });

  const t = bp.topology % 7;
  if (t === 0) {
    // Cruciform: Central Hub + West, East, North
    return {
      rooms: [
        mkRoom('hub', 'Central Hall', 0, 0, 7, 8, 3.6),
        mkRoom('west', 'West Chamber', -7, 0, 7, 6, 3.4, [{ wall: 'west', offset: 0, width: 1.6, height: 1.8, sillHeight: 0.85, moonlit: true }]),
        mkRoom('east', 'East Chamber', 7, 0, 7, 6, 3.4, [{ wall: 'east', offset: 0, width: 1.6, height: 1.8, sillHeight: 0.85, moonlit: true }]),
        mkRoom('north', 'North Sanctum', 0, -7.5, 7, 7, 3.5),
      ],
      doors: [
        { id: 'exit', x: 0, z: 4.0, rotY: 0, model: tex.doorModel, label: 'Main Exit', locked: true, requiredItem: tex.itemName, isExit: true },
        { id: 'd_w', x: -3.5, z: 0, rotY: Math.PI / 2, model: tex.doorModel, label: 'West Wing Door' },
        { id: 'd_e', x: 3.5, z: 0, rotY: Math.PI / 2, model: tex.doorModel, label: 'East Wing Door' },
        { id: 'd_n', x: 0, z: -4.0, rotY: 0, model: tex.doorModel, label: 'North Sanctum Door' },
      ],
      spawn: { x: 0, y: 1.68, z: 2.5, yaw: 0 },
      itemRoomIdx: 3,
    };
  }
  if (t === 1) {
    // L-Shaped Gallery
    return {
      rooms: [
        mkRoom('entry', 'Entry Vestibule', 0, 0, 6, 8, 3.4, [{ wall: 'west', offset: 0, width: 1.4, height: 1.8, sillHeight: 0.85, moonlit: true }]),
        mkRoom('gallery', 'Long Gallery', 0, -8.5, 5, 9, 3.4),
        mkRoom('corner', 'Corner Vault', 6.5, -9.5, 8, 7, 3.4, [{ wall: 'east', offset: 0, width: 1.8, height: 1.8, sillHeight: 0.85, moonlit: true }]),
      ],
      doors: [
        { id: 'exit', x: 0, z: 4.0, rotY: 0, model: tex.doorModel, label: 'Exit Gate', locked: true, requiredItem: tex.itemName, isExit: true },
        { id: 'd_g', x: 0, z: -4.0, rotY: 0, model: tex.doorModel, label: 'Gallery Door' },
        { id: 'd_c', x: 2.5, z: -9.5, rotY: Math.PI / 2, model: tex.doorModel, label: 'Vault Door' },
      ],
      spawn: { x: 0, y: 1.68, z: 2.4, yaw: 0 },
      itemRoomIdx: 2,
    };
  }
  if (t === 2) {
    // Twin-Corridor Loop
    return {
      rooms: [
        mkRoom('south', 'South Reception', 0, 4.5, 10, 5, 3.5),
        mkRoom('west_corr', 'West Corridor', -3.5, -2.5, 3.4, 9, 3.2),
        mkRoom('east_corr', 'East Corridor', 3.5, -2.5, 3.4, 9, 3.2),
        mkRoom('north_vault', 'North Archive', 0, -9.5, 10, 5, 3.5, [{ wall: 'north', offset: 0, width: 2.0, height: 1.8, sillHeight: 0.85, moonlit: true }]),
      ],
      doors: [
        { id: 'exit', x: 0, z: 7.0, rotY: 0, model: tex.doorModel, label: 'Perimeter Exit', locked: true, requiredItem: tex.itemName, isExit: true },
        { id: 'd_sw', x: -3.5, z: 2.0, rotY: 0, model: tex.doorModel, label: 'West Passage' },
        { id: 'd_se', x: 3.5, z: 2.0, rotY: 0, model: tex.doorModel, label: 'East Passage' },
        { id: 'd_nw', x: -3.5, z: -7.0, rotY: 0, model: tex.doorModel, label: 'Archive West Door' },
        { id: 'd_ne', x: 3.5, z: -7.0, rotY: 0, model: tex.doorModel, label: 'Archive East Door' },
      ],
      spawn: { x: 0, y: 1.68, z: 5.5, yaw: 0 },
      itemRoomIdx: 3,
    };
  }
  if (t === 3) {
    // Stepped Cascade
    return {
      rooms: [
        mkRoom('step1', 'Lower Chamber', 0, 0, 6, 7, 3.4),
        mkRoom('step2', 'Mid-Level Hall', 6.5, -2.0, 7, 7, 3.4, [{ wall: 'east', offset: 0, width: 1.6, height: 1.8, sillHeight: 0.85, moonlit: true }]),
        mkRoom('step3', 'Upper Sanctum', 6.5, -9.0, 7, 7, 3.6),
      ],
      doors: [
        { id: 'exit', x: 0, z: 3.5, rotY: 0, model: tex.doorModel, label: 'Lower Exit', locked: true, requiredItem: tex.itemName, isExit: true },
        { id: 'd_12', x: 3.0, z: -1.5, rotY: Math.PI / 2, model: tex.doorModel, label: 'Mid-Hall Door' },
        { id: 'd_23', x: 6.5, z: -5.5, rotY: 0, model: tex.doorModel, label: 'Sanctum Door' },
      ],
      spawn: { x: 0, y: 1.68, z: 2.1, yaw: 0 },
      itemRoomIdx: 2,
    };
  }
  if (t === 4) {
    // T-Junction Complex
    return {
      rooms: [
        mkRoom('spine', 'Main Spine Corridor', 0, 0, 4.4, 13, 3.2),
        mkRoom('left_wing', 'West Terminal', -5.7, -3.5, 7, 6, 3.4, [{ wall: 'west', offset: 0, width: 1.6, height: 1.8, sillHeight: 0.85, moonlit: true }]),
        mkRoom('right_wing', 'East Terminal', 5.7, -3.5, 7, 6, 3.4, [{ wall: 'east', offset: 0, width: 1.6, height: 1.8, sillHeight: 0.85, moonlit: true }]),
      ],
      doors: [
        { id: 'exit', x: 0, z: 6.5, rotY: 0, model: tex.doorModel, label: 'Spine Exit', locked: true, requiredItem: tex.itemName, isExit: true },
        { id: 'd_l', x: -2.2, z: -3.5, rotY: Math.PI / 2, model: tex.doorModel, label: 'West Terminal Door' },
        { id: 'd_r', x: 2.2, z: -3.5, rotY: Math.PI / 2, model: tex.doorModel, label: 'East Terminal Door' },
      ],
      spawn: { x: 0, y: 1.68, z: 5.0, yaw: 0 },
      itemRoomIdx: 2,
    };
  }
  if (t === 5) {
    // Three-Room Enfilade
    return {
      rooms: [
        mkRoom('r1', 'Ante-Chamber', 0, 0, 7, 6, 3.5),
        mkRoom('r2', 'Central Salon', 0, -6.5, 8, 7, 3.6, [{ wall: 'west', offset: 0, width: 1.8, height: 2.0, sillHeight: 0.8, moonlit: true }]),
        mkRoom('r3', 'Deep Vault', 0, -13.5, 7, 7, 3.5, [{ wall: 'north', offset: 0, width: 1.8, height: 2.0, sillHeight: 0.8, moonlit: true }]),
      ],
      doors: [
        { id: 'exit', x: 0, z: 3.0, rotY: 0, model: tex.doorModel, label: 'Outer Exit', locked: true, requiredItem: tex.itemName, isExit: true },
        { id: 'd_12', x: 0, z: -3.0, rotY: 0, model: tex.doorModel, label: 'Salon Double Door' },
        { id: 'd_23', x: 0, z: -10.0, rotY: 0, model: tex.doorModel, label: 'Vault Door' },
      ],
      spawn: { x: 0, y: 1.68, z: 1.8, yaw: 0 },
      itemRoomIdx: 2,
    };
  }
  // Quad-Wing Atrium
  return {
    rooms: [
      mkRoom('atrium', 'Central Atrium', 0, 0, 8, 8, 3.8),
      mkRoom('nw', 'Northwest Wing', -7.5, -1.5, 7, 6, 3.4),
      mkRoom('ne', 'Northeast Wing', 7.5, -1.5, 7, 6, 3.4),
      mkRoom('north_hall', 'Observatory Hall', 0, -7.5, 8, 7, 3.6, [{ wall: 'north', offset: 0, width: 2.2, height: 2.0, sillHeight: 0.8, moonlit: true }]),
    ],
    doors: [
      { id: 'exit', x: 0, z: 4.0, rotY: 0, model: tex.doorModel, label: 'Atrium Exit', locked: true, requiredItem: tex.itemName, isExit: true },
      { id: 'd_nw', x: -4.0, z: -1.5, rotY: Math.PI / 2, model: tex.doorModel, label: 'Northwest Door' },
      { id: 'd_ne', x: 4.0, z: -1.5, rotY: Math.PI / 2, model: tex.doorModel, label: 'Northeast Door' },
      { id: 'd_nh', x: 0, z: -4.0, rotY: 0, model: tex.doorModel, label: 'Observatory Door' },
    ],
    spawn: { x: 0, y: 1.68, z: 2.6, yaw: 0 },
    itemRoomIdx: 3,
  };
}

function populateRoomProps(
  room: RoomDef,
  theme: ThemeId,
  isEntry: boolean,
  rng: () => number,
  specialty?: WingBlueprint['specialty']
): PropDef[] {
  const props: PropDef[] = [];
  const ox = room.x;
  const oz = room.z;
  const hw = room.width / 2 - 0.8;
  const hd = room.depth / 2 - 0.8;

  if (specialty === 'school' || specialty === 'orphanage') {
    props.push({ model: 'chandelier_crystal', x: ox, y: room.height, z: oz });
    props.push({ model: 'school_desk_chair', x: ox - 0.9, y: 0, z: oz - 0.6, collide: true, colliderSize: [0.4, 0.5] });
    props.push({ model: 'school_desk_chair', x: ox + 0.9, y: 0, z: oz - 0.6, collide: true, colliderSize: [0.4, 0.5] });
    props.push({ model: 'bookshelf_filled', x: ox - hw + 0.25, y: 0, z: oz, rotY: Math.PI / 2, collide: true, colliderSize: [0.35, 0.75] });
    return props;
  }
  if (specialty === 'museum') {
    props.push({ model: 'chandelier_crystal', x: ox, y: room.height, z: oz });
    props.push({ model: 'display_case_museum', x: ox, y: 0, z: oz, collide: true, colliderSize: [0.65, 0.4] });
    props.push({ model: 'pillar_classical', x: ox - hw + 0.4, y: 0, z: oz - hd + 0.4, collide: true, colliderSize: [0.35, 0.35] });
    props.push({ model: 'painting_framed', x: ox + hw - 0.05, y: 2.0, z: oz, rotY: -Math.PI / 2 });
    return props;
  }
  if (specialty === 'prison') {
    props.push({ model: 'bunker_light_cage', x: ox - hw + 0.05, y: 2.3, z: oz, rotY: Math.PI / 2 });
    props.push({ model: 'prison_cell_bars', x: ox, y: 0, z: oz - hd + 0.3, collide: true, colliderSize: [1.2, 0.2] });
    props.push({ model: 'crate_wooden_debris', x: ox + hw - 0.5, y: 0, z: oz + 0.5, collide: true, colliderSize: [0.5, 0.5] });
    return props;
  }
  if (specialty === 'factory' || specialty === 'mine' || specialty === 'submarine' || specialty === 'metro') {
    props.push({ model: 'vent_duct', x: ox, y: room.height - 0.25, z: oz, rotY: rng() > 0.5 ? 0 : Math.PI / 2 });
    props.push({ model: 'pipe_assembly', x: ox + hw - 0.2, y: 2.2, z: oz, rotY: Math.PI / 2 });
    props.push({ model: 'crate_wooden_debris', x: ox - hw + 0.55, y: 0, z: oz + 0.4, collide: true, colliderSize: [0.5, 0.5] });
    props.push({ model: 'barrel_hazard', x: ox + hw - 0.45, y: 0, z: oz - 0.5, collide: true, colliderSize: [0.35, 0.35] });
    if (!isEntry) {
      props.push({ model: 'control_console', x: ox, y: 0, z: oz - hd + 0.45, collide: true, colliderSize: [0.95, 0.45] });
    }
    return props;
  }

  if (theme === 'mansion') {
    props.push({ model: 'chandelier_crystal', x: ox, y: room.height, z: oz });
    if (!isEntry) {
      props.push({ model: 'bookshelf_filled', x: ox - hw + 0.25, y: 0, z: oz, rotY: Math.PI / 2, collide: true, colliderSize: [0.35, 0.75] });
      props.push({ model: 'armchair_victorian', x: ox + hw - 0.6, y: 0, z: oz - hd + 0.6, rotY: -0.7, collide: true, colliderSize: [0.45, 0.45] });
      if (rng() > 0.4) {
        props.push({ model: 'fireplace_marble', x: ox, y: 0, z: oz - hd + 0.2, collide: true, colliderSize: [1.1, 0.4] });
      } else {
        props.push({ model: 'table_dining_ornate', x: ox + 0.4, y: 0, z: oz, collide: true, colliderSize: [1.1, 0.55] });
        props.push({ model: 'chair_wooden', x: ox + 0.4, y: 0.23, z: oz + 0.9, rotX: 1.45, rotY: rng() * 2, inspectText: 'An overturned chair — signs of a hasty departure.' });
      }
    } else {
      props.push({ model: 'cabinet_antique', x: ox + hw - 0.3, y: 0, z: oz, rotY: -Math.PI / 2, collide: true, colliderSize: [0.4, 0.7] });
      props.push({ model: 'painting_framed', x: ox - hw + 0.05, y: 2.0, z: oz + 0.8, rotY: Math.PI / 2 });
    }
  } else if (theme === 'hospital') {
    props.push({ model: 'ceiling_light_fluorescent', x: ox, y: room.height, z: oz, rotY: rng() > 0.5 ? 0 : Math.PI / 2 });
    if (!isEntry) {
      props.push({ model: 'hospital_bed', x: ox - hw + 0.9, y: 0, z: oz - 0.6, rotY: Math.PI / 2, collide: true, colliderSize: [1.05, 0.55] });
      props.push({ model: 'medical_monitor', x: ox - hw + 1.1, y: 0, z: oz + 0.8, rotY: 1.2, collide: true, colliderSize: [0.35, 0.35] });
      props.push({ model: 'medical_cabinet', x: ox + hw - 0.3, y: 0, z: oz - hd + 0.6, rotY: -Math.PI / 2, collide: true, colliderSize: [0.35, 0.55] });
      if (rng() > 0.45) {
        props.push({ model: 'wheelchair', x: ox + 0.6, y: 0, z: oz + 0.4, rotY: rng() * 3, collide: true, colliderSize: [0.4, 0.4] });
      }
    } else {
      props.push({ model: 'storage_cart', x: ox + hw - 0.5, y: 0, z: oz - 0.5, rotY: 0.3, collide: true, colliderSize: [0.5, 0.35] });
    }
  } else if (theme === 'bunker') {
    props.push({ model: 'vent_duct', x: ox, y: room.height - 0.25, z: oz, rotY: rng() > 0.5 ? 0 : Math.PI / 2 });
    props.push({ model: 'bunker_light_cage', x: ox - hw + 0.05, y: 2.3, z: oz, rotY: Math.PI / 2 });
    if (!isEntry) {
      props.push({ model: 'control_console', x: ox, y: 0, z: oz - hd + 0.45, collide: true, colliderSize: [0.95, 0.45] });
      props.push({ model: 'barrel_hazard', x: ox + hw - 0.4, y: 0, z: oz + hd - 0.4, collide: true, colliderSize: [0.35, 0.35] });
      props.push({ model: 'pipe_assembly', x: ox + hw - 0.2, y: 2.2, z: oz, rotY: Math.PI / 2 });
    } else {
      props.push({ model: 'electrical_panel', x: ox + hw - 0.05, y: 1.4, z: oz, rotY: -Math.PI / 2 });
      props.push({ model: 'barrel_hazard', x: ox - hw + 0.4, y: 0, z: oz + hd - 0.4, collide: true, colliderSize: [0.35, 0.35] });
    }
  } else {
    props.push({ model: 'wall_sconce', x: ox - hw + 0.05, y: 2.0, z: oz, rotY: Math.PI / 2 });
    if (!isEntry) {
      props.push({ model: 'hotel_bed_queen', x: ox + hw - 0.9, y: 0, z: oz - hd + 1.0, collide: true, colliderSize: [0.9, 1.1] });
      props.push({ model: 'armchair_victorian', x: ox - hw + 0.6, y: 0, z: oz + 0.5, rotY: 0.7, collide: true, colliderSize: [0.45, 0.45] });
      props.push({ model: 'suitcase_vintage', x: ox - hw + 1.2, y: 0, z: oz - 0.6, rotY: rng() * 2 });
    } else {
      props.push({ model: 'luggage_cart', x: ox + hw - 0.6, y: 0, z: oz - 0.4, rotY: -0.4, collide: true, colliderSize: [0.45, 0.65] });
      props.push({ model: 'sofa_chesterfield', x: ox - hw + 0.6, y: 0, z: oz, rotY: Math.PI / 2, collide: true, colliderSize: [0.5, 1.1] });
    }
  }

  return props;
}

export function generateMapVariations(): EscapeMapDef[] {
  return BLUEPRINTS.map((bp) => {
    const rng = seededRng(bp.seed);
    const tex = getThemeTextures(bp.theme);
    const lightCfg = getLightingConfig(bp.lightingProfile);
    const topo = buildTopology(bp, tex);

    const props: PropDef[] = [];
    const lights: LightDef[] = [];
    const storytelling: StorytellingDef[] = [];

    topo.rooms.forEach((room, idx) => {
      props.push(...populateRoomProps(room, bp.theme, idx === 0, rng, bp.specialty));
      lights.push({
        type: 'point',
        x: room.x,
        y: room.height - 0.55,
        z: room.z,
        color: idx % 2 === 0 ? lightCfg.mainColor : lightCfg.accentColor,
        intensity: idx === 0 ? 3.8 : 3.2,
        distance: 10,
        flicker: idx === 1 ? lightCfg.flicker : 'subtle',
        castShadow: idx === 0 || idx === topo.itemRoomIdx,
      });

      if (idx === 0) {
        storytelling.push({ type: 'dust_motes', x: room.x, y: 0.4, z: room.z, scale: 1.3 });
      } else if (idx === 1) {
        storytelling.push({ type: rng() > 0.5 ? 'papers' : 'broken_glass', x: room.x + 0.4, y: 0, z: room.z + 0.4 });
      } else {
        storytelling.push({
          type: bp.theme === 'bunker' ? 'wiring_sparks' : 'water_puddle',
          x: room.x - 0.5,
          y: bp.theme === 'bunker' ? 2.2 : 0,
          z: room.z,
        });
      }
    });

    const itemRoom = topo.rooms[topo.itemRoomIdx];
    const itemX = itemRoom.x;
    const itemZ = itemRoom.z + itemRoom.depth * 0.18;

    const exterior = bp.exteriorType
      ? {
          groundTex: bp.exteriorType === 'snow_ice' ? 'exterior_snow_ice' : 'exterior_ground_mud',
          rain: bp.exteriorType === 'rain_mud',
          snow: bp.exteriorType === 'snow_ice',
          size: 64,
        }
      : undefined;

    if (exterior) {
      props.push({ model: 'tree_dead_twisted', x: -8.5, y: 0, z: 9.5, collide: true, colliderSize: [0.5, 0.5] });
      props.push({ model: 'street_lamp_victorian', x: 2.5, y: 0, z: 7.5, collide: true, colliderSize: [0.3, 0.3] });
    }

    // Add multi-floor architecture (2F Upper Floor, 3F Attic, B1 Basement) to every generated map
    const anchor = topo.rooms[0];
    const upperRoom: RoomDef = {
      id: `${bp.id}-upper`,
      name: `2F Upper Gallery`,
      x: anchor.x,
      z: anchor.z - 5,
      width: 7,
      depth: 7,
      height: 3.4,
      floorY: 3.6,
      floorTex: tex.floor,
      wallTex: tex.wall,
      ceilingTex: tex.ceil,
      wainscotTex: tex.wainscot,
      windows: [{ wall: 'north', offset: 0, width: 1.5, height: 1.6, sillHeight: 0.9, moonlit: true }],
    };
    const atticRoom: RoomDef = {
      id: `${bp.id}-attic`,
      name: `3F Attic Loft`,
      x: anchor.x,
      z: anchor.z - 12,
      width: 6,
      depth: 6,
      height: 3.0,
      floorY: 7.2,
      floorTex: tex.floor,
      wallTex: tex.wall,
      ceilingTex: tex.ceil,
    };
    const basementRoom: RoomDef = {
      id: `${bp.id}-basement`,
      name: `B1 Underground Sub-Level`,
      x: anchor.x,
      z: anchor.z - 6,
      width: 8,
      depth: 8,
      height: 3.2,
      floorY: -3.4,
      floorTex: bp.theme === 'bunker' ? 'bunker_concrete_reinforced' : 'exterior_stone_moss',
      wallTex: 'brick_aged',
      ceilingTex: 'bunker_concrete_reinforced',
    };

    const allRooms = [...topo.rooms, upperRoom, atticRoom, basementRoom];
    lights.push(
      { type: 'point', x: upperRoom.x, y: 3.6 + 2.8, z: upperRoom.z, color: lightCfg.mainColor, intensity: 1.4, distance: 9, flicker: 'subtle' },
      { type: 'point', x: atticRoom.x, y: 7.2 + 2.5, z: atticRoom.z, color: '#ffae66', intensity: 1.1, distance: 8, flicker: 'broken' },
      { type: 'point', x: basementRoom.x, y: -3.4 + 2.7, z: basementRoom.z, color: '#dc2626', intensity: 1.3, distance: 9, flicker: 'emergency_pulse' }
    );

    return {
      id: bp.id,
      name: bp.name,
      theme: bp.theme,
      subtitle: bp.subtitle,
      description: `A distinct ${bp.theme} environment (${bp.subtitle.toLowerCase()}) under ${bp.lightingProfile.replace(/_/g, ' ')} lighting.`,
      difficulty: bp.difficulty,
      lightingProfile: bp.lightingProfile,
      fogColor: lightCfg.fogColor,
      fogDensity: lightCfg.fogDensity,
      ambientColor: lightCfg.ambientColor,
      ambientIntensity: lightCfg.ambientIntensity,
      spawn: topo.spawn,
      escapeObjective: `Search ${itemRoom.name} for the ${tex.itemName} to unlock the Exit.`,
      exterior,
      rooms: allRooms,
      doors: topo.doors,
      props,
      lights,
      storytelling,
      walkables: [
        { minX: anchor.x - 1.5, maxX: anchor.x + 1.5, minZ: anchor.z - 5, maxZ: anchor.z - 1.5, yStart: 0, yEnd: 3.6, axis: 'z', dir: -1 },
        { minX: anchor.x - 1.5, maxX: anchor.x + 1.5, minZ: anchor.z - 10, maxZ: anchor.z - 7, yStart: 3.6, yEnd: 7.2, axis: 'z', dir: -1 },
        { minX: anchor.x + 1.8, maxX: anchor.x + 3.6, minZ: anchor.z - 6, maxZ: anchor.z - 2, yStart: 0, yEnd: -3.4, axis: 'z', dir: -1 },
      ],
      items: [
        {
          id: `${bp.id}-key`,
          name: tex.itemName,
          model: tex.itemModel,
          x: itemX,
          y: 0.12,
          z: itemZ,
          description: `Required to unlock the exit in ${bp.name}.`,
        },
        {
          id: `battery_${bp.id}`,
          name: 'Flashlight Battery (+45%)',
          model: 'fuse_box_fuse',
          x: upperRoom.x,
          y: 3.68,
          z: upperRoom.z,
          description: 'Restores +45% flashlight battery charge.',
        },
      ],
    };
  });
}
