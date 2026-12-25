import type { CheckpointDef, MansionRoomDef, SpecificFloorId } from './types';

export const FLOOR_META: Record<
  SpecificFloorId,
  { label: string; shortLabel: string; elevation: number; cameraTarget: [number, number, number]; cameraPos: [number, number, number] }
> = {
  ground: {
    label: 'GROUND FLOOR',
    shortLabel: 'F1 · Ground',
    elevation: 0,
    cameraTarget: [0, 0.5, 0],
    cameraPos: [0, 22, 24],
  },
  upper: {
    label: 'UPPER FLOOR',
    shortLabel: 'F2 · Upper',
    elevation: 4.2,
    cameraTarget: [0, 4.7, -1],
    cameraPos: [0, 25, 22],
  },
  attic: {
    label: 'ATTIC',
    shortLabel: 'F3 · Attic',
    elevation: 8.4,
    cameraTarget: [0, 8.9, -1],
    cameraPos: [0, 26, 18],
  },
  basement: {
    label: 'BASEMENT',
    shortLabel: 'B1 · Basement',
    elevation: -5.2,
    cameraTarget: [2, -4.5, 1],
    cameraPos: [2, 22, 28],
  },
};

export const CHECKPOINTS: CheckpointDef[] = [
  {
    id: 1,
    name: 'Checkpoint 1 – Main Entrance',
    roomId: 'ground-entrance',
    floor: 'ground',
    objective: 'Enter Blackwood Manor and locate the Brass Book Lever in the Living Room.',
    requiredItems: ['Flashlight'],
  },
  {
    id: 2,
    name: 'Checkpoint 2 – Living Room',
    roomId: 'ground-living',
    floor: 'ground',
    objective: 'Search the hearth and unlock the Main Library.',
    requiredItems: ['Brass Book Lever'],
  },
  {
    id: 3,
    name: 'Checkpoint 3 – Library',
    roomId: 'ground-library',
    floor: 'ground',
    objective: 'Uncover the parish ledger and retrieve the Rusty Storage Key.',
    requiredItems: ['Parish Ledger', 'Rusty Storage Key'],
  },
  {
    id: 4,
    name: 'Checkpoint 4 – Kitchen',
    roomId: 'ground-kitchen',
    floor: 'ground',
    objective: 'Find the Iron Basement Key hidden inside the Abandoned Kitchen.',
    requiredItems: ['Iron Basement Key'],
  },
  {
    id: 5,
    name: 'Checkpoint 5 – Attic',
    roomId: 'attic-main',
    floor: 'attic',
    objective: 'Ascend to the Attic and recover the Warden Iron Key.',
    requiredItems: ['Warden Iron Key'],
  },
  {
    id: 6,
    name: 'Checkpoint 6 – Underground Prison',
    roomId: 'basement-prison',
    floor: 'basement',
    objective: 'Infiltrate the Underground Prison and reach the Secret Laboratory.',
    requiredItems: ['Iron Basement Key', 'Alchemist Seal'],
  },
  {
    id: 7,
    name: 'Checkpoint 7 – Secret Laboratory',
    roomId: 'basement-lab',
    floor: 'basement',
    objective: 'Synthesize the Sanctum Master Key from the alchemical vials.',
    requiredItems: ['Alchemist Seal', 'Sanctum Master Key'],
  },
  {
    id: 8,
    name: 'Checkpoint 8 – Final Escape Chamber',
    roomId: 'basement-escape',
    floor: 'basement',
    objective: 'Unlock the Final Escape Chamber and flee the Haunted Mansion.',
    requiredItems: ['Sanctum Master Key'],
  },
];

export const MANSION_ROOMS: MansionRoomDef[] = [
  // ==========================================
  // FLOOR 1 – GROUND FLOOR (y = 0)
  // ==========================================
  {
    id: 'ground-entrance',
    name: 'Grand Entrance Hall',
    floor: 'ground',
    category: 'hall',
    bounds: { x: 0, z: 6, width: 10, depth: 8 },
    floorY: 0,
    height: 3.8,
    description:
      'A towering gothic foyer with cracked marble tiles, a swaying crystal chandelier, and twin oak doors bolted from the outside.',
    checkpointId: 1,
    items: [
      { id: 'item-flashlight', name: 'Tactical Flashlight', kind: 'tool' },
      { id: 'item-manor-note', name: 'Caretaker Warning Note', kind: 'clue' },
    ],
    connections: ['ground-staircase', 'ground-living', 'ground-dining'],
    doors: [
      { id: 'door-ent-stair', toRoomId: 'ground-staircase', localPosition: [0, -4], rotationY: 0 },
      { id: 'door-ent-living', toRoomId: 'ground-living', localPosition: [-5, -1], rotationY: Math.PI / 2 },
      { id: 'door-ent-dining', toRoomId: 'ground-dining', localPosition: [5, -1], rotationY: Math.PI / 2 },
    ],
    furniture: [
      { type: 'chandelier', position: [0, 3.2, 0] },
      { type: 'pillar', position: [-3.6, 0, -2.6] },
      { type: 'pillar', position: [3.6, 0, -2.6] },
      { type: 'armchair', position: [-3.5, 0, 2.2], rotationY: Math.PI / 3 },
      { type: 'armchair', position: [3.5, 0, 2.2], rotationY: -Math.PI / 3 },
    ],
  },
  {
    id: 'ground-staircase',
    name: 'Staircase',
    floor: 'ground',
    category: 'staircase',
    bounds: { x: 0, z: -1, width: 6, depth: 6 },
    floorY: 0,
    height: 3.8,
    description:
      'Creaking mahogany steps ascending to the Upper Floor, flanked by shadowed alcoves and portrait frames.',
    items: [],
    connections: [
      'ground-entrance',
      'ground-library',
      'ground-storage',
      'ground-basement-entry',
      'upper-corridor',
    ],
    doors: [
      { id: 'door-stair-lib', toRoomId: 'ground-library', localPosition: [-3, -1.5], rotationY: Math.PI / 2 },
      {
        id: 'door-stair-storage',
        toRoomId: 'ground-storage',
        localPosition: [0, -3],
        rotationY: 0,
        lockedByDefault: true,
        requiredKey: 'Rusty Storage Key',
      },
      {
        id: 'door-stair-base',
        toRoomId: 'ground-basement-entry',
        localPosition: [3, -0.5],
        rotationY: Math.PI / 2,
        lockedByDefault: true,
        requiredKey: 'Iron Basement Key',
        isIron: true,
      },
    ],
    furniture: [{ type: 'grand_stair', position: [0, 0, 0], rotationY: Math.PI }],
  },
  {
    id: 'ground-living',
    name: 'Haunted Living Room',
    floor: 'ground',
    category: 'living',
    bounds: { x: -9, z: 4, width: 8, depth: 10 },
    floorY: 0,
    height: 3.6,
    description:
      'Dust-sheeted Chesterfield sofas surround a cold marble hearth. A faint scratching echoes behind the western bookshelf.',
    checkpointId: 2,
    items: [{ id: 'item-book-lever', name: 'Brass Book Lever', kind: 'key' }],
    connections: ['ground-entrance', 'ground-library', 'ground-secret'],
    doors: [
      { id: 'door-liv-lib', toRoomId: 'ground-library', localPosition: [0, -5], rotationY: 0 },
      {
        id: 'door-liv-secret',
        toRoomId: 'ground-secret',
        localPosition: [-4, -2],
        rotationY: Math.PI / 2,
        isSecret: true,
        lockedByDefault: true,
        requiredKey: 'Brass Book Lever',
      },
    ],
    furniture: [
      { type: 'fireplace', position: [-3.4, 0, 0], rotationY: Math.PI / 2 },
      { type: 'sofa', position: [-0.8, 0, 0], rotationY: -Math.PI / 2 },
      { type: 'coffee_table', position: [-1.8, 0, 0] },
      { type: 'armchair', position: [-1.2, 0, 2.5], rotationY: Math.PI },
      { type: 'chandelier', position: [0, 3.0, 0] },
    ],
    damagedWalls: ['south'],
  },
  {
    id: 'ground-library',
    name: 'Main Library',
    floor: 'ground',
    category: 'library',
    bounds: { x: -8, z: -5, width: 10, depth: 8 },
    floorY: 0,
    height: 3.6,
    description:
      'Floor-to-ceiling oak bookcases packed with liturgical texts and missing-person clippings. A desk lamp flickers weakly.',
    checkpointId: 3,
    items: [
      { id: 'item-ledger', name: 'Parish Ledger', kind: 'clue' },
      { id: 'item-storage-key', name: 'Rusty Storage Key', kind: 'key' },
    ],
    connections: ['ground-living', 'ground-staircase', 'ground-secret'],
    doors: [
      {
        id: 'door-lib-secret',
        toRoomId: 'ground-secret',
        localPosition: [-5, 1.5],
        rotationY: Math.PI / 2,
        isSecret: true,
        lockedByDefault: true,
        requiredKey: 'Brass Book Lever',
      },
    ],
    furniture: [
      { type: 'bookshelf', position: [-3.5, 0, -3.4] },
      { type: 'bookshelf', position: [0, 0, -3.4] },
      { type: 'bookshelf', position: [3.5, 0, -3.4] },
      { type: 'desk', position: [0, 0, 0.5] },
      { type: 'chair', position: [0, 0, 1.6], rotationY: Math.PI },
    ],
  },
  {
    id: 'ground-secret',
    name: 'Secret Passage',
    floor: 'ground',
    category: 'secret',
    bounds: { x: -14.5, z: -0.5, width: 3, depth: 9 },
    floorY: 0,
    height: 3.2,
    description:
      'A narrow cobweb-choked service corridor concealed behind rotating mahogany paneling, linking the Living Room and Library.',
    isSecret: true,
    lockedByDefault: true,
    requiredKey: 'Brass Book Lever',
    items: [{ id: 'item-abbess-note', name: 'Torn Confession Page', kind: 'clue' }],
    connections: ['ground-living', 'ground-library', 'attic-escape'],
    doors: [],
    furniture: [
      { type: 'crate', position: [-0.6, 0, -3] },
      { type: 'barrel', position: [0.6, 0, 2.5] },
    ],
  },
  {
    id: 'ground-dining',
    name: 'Dining Room',
    floor: 'ground',
    category: 'dining',
    bounds: { x: 9, z: 5, width: 8, depth: 8 },
    floorY: 0,
    height: 3.6,
    description:
      'A long banquet table set with tarnished silver and melted wax candles. Half the eastern wall has collapsed.',
    items: [{ id: 'item-silver-cross', name: 'Tarnished Silver Cross', kind: 'relic' }],
    connections: ['ground-entrance', 'ground-kitchen'],
    doors: [{ id: 'door-din-kit', toRoomId: 'ground-kitchen', localPosition: [0, -4], rotationY: 0 }],
    furniture: [
      { type: 'dining_table', position: [0, 0, 0] },
      { type: 'chair', position: [-1.4, 0, -1.2], rotationY: Math.PI / 2 },
      { type: 'chair', position: [1.4, 0, -1.2], rotationY: -Math.PI / 2 },
      { type: 'chair', position: [-1.4, 0, 1.2], rotationY: Math.PI / 2 },
      { type: 'chair', position: [1.4, 0, 1.2], rotationY: -Math.PI / 2 },
      { type: 'chandelier', position: [0, 3.0, 0] },
    ],
    damagedWalls: ['east'],
  },
  {
    id: 'ground-kitchen',
    name: 'Abandoned Kitchen',
    floor: 'ground',
    category: 'kitchen',
    bounds: { x: 9, z: -4, width: 8, depth: 10 },
    floorY: 0,
    height: 3.6,
    description:
      'Rusted cast-iron stoves, shattered crockery, and a dumbwaiter shaft. The Iron Basement Key hangs near the pantry.',
    checkpointId: 4,
    items: [{ id: 'item-basement-key', name: 'Iron Basement Key', kind: 'key' }],
    connections: ['ground-dining', 'ground-storage', 'ground-basement-entry'],
    doors: [
      { id: 'door-kit-stor', toRoomId: 'ground-storage', localPosition: [-4, -3], rotationY: Math.PI / 2 },
      {
        id: 'door-kit-base',
        toRoomId: 'ground-basement-entry',
        localPosition: [-4, 2.5],
        rotationY: Math.PI / 2,
        lockedByDefault: true,
        requiredKey: 'Iron Basement Key',
        isIron: true,
      },
    ],
    furniture: [
      { type: 'kitchen_counter', position: [2.8, 0, -2.5], rotationY: Math.PI / 2 },
      { type: 'stove', position: [2.8, 0, 1.2], rotationY: Math.PI / 2 },
      { type: 'dining_table', position: [-0.6, 0, 0], scale: [0.7, 1, 0.7] },
      { type: 'barrel', position: [-2.8, 0, -3.5] },
    ],
  },
  {
    id: 'ground-storage',
    name: 'Storage Room',
    floor: 'ground',
    category: 'storage',
    bounds: { x: 0, z: -7, width: 6, depth: 6 },
    floorY: 0,
    height: 3.4,
    description:
      'Piled wooden crates, spare lantern oil, and old boarding-school trunks covered in mildew.',
    lockedByDefault: true,
    requiredKey: 'Rusty Storage Key',
    items: [{ id: 'item-crowbar', name: 'Rusted Crowbar', kind: 'tool' }],
    connections: ['ground-staircase', 'ground-kitchen'],
    doors: [],
    furniture: [
      { type: 'crate', position: [-1.5, 0, -1.5] },
      { type: 'crate', position: [1.5, 0, -1.2] },
      { type: 'barrel', position: [-1.5, 0, 1.4] },
      { type: 'barrel', position: [1.4, 0, 1.4] },
    ],
  },
  {
    id: 'ground-basement-entry',
    name: 'Locked Basement Entrance',
    floor: 'ground',
    category: 'staircase',
    bounds: { x: 4, z: -1.5, width: 2, depth: 5 },
    floorY: 0,
    height: 3.4,
    description:
      'A reinforced iron-barred bulkhead descending into the freezing subterranean prison beneath Blackwood Manor.',
    lockedByDefault: true,
    requiredKey: 'Iron Basement Key',
    items: [],
    connections: ['ground-staircase', 'ground-kitchen', 'basement-prison'],
    doors: [
      {
        id: 'door-base-descent',
        toRoomId: 'basement-prison',
        localPosition: [0, 0],
        rotationY: 0,
        lockedByDefault: true,
        requiredKey: 'Iron Basement Key',
        isIron: true,
      },
    ],
    furniture: [{ type: 'spiral_stair', position: [0, 0, 0] }],
  },

  // ==========================================
  // FLOOR 2 – UPPER FLOOR (y = 4.2)
  // ==========================================
  {
    id: 'upper-corridor',
    name: 'Dark Corridor',
    floor: 'upper',
    category: 'corridor',
    bounds: { x: 0, z: 0, width: 6, depth: 14 },
    floorY: 4.2,
    height: 3.5,
    description:
      'A shadowed gallery lined with peeling damask wallpaper. Footsteps echo from the Nun’s Private Room at the far end.',
    items: [],
    connections: [
      'ground-staircase',
      'upper-master',
      'upper-guest',
      'upper-bathroom',
      'upper-children',
      'upper-nun',
      'upper-attic-stair',
      'upper-hidden',
    ],
    doors: [
      { id: 'door-up-master', toRoomId: 'upper-master', localPosition: [-3, 3.5], rotationY: Math.PI / 2 },
      { id: 'door-up-bath', toRoomId: 'upper-bathroom', localPosition: [-3, -3.5], rotationY: Math.PI / 2 },
      { id: 'door-up-guest', toRoomId: 'upper-guest', localPosition: [3, 3.5], rotationY: Math.PI / 2 },
      { id: 'door-up-child', toRoomId: 'upper-children', localPosition: [3, -2.5], rotationY: Math.PI / 2 },
      {
        id: 'door-up-nun',
        toRoomId: 'upper-nun',
        localPosition: [3, -6.5],
        rotationY: Math.PI / 2,
        lockedByDefault: true,
        requiredKey: 'Abbess Silver Key',
      },
      { id: 'door-up-attic', toRoomId: 'upper-attic-stair', localPosition: [-1.5, -7], rotationY: 0 },
    ],
    furniture: [
      { type: 'pillar', position: [-2.2, 0, 5] },
      { type: 'pillar', position: [2.2, 0, 5] },
      { type: 'chandelier', position: [0, 2.9, 0] },
    ],
  },
  {
    id: 'upper-master',
    name: 'Master Bedroom',
    floor: 'upper',
    category: 'bedroom',
    bounds: { x: -8, z: 4, width: 10, depth: 8 },
    floorY: 4.2,
    height: 3.5,
    description:
      'A decaying four-poster bed draped in moth-eaten crimson velvet. The Abbess Silver Key glints on the vanity.',
    items: [{ id: 'item-abbess-key', name: 'Abbess Silver Key', kind: 'key' }],
    connections: ['upper-corridor', 'upper-bathroom'],
    doors: [{ id: 'door-mas-bath', toRoomId: 'upper-bathroom', localPosition: [0, -4], rotationY: 0 }],
    furniture: [
      { type: 'bed_four_poster', position: [-2.2, 0, 0], rotationY: Math.PI / 2 },
      { type: 'wardrobe', position: [2.6, 0, 2.8] },
      { type: 'fireplace', position: [0, 0, 3.4] },
      { type: 'armchair', position: [2.2, 0, -1.5], rotationY: -Math.PI / 4 },
    ],
  },
  {
    id: 'upper-bathroom',
    name: 'Haunted Bathroom',
    floor: 'upper',
    category: 'bathroom',
    bounds: { x: -8, z: -4, width: 10, depth: 8 },
    floorY: 4.2,
    height: 3.5,
    description:
      'Cracked porcelain tiles stained with rust. The clawfoot tub drips rhythmically in the dark.',
    items: [{ id: 'item-attic-key', name: 'Attic Padlock Key', kind: 'key' }],
    connections: ['upper-corridor', 'upper-master'],
    doors: [],
    furniture: [
      { type: 'bathtub', position: [-2.4, 0, -1.5] },
      { type: 'wardrobe', position: [2.5, 0, -2.5] },
    ],
    damagedWalls: ['west'],
  },
  {
    id: 'upper-guest',
    name: 'Guest Bedroom',
    floor: 'upper',
    category: 'bedroom',
    bounds: { x: 8, z: 4, width: 10, depth: 8 },
    floorY: 4.2,
    height: 3.5,
    description:
      'Twin iron-frame beds and a writing desk with frantic scratch marks along the floorboards.',
    items: [{ id: 'item-guest-diary', name: 'Guest Diary', kind: 'clue' }],
    connections: ['upper-corridor', 'upper-children'],
    doors: [{ id: 'door-gue-chi', toRoomId: 'upper-children', localPosition: [0, -4], rotationY: 0 }],
    furniture: [
      { type: 'bed_single', position: [2.4, 0, 1.5], rotationY: -Math.PI / 2 },
      { type: 'bed_single', position: [2.4, 0, -1.5], rotationY: -Math.PI / 2 },
      { type: 'desk', position: [-2.2, 0, 2.2] },
    ],
  },
  {
    id: 'upper-children',
    name: "Children's Bedroom",
    floor: 'upper',
    category: 'bedroom',
    bounds: { x: 8, z: -3, width: 10, depth: 6 },
    floorY: 4.2,
    height: 3.5,
    description:
      'Abandoned wooden cribs and a single rocking chair that sways even when the windows are sealed.',
    items: [{ id: 'item-music-box', name: 'Broken Music Box', kind: 'relic' }],
    connections: ['upper-corridor', 'upper-guest', 'upper-nun'],
    doors: [{ id: 'door-chi-nun', toRoomId: 'upper-nun', localPosition: [0, -3], rotationY: 0 }],
    furniture: [
      { type: 'crib', position: [2.6, 0, 0] },
      { type: 'bed_single', position: [-2.2, 0, 0], rotationY: Math.PI / 2 },
      { type: 'chair', position: [0, 0, 1.2], rotationY: Math.PI / 3 },
    ],
  },
  {
    id: 'upper-nun',
    name: "Nun's Private Room",
    floor: 'upper',
    category: 'bedroom',
    bounds: { x: 8, z: -9, width: 10, depth: 6 },
    floorY: 4.2,
    height: 3.5,
    description:
      'DANGER ZONE: Sister Madeline’s sanctum. A red vigil candle burns beside a personal altar and a concealed confessional latch.',
    dangerZone: true,
    lockedByDefault: true,
    requiredKey: 'Abbess Silver Key',
    lightColor: '#dc2626',
    items: [{ id: 'item-confessional-latch', name: 'Confessional Latch', kind: 'key' }],
    connections: ['upper-corridor', 'upper-children', 'upper-hidden'],
    doors: [
      {
        id: 'door-nun-hidden',
        toRoomId: 'upper-hidden',
        localPosition: [-5, 0],
        rotationY: Math.PI / 2,
        isSecret: true,
        lockedByDefault: true,
        requiredKey: 'Confessional Latch',
      },
    ],
    furniture: [
      { type: 'bed_four_poster', position: [2.5, 0, 0], rotationY: -Math.PI / 2 },
      { type: 'altar', position: [-2, 0, -1.6] },
      { type: 'bookshelf', position: [-2, 0, 2.2] },
    ],
  },
  {
    id: 'upper-hidden',
    name: 'Hidden Room',
    floor: 'upper',
    category: 'secret',
    bounds: { x: 1.5, z: -9.5, width: 3, depth: 5 },
    floorY: 4.2,
    height: 3.2,
    description:
      'A secret surveillance closet behind the Nun’s Private Room containing keys to the Underground Prison.',
    isSecret: true,
    lockedByDefault: true,
    requiredKey: 'Confessional Latch',
    items: [{ id: 'item-warden-key', name: 'Warden Iron Key', kind: 'key' }],
    connections: ['upper-nun', 'upper-corridor'],
    doors: [],
    furniture: [
      { type: 'desk', position: [0, 0, 0] },
      { type: 'crate', position: [0, 0, -1.6] },
    ],
  },
  {
    id: 'upper-attic-stair',
    name: 'Attic Staircase',
    floor: 'upper',
    category: 'staircase',
    bounds: { x: -2, z: -9.5, width: 4, depth: 5 },
    floorY: 4.2,
    height: 3.5,
    description:
      'Steep, narrow timber stairs leading up into the rafters of the Main Attic.',
    items: [],
    connections: ['upper-corridor', 'attic-main'],
    doors: [],
    furniture: [{ type: 'spiral_stair', position: [0, 0, 0] }],
  },

  // ==========================================
  // FLOOR 3 – ATTIC (y = 8.4)
  // ==========================================
  {
    id: 'attic-main',
    name: 'Main Attic',
    floor: 'attic',
    category: 'attic',
    bounds: { x: 0, z: -2, width: 12, depth: 10 },
    floorY: 8.4,
    height: 3.2,
    description:
      'Exposed timber rafters, hanging cobwebs, and a frosted dormer window overlooking the moonlit forest.',
    checkpointId: 5,
    items: [{ id: 'item-attic-lantern', name: 'Oil Lantern', kind: 'tool' }],
    connections: ['upper-attic-stair', 'attic-storage', 'attic-evidence'],
    doors: [
      { id: 'door-att-stor', toRoomId: 'attic-storage', localPosition: [-6, 0], rotationY: Math.PI / 2 },
      {
        id: 'door-att-evid',
        toRoomId: 'attic-evidence',
        localPosition: [6, 0],
        rotationY: Math.PI / 2,
        isSecret: true,
        lockedByDefault: true,
        requiredKey: 'Attic Padlock Key',
      },
    ],
    furniture: [
      { type: 'crate', position: [-3.5, 0, 2.5] },
      { type: 'crate', position: [3.2, 0, -2.8] },
      { type: 'barrel', position: [3.6, 0, 2.4] },
      { type: 'armchair', position: [0, 0, 2.2], rotationY: Math.PI },
    ],
  },
  {
    id: 'attic-storage',
    name: 'Storage Area',
    floor: 'attic',
    category: 'storage',
    bounds: { x: -9, z: -2, width: 6, depth: 10 },
    floorY: 8.4,
    height: 3.0,
    description:
      'Stacked crates and antique wardrobes hiding an emergency laundry chute into the Secret Escape Passage.',
    items: [{ id: 'item-alchemist-clue', name: 'Alchemist Blueprint', kind: 'clue' }],
    connections: ['attic-main', 'attic-escape'],
    doors: [{ id: 'door-stor-esc', toRoomId: 'attic-escape', localPosition: [0, 5], rotationY: 0, isSecret: true }],
    furniture: [
      { type: 'crate', position: [-1.4, 0, -2.2] },
      { type: 'crate', position: [1.2, 0, -2.5] },
      { type: 'wardrobe', position: [-1.5, 0, 2] },
      { type: 'barrel', position: [1.4, 0, 2.2] },
    ],
    damagedWalls: ['north'],
  },
  {
    id: 'attic-evidence',
    name: 'Hidden Evidence Room',
    floor: 'attic',
    category: 'secret',
    bounds: { x: 9, z: -2, width: 6, depth: 10 },
    floorY: 8.4,
    height: 3.0,
    description:
      'A locked archive containing newspaper clippings of past victims and the Alchemist Seal needed in the basement.',
    isSecret: true,
    lockedByDefault: true,
    requiredKey: 'Attic Padlock Key',
    items: [{ id: 'item-alchemist-seal', name: 'Alchemist Seal', kind: 'key' }],
    connections: ['attic-main'],
    doors: [],
    furniture: [
      { type: 'desk', position: [0, 0, 0] },
      { type: 'bookshelf', position: [1.8, 0, -3.2] },
      { type: 'crate', position: [-1.4, 0, 2.8] },
    ],
  },
  {
    id: 'attic-escape',
    name: 'Secret Escape Passage',
    floor: 'attic',
    category: 'secret',
    bounds: { x: -9, z: 5.5, width: 6, depth: 5 },
    floorY: 8.4,
    height: 2.8,
    description:
      'A concealed shaft connecting the Attic Storage Area down to the Ground Floor Secret Passage.',
    isSecret: true,
    items: [{ id: 'item-rope', name: 'Braided Escape Rope', kind: 'tool' }],
    connections: ['attic-storage', 'ground-secret'],
    doors: [],
    furniture: [
      { type: 'crate', position: [-1.5, 0, 0] },
      { type: 'barrel', position: [1.5, 0, 0] },
    ],
  },

  // ==========================================
  // FLOOR 4 – UNDERGROUND BASEMENT (y = -5.2)
  // Larger & more complex interconnected labyrinth
  // ==========================================
  {
    id: 'basement-prison',
    name: 'Underground Prison',
    floor: 'basement',
    category: 'prison',
    bounds: { x: 0, z: 0, width: 10, depth: 10 },
    floorY: -5.2,
    height: 3.8,
    description:
      'Central subterranean hub of cold damp stone, iron pillars, and chains. Connects all wings of the basement labyrinth.',
    checkpointId: 6,
    items: [{ id: 'item-masonry-lever', name: 'Masonry Lever', kind: 'key' }],
    connections: [
      'ground-basement-entry',
      'basement-cells',
      'basement-boiler',
      'basement-ritual',
      'basement-hidden-corridor',
    ],
    doors: [
      {
        id: 'door-pris-cells',
        toRoomId: 'basement-cells',
        localPosition: [-5, 0],
        rotationY: Math.PI / 2,
        lockedByDefault: true,
        requiredKey: 'Warden Iron Key',
        isIron: true,
      },
      { id: 'door-pris-boil', toRoomId: 'basement-boiler', localPosition: [5, 0], rotationY: Math.PI / 2, isIron: true },
      { id: 'door-pris-rit', toRoomId: 'basement-ritual', localPosition: [0, 5], rotationY: 0, isIron: true },
      {
        id: 'door-pris-hid',
        toRoomId: 'basement-hidden-corridor',
        localPosition: [0, -5],
        rotationY: 0,
        isSecret: true,
        lockedByDefault: true,
        requiredKey: 'Masonry Lever',
      },
    ],
    furniture: [
      { type: 'pillar', position: [-3.2, 0, -3.2] },
      { type: 'pillar', position: [3.2, 0, -3.2] },
      { type: 'pillar', position: [-3.2, 0, 3.2] },
      { type: 'pillar', position: [3.2, 0, 3.2] },
      { type: 'crate', position: [-3.5, 0, 0] },
    ],
  },
  {
    id: 'basement-cells',
    name: 'Prison Cells',
    floor: 'basement',
    category: 'prison',
    bounds: { x: -10, z: 0, width: 10, depth: 10 },
    floorY: -5.2,
    height: 3.8,
    description:
      'Rows of rusted iron holding cells with scratched tallies on the brick walls. A loose grate opens into the Flooded Tunnel.',
    lockedByDefault: true,
    requiredKey: 'Warden Iron Key',
    items: [{ id: 'item-cell-note', name: 'Prisoner Escape Map', kind: 'clue' }],
    connections: ['basement-prison', 'basement-torture', 'basement-tunnel'],
    doors: [
      { id: 'door-cell-tort', toRoomId: 'basement-torture', localPosition: [0, 5], rotationY: 0, isIron: true },
      { id: 'door-cell-tun', toRoomId: 'basement-tunnel', localPosition: [0, -5], rotationY: 0, isIron: true },
    ],
    furniture: [
      { type: 'prison_bars', position: [-2.5, 0, -1.5] },
      { type: 'prison_bars', position: [-2.5, 0, 1.5] },
      { type: 'bed_single', position: [-3.5, 0, 2.8] },
      { type: 'cage', position: [2.5, 0, -2.5] },
    ],
  },
  {
    id: 'basement-torture',
    name: 'Torture Chamber',
    floor: 'basement',
    category: 'torture',
    bounds: { x: -10, z: 10, width: 10, depth: 10 },
    floorY: -5.2,
    height: 3.8,
    description:
      'DANGER ZONE: Hanging iron cages and medieval restraints lit by crimson braziers.',
    dangerZone: true,
    lightColor: '#dc2626',
    items: [{ id: 'item-vault-combo', name: 'Vault Combination', kind: 'key' }],
    connections: ['basement-cells', 'basement-ritual'],
    doors: [{ id: 'door-tort-rit', toRoomId: 'basement-ritual', localPosition: [5, 0], rotationY: Math.PI / 2, isIron: true }],
    furniture: [
      { type: 'torture_rack', position: [0, 0, 0] },
      { type: 'cage', position: [-3, 0, 2.6] },
      { type: 'cage', position: [3, 0, -2.6] },
      { type: 'barrel', position: [-3.2, 0, -3] },
    ],
  },
  {
    id: 'basement-ritual',
    name: 'Ritual Chamber',
    floor: 'basement',
    category: 'ritual',
    bounds: { x: 0, z: 11, width: 10, depth: 12 },
    floorY: -5.2,
    height: 4.2,
    description:
      'DANGER ZONE: A crimson-lit subterranean chapel dominated by an ancient sigil and stone sacrificial altar.',
    dangerZone: true,
    lightColor: '#ef4444',
    items: [{ id: 'item-ritual-chalice', name: 'Obsidian Chalice', kind: 'relic' }],
    connections: ['basement-prison', 'basement-torture', 'basement-vault', 'basement-escape'],
    doors: [
      {
        id: 'door-rit-vault',
        toRoomId: 'basement-vault',
        localPosition: [5, -1],
        rotationY: Math.PI / 2,
        lockedByDefault: true,
        requiredKey: 'Vault Combination',
        isIron: true,
      },
    ],
    furniture: [
      { type: 'ritual_circle', position: [0, 0, 0] },
      { type: 'altar', position: [0, 0, 3.6] },
      { type: 'pillar', position: [-3.4, 0, -3.6] },
      { type: 'pillar', position: [3.4, 0, -3.6] },
      { type: 'pillar', position: [-3.4, 0, 3.6] },
      { type: 'pillar', position: [3.4, 0, 3.6] },
    ],
  },
  {
    id: 'basement-boiler',
    name: 'Boiler Room',
    floor: 'basement',
    category: 'boiler',
    bounds: { x: 10, z: 0, width: 10, depth: 10 },
    floorY: -5.2,
    height: 3.8,
    description:
      'Hissing steam pipes, twin cast-iron furnaces, and pressure gauges feeding the mansion’s radiator network.',
    items: [{ id: 'item-wrench', name: 'Heavy Pipe Wrench', kind: 'tool' }],
    connections: ['basement-prison', 'basement-lab', 'basement-vault'],
    doors: [
      {
        id: 'door-boil-lab',
        toRoomId: 'basement-lab',
        localPosition: [0, -5],
        rotationY: 0,
        lockedByDefault: true,
        requiredKey: 'Alchemist Seal',
        isIron: true,
      },
      {
        id: 'door-boil-vault',
        toRoomId: 'basement-vault',
        localPosition: [0, 5],
        rotationY: 0,
        lockedByDefault: true,
        requiredKey: 'Vault Combination',
        isIron: true,
      },
    ],
    furniture: [
      { type: 'boiler', position: [-2.4, 0, -2.2] },
      { type: 'boiler', position: [2.4, 0, -2.2] },
      { type: 'pipe_rack', position: [3.6, 0, 1.5] },
      { type: 'barrel', position: [-3.2, 0, 2.8] },
    ],
  },
  {
    id: 'basement-lab',
    name: 'Secret Laboratory',
    floor: 'basement',
    category: 'lab',
    bounds: { x: 10, z: -10, width: 10, depth: 10 },
    floorY: -5.2,
    height: 3.8,
    description:
      'Glass retorts, forbidden alchemical notes, and the forging bench for the Sanctum Master Key.',
    checkpointId: 7,
    lockedByDefault: true,
    requiredKey: 'Alchemist Seal',
    items: [{ id: 'item-master-key', name: 'Sanctum Master Key', kind: 'key' }],
    connections: ['basement-boiler', 'basement-hidden-corridor', 'basement-tunnel'],
    doors: [
      {
        id: 'door-lab-hid',
        toRoomId: 'basement-hidden-corridor',
        localPosition: [-5, 0],
        rotationY: Math.PI / 2,
        isSecret: true,
      },
    ],
    furniture: [
      { type: 'lab_table', position: [-1.8, 0, 0] },
      { type: 'lab_table', position: [2.2, 0, 0] },
      { type: 'bookshelf', position: [0, 0, -3.6] },
      { type: 'desk', position: [2.6, 0, 3.2] },
    ],
  },
  {
    id: 'basement-vault',
    name: 'Storage Vault',
    floor: 'basement',
    category: 'vault',
    bounds: { x: 10, z: 10, width: 10, depth: 10 },
    floorY: -5.2,
    height: 3.8,
    description:
      'A reinforced steel vault guarding confiscated relics and the heavy bulkhead into the Final Escape Chamber.',
    lockedByDefault: true,
    requiredKey: 'Vault Combination',
    items: [{ id: 'item-gold-relic', name: 'Consecrated Relic', kind: 'relic' }],
    connections: ['basement-boiler', 'basement-ritual', 'basement-escape'],
    doors: [
      {
        id: 'door-vault-esc',
        toRoomId: 'basement-escape',
        localPosition: [5, 0],
        rotationY: Math.PI / 2,
        lockedByDefault: true,
        requiredKey: 'Sanctum Master Key',
        isIron: true,
      },
    ],
    furniture: [
      { type: 'vault_safe', position: [0, 0, -3] },
      { type: 'crate', position: [-3, 0, 2.2] },
      { type: 'crate', position: [2.8, 0, 2.4] },
      { type: 'barrel', position: [-2.8, 0, -2.5] },
    ],
  },
  {
    id: 'basement-hidden-corridor',
    name: 'Hidden Underground Corridor',
    floor: 'basement',
    category: 'secret',
    bounds: { x: 0, z: -10, width: 10, depth: 10 },
    floorY: -5.2,
    height: 3.4,
    description:
      'A secret smuggler’s passage behind crumbling brickwork, bypassing the Boiler Room to connect Prison, Lab, and Tunnel.',
    isSecret: true,
    lockedByDefault: true,
    requiredKey: 'Masonry Lever',
    items: [{ id: 'item-tunnel-fuse', name: 'Waterproof Fuse', kind: 'tool' }],
    connections: ['basement-prison', 'basement-lab', 'basement-tunnel'],
    doors: [{ id: 'door-hid-tun', toRoomId: 'basement-tunnel', localPosition: [-5, 0], rotationY: Math.PI / 2, isSecret: true }],
    furniture: [
      { type: 'crate', position: [-2.8, 0, 2.6] },
      { type: 'pipe_rack', position: [2.5, 0, -2.8] },
    ],
    damagedWalls: ['south'],
  },
  {
    id: 'basement-tunnel',
    name: 'Flooded Underground Tunnel',
    floor: 'basement',
    category: 'tunnel',
    bounds: { x: -10, z: -10, width: 10, depth: 10 },
    floorY: -5.2,
    height: 3.6,
    description:
      'Ankle-deep icy groundwater illuminated by eerie blue emergency lamps. Offers an alternate drainage route toward the Final Escape Chamber.',
    hasWater: true,
    lightColor: '#3b82f6',
    items: [{ id: 'item-drain-valve', name: 'Drainage Valve Wheel', kind: 'tool' }],
    connections: ['basement-cells', 'basement-hidden-corridor', 'basement-lab', 'basement-escape'],
    doors: [],
    furniture: [
      { type: 'pillar', position: [-3.2, 0, -3.2] },
      { type: 'pillar', position: [3.2, 0, 3.2] },
      { type: 'pipe_rack', position: [-3.4, 0, 1.5] },
      { type: 'barrel', position: [2.6, 0, -2.8] },
    ],
    damagedWalls: ['north'],
  },
  {
    id: 'basement-escape',
    name: 'Final Escape Chamber',
    floor: 'basement',
    category: 'escape',
    bounds: { x: 19.5, z: 10, width: 9, depth: 12 },
    floorY: -5.2,
    height: 4.4,
    description:
      'The heavy subterranean exit gate leading out through the ravine. Unlocking it with the Sanctum Master Key completes your escape.',
    checkpointId: 8,
    lockedByDefault: true,
    requiredKey: 'Sanctum Master Key',
    lightColor: '#22c55e',
    items: [{ id: 'item-freedom-seal', name: 'Gate Override Lever', kind: 'relic' }],
    connections: ['basement-vault', 'basement-ritual', 'basement-tunnel'],
    doors: [],
    furniture: [
      { type: 'grand_stair', position: [2.2, 0, 0], rotationY: -Math.PI / 2 },
      { type: 'pillar', position: [-2.6, 0, -3.6] },
      { type: 'pillar', position: [-2.6, 0, 3.6] },
      { type: 'vault_safe', position: [-2.2, 0, 0] },
    ],
  },
];

export const ROOM_BY_ID: Record<string, MansionRoomDef> = Object.fromEntries(
  MANSION_ROOMS.map((r) => [r.id, r])
);

/**
 * Resolve which room contains a given world-space (x, y, z) coordinate.
 */
export function resolveRoomAtPosition(x: number, y: number, z: number): MansionRoomDef | null {
  let best: MansionRoomDef | null = null;
  let bestDist = Infinity;

  for (const room of MANSION_ROOMS) {
    const dy = Math.abs(y - room.floorY);
    if (dy > 3.0) continue;

    const halfW = room.bounds.width / 2;
    const halfD = room.bounds.depth / 2;
    const inX = x >= room.bounds.x - halfW && x <= room.bounds.x + halfW;
    const inZ = z >= room.bounds.z - halfD && z <= room.bounds.z + halfD;
    if (inX && inZ) {
      return room;
    }

    const dx = x - room.bounds.x;
    const dz = z - room.bounds.z;
    const dist = dx * dx + dz * dz + dy * dy * 4;
    if (dist < bestDist) {
      bestDist = dist;
      best = room;
    }
  }
  return best;
}

/**
 * Shortest-path BFS over the mansion room connectivity graph.
 * Returns an ordered array of room IDs from startRoomId to targetRoomId.
 */
export function findRoomPath(
  startRoomId: string,
  targetRoomId: string,
  roomById: Record<string, MansionRoomDef> = ROOM_BY_ID
): string[] {
  if (startRoomId === targetRoomId) return [startRoomId];
  const queue: string[][] = [[startRoomId]];
  const visited = new Set<string>([startRoomId]);

  while (queue.length > 0) {
    const path = queue.shift()!;
    const current = path[path.length - 1];
    const room = roomById[current];
    if (!room) continue;

    for (const nextId of room.connections) {
      if (nextId === targetRoomId) {
        return [...path, nextId];
      }
      if (!visited.has(nextId)) {
        visited.add(nextId);
        queue.push([...path, nextId]);
      }
    }
  }
  return [];
}
