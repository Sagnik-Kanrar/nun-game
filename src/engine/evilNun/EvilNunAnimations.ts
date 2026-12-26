import * as THREE from 'three';

export type EvilNunAnimName =
  | 'idle'
  | 'walk'
  | 'chase'
  | 'attack'
  | 'open_door'
  | 'search'
  | 'head_turn'
  | 'stare'
  | 'scream'
  | 'disappear';

function quatTrack(
  nodeName: string,
  times: number[],
  eulers: [number, number, number][]
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'XYZ');
  for (const [x, y, z] of eulers) {
    e.set(x, y, z);
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  const track = new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
  track.setInterpolation(THREE.InterpolateSmooth);
  return track;
}

function posTrack(
  nodeName: string,
  times: number[],
  positions: [number, number, number][]
): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of positions) values.push(x, y, z);
  const track = new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, values);
  track.setInterpolation(THREE.InterpolateSmooth);
  return track;
}

/**
 * Generates 10 named THREE.AnimationClip animations targeting EvilNunRig nodes.
 */
export function buildEvilNunAnimations(): Record<EvilNunAnimName, THREE.AnimationClip> {
  // 1. Idle breathing
  const idle = new THREE.AnimationClip('idle', 4.4, [
    posTrack('Hips', [0, 2.2, 4.4], [[0, 1.08, 0], [0, 1.065, 0], [0, 1.08, 0]]),
    quatTrack('Chest', [0, 2.2, 4.4], [[0.11, 0, 0], [0.16, 0.02, 0], [0.11, 0, 0]]),
    quatTrack('Head', [0, 1.6, 3.2, 4.4], [[0, 0, 0], [0.02, 0.06, 0.05], [-0.02, -0.05, -0.04], [0, 0, 0]]),
    quatTrack('Jaw', [0, 2.2, 4.4], [[0.08, 0, 0], [0.16, 0, 0], [0.08, 0, 0]]),
    quatTrack('LeftUpperArm', [0, 2.2, 4.4], [[0.06, 0, 0.05], [0.1, 0, 0.08], [0.06, 0, 0.05]]),
    quatTrack('RightUpperArm', [0, 2.2, 4.4], [[0.1, 0, -0.06], [0.14, 0, -0.09], [0.1, 0, -0.06]]),
  ]);

  // 2. Slow creepy gliding walk
  const walk = new THREE.AnimationClip('walk', 1.8, [
    posTrack('Hips', [0, 0.45, 0.9, 1.35, 1.8], [
      [0, 1.07, 0],
      [0, 1.1, 0],
      [0, 1.065, 0],
      [0, 1.1, 0],
      [0, 1.07, 0],
    ]),
    quatTrack('Chest', [0, 0.9, 1.8], [[0.15, -0.05, 0.03], [0.17, 0.05, -0.03], [0.15, -0.05, 0.03]]),
    quatTrack('LeftThigh', [0, 0.9, 1.8], [[-0.28, 0, 0], [0.24, 0, 0], [-0.28, 0, 0]]),
    quatTrack('RightThigh', [0, 0.9, 1.8], [[0.24, 0, 0], [-0.28, 0, 0], [0.24, 0, 0]]),
    quatTrack('LeftUpperArm', [0, 0.9, 1.8], [[0.22, 0, 0.06], [-0.18, 0, 0.05], [0.22, 0, 0.06]]),
    quatTrack('RightUpperArm', [0, 0.9, 1.8], [[-0.14, 0, -0.08], [0.18, 0, -0.08], [-0.14, 0, -0.08]]),
    quatTrack('Jaw', [0, 0.9, 1.8], [[0.08, 0, 0], [0.14, 0, 0], [0.08, 0, 0]]),
  ]);

  // 3. Fast hunched chasing run
  const chase = new THREE.AnimationClip('chase', 0.66, [
    posTrack('Hips', [0, 0.165, 0.33, 0.495, 0.66], [
      [0, 1.02, 0],
      [0, 1.12, 0],
      [0, 1.01, 0],
      [0, 1.12, 0],
      [0, 1.02, 0],
    ]),
    quatTrack('Chest', [0, 0.33, 0.66], [[0.38, -0.14, 0], [0.4, 0.14, 0], [0.38, -0.14, 0]]),
    quatTrack('Head', [0, 0.33, 0.66], [[-0.28, 0.08, 0.08], [-0.3, -0.08, -0.08], [-0.28, 0.08, 0.08]]),
    quatTrack('LeftThigh', [0, 0.33, 0.66], [[-0.75, 0, 0], [0.64, 0, 0], [-0.75, 0, 0]]),
    quatTrack('RightThigh', [0, 0.33, 0.66], [[0.64, 0, 0], [-0.75, 0, 0], [0.64, 0, 0]]),
    quatTrack('LeftUpperArm', [0, 0.33, 0.66], [[-1.08, 0, 0.24], [0.32, 0, 0.18], [-1.08, 0, 0.24]]),
    quatTrack('RightUpperArm', [0, 0.33, 0.66], [[-0.86, 0, -0.26], [-1.32, 0, -0.22], [-0.86, 0, -0.26]]),
    quatTrack('Jaw', [0, 0.33, 0.66], [[0.38, 0, 0], [0.54, 0, 0], [0.38, 0, 0]]),
  ]);

  // 4. Sudden lunge attack
  const attack = new THREE.AnimationClip('attack', 0.85, [
    posTrack('Hips', [0, 0.25, 0.5, 0.85], [[0, 1.06, 0], [0, 1.0, -0.08], [0, 1.02, 0.2], [0, 1.06, 0]]),
    quatTrack('Chest', [0, 0.25, 0.5, 0.85], [[0.14, 0, 0], [-0.18, -0.28, 0], [0.48, 0.24, 0], [0.14, 0, 0]]),
    quatTrack('RightUpperArm', [0, 0.25, 0.5, 0.85], [[-0.15, 0, -0.1], [-2.25, -0.1, -0.2], [-0.2, 0.18, -0.1], [-0.15, 0, -0.1]]),
    quatTrack('LeftUpperArm', [0, 0.25, 0.5, 0.85], [[-0.1, 0, 0.1], [-1.1, 0, 0.35], [-1.38, -0.12, 0.15], [-0.1, 0, 0.1]]),
    quatTrack('Jaw', [0, 0.25, 0.5, 0.85], [[0.1, 0, 0], [0.58, 0, 0], [0.64, 0, 0], [0.1, 0, 0]]),
  ]);

  // 5. Door-opening eerie reach
  const openDoor = new THREE.AnimationClip('open_door', 1.8, [
    quatTrack('Chest', [0, 0.65, 1.2, 1.8], [[0.12, 0, 0], [0.22, -0.12, 0], [0.18, 0.08, 0], [0.12, 0, 0]]),
    quatTrack('LeftUpperArm', [0, 0.65, 1.2, 1.8], [[0.06, 0, 0.06], [-1.42, 0.08, 0.08], [-1.18, 0.18, 0.1], [0.06, 0, 0.06]]),
    quatTrack('LeftForearm', [0, 0.65, 1.2, 1.8], [[-0.1, 0, 0], [-0.18, 0, 0], [-0.55, 0, 0], [-0.1, 0, 0]]),
    quatTrack('Head', [0, 0.65, 1.2, 1.8], [[0, 0, 0], [0.05, 0.12, 0.22], [0.04, -0.1, 0.18], [0, 0, 0]]),
  ]);

  // 6. Searching & looking around
  const search = new THREE.AnimationClip('search', 3.4, [
    quatTrack('Chest', [0, 0.9, 2.3, 3.4], [[0.14, 0, 0], [0.18, -0.28, 0], [0.18, 0.3, 0], [0.14, 0, 0]]),
    quatTrack('Head', [0, 0.9, 1.7, 2.5, 3.4], [
      [0.02, 0, 0],
      [0.06, -0.62, 0.14],
      [0.02, 0.08, -0.18],
      [0.06, 0.64, -0.16],
      [0.02, 0, 0],
    ]),
  ]);

  // 7. Unnatural slow/sudden head turning
  const headTurn = new THREE.AnimationClip('head_turn', 2.4, [
    quatTrack('Neck', [0, 0.9, 1.4, 2.4], [[0, 0, 0], [0.04, 0.22, 0.22], [0.02, -0.35, -0.28], [0, 0, 0]]),
    quatTrack('Head', [0, 0.9, 1.15, 2.0, 2.4], [
      [0, 0, 0],
      [0.02, 0.38, 0.36],
      [0.05, -0.45, -0.44],
      [0.05, -0.42, -0.42],
      [0, 0, 0],
    ]),
  ]);

  // 8. Motionless unblinking staring
  const stare = new THREE.AnimationClip('stare', 3.0, [
    quatTrack('Chest', [0, 1.5, 3.0], [[0.1, 0, 0], [0.11, 0, 0], [0.1, 0, 0]]),
    quatTrack('Head', [0, 1.2, 2.4, 3.0], [[0, 0, 0.12], [0, 0, 0.22], [0, 0, 0.18], [0, 0, 0.12]]),
    quatTrack('Jaw', [0, 1.5, 3.0], [[0.06, 0, 0], [0.12, 0, 0], [0.06, 0, 0]]),
  ]);

  // 9. Terrifying scream
  const scream = new THREE.AnimationClip('scream', 1.4, [
    quatTrack('Chest', [0, 0.25, 1.0, 1.4], [[0.12, 0, 0], [-0.24, 0, 0], [-0.2, 0.05, 0], [0.12, 0, 0]]),
    quatTrack('Head', [0, 0.25, 1.0, 1.4], [[0, 0, 0], [-0.36, 0, 0.08], [-0.32, -0.06, -0.08], [0, 0, 0]]),
    quatTrack('Jaw', [0, 0.2, 1.05, 1.4], [[0.08, 0, 0], [0.68, 0, 0], [0.62, 0, 0], [0.08, 0, 0]]),
    quatTrack('LeftUpperArm', [0, 0.25, 1.0, 1.4], [[0.08, 0, 0.08], [-0.72, -0.18, 0.65], [-0.68, -0.15, 0.72], [0.08, 0, 0.08]]),
    quatTrack('RightUpperArm', [0, 0.25, 1.0, 1.4], [[0.08, 0, -0.08], [-0.88, 0.18, -0.65], [-0.82, 0.15, -0.72], [0.08, 0, -0.08]]),
  ]);

  // 10. Death / disappearance vanish sink
  const disappear = new THREE.AnimationClip('disappear', 2.0, [
    posTrack('Hips', [0, 0.6, 1.5, 2.0], [[0, 1.08, 0], [0, 0.96, -0.1], [0, 0.25, -0.16], [0, -0.4, -0.2]]),
    quatTrack('Chest', [0, 0.8, 2.0], [[0.1, 0, 0], [0.35, -0.45, 0.2], [0.72, -0.85, 0.35]]),
    quatTrack('Head', [0, 0.8, 2.0], [[0, 0, 0], [-0.35, 0.45, 0.4], [-0.55, 0.65, 0.55]]),
  ]);

  return {
    idle,
    walk,
    chase,
    attack,
    open_door: openDoor,
    search,
    head_turn: headTurn,
    stare,
    scream,
    disappear,
  };
}
