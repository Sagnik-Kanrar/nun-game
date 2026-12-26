import * as THREE from 'three';

export type CursedSantaAnimName =
  | 'idle'
  | 'breathing'
  | 'walk'
  | 'chase'
  | 'attack'
  | 'search'
  | 'look_door'
  | 'head_tilt'
  | 'scream'
  | 'grab'
  | 'victory'
  | 'defeat';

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
 * Generates real THREE.AnimationClip keyframes targeting named nodes inside CursedSantaRig.
 * Compatible with THREE.AnimationMixer and GLTFExporter.
 */
export function buildCursedSantaAnimations(): Record<CursedSantaAnimName, THREE.AnimationClip> {
  // 1. Idle (terrifying stillness with subtle weight shift & creeping head)
  const idle = new THREE.AnimationClip('idle', 4.0, [
    posTrack('Hips', [0, 2, 4], [[0, 1.06, 0], [0, 1.045, 0], [0, 1.06, 0]]),
    quatTrack('Chest', [0, 2, 4], [[0.09, 0, 0], [0.14, 0.03, 0], [0.09, 0, 0]]),
    quatTrack('Head', [0, 1.5, 3, 4], [[0, 0, 0], [0.04, 0.06, 0.08], [0.02, -0.05, -0.06], [0, 0, 0]]),
    quatTrack('LeftUpperArm', [0, 2, 4], [[0.08, 0, 0.08], [0.12, 0, 0.12], [0.08, 0, 0.08]]),
    quatTrack('RightUpperArm', [0, 2, 4], [[0.14, 0, -0.10], [0.19, 0, -0.13], [0.14, 0, -0.10]]),
    quatTrack('LeftForearm', [0, 2, 4], [[-0.22, 0, 0], [-0.28, 0, 0], [-0.22, 0, 0]]),
    quatTrack('RightForearm', [0, 2, 4], [[-0.35, 0, 0], [-0.42, 0, 0], [-0.35, 0, 0]]),
    quatTrack('Jaw', [0, 2, 4], [[0.05, 0, 0], [0.12, 0, 0], [0.05, 0, 0]]),
  ]);

  // 2. Heavy creepy breathing
  const breathing = new THREE.AnimationClip('breathing', 2.6, [
    quatTrack('Chest', [0, 1.2, 2.6], [[0.08, 0, 0], [0.01, 0, 0], [0.08, 0, 0]]),
    quatTrack('LeftShoulder', [0, 1.2, 2.6], [[0, 0, 0], [0, 0, -0.10], [0, 0, 0]]),
    quatTrack('RightShoulder', [0, 1.2, 2.6], [[0, 0, 0], [0, 0, 0.10], [0, 0, 0]]),
    quatTrack('Jaw', [0, 1.1, 2.6], [[0.04, 0, 0], [0.22, 0, 0], [0.04, 0, 0]]),
    quatTrack('Head', [0, 1.2, 2.6], [[0.06, 0, 0], [-0.06, 0, 0.04], [0.06, 0, 0]]),
  ]);

  // 3. Slow heavy lumbering walk
  const walk = new THREE.AnimationClip('walk', 1.6, [
    posTrack('Hips', [0, 0.4, 0.8, 1.2, 1.6], [
      [0, 1.04, 0],
      [0, 1.09, 0],
      [0, 1.03, 0],
      [0, 1.09, 0],
      [0, 1.04, 0],
    ]),
    quatTrack('Hips', [0, 0.4, 0.8, 1.2, 1.6], [
      [0, 0.07, -0.04],
      [0, 0, 0.02],
      [0, -0.07, 0.04],
      [0, 0, -0.02],
      [0, 0.07, -0.04],
    ]),
    quatTrack('Chest', [0, 0.8, 1.6], [[0.14, -0.08, 0.03], [0.16, 0.08, -0.03], [0.14, -0.08, 0.03]]),
    quatTrack('LeftThigh', [0, 0.4, 0.8, 1.2, 1.6], [
      [-0.42, 0, 0],
      [0, 0, 0],
      [0.36, 0, 0],
      [0.12, 0, 0],
      [-0.42, 0, 0],
    ]),
    quatTrack('LeftShin', [0, 0.4, 0.8, 1.2, 1.6], [
      [0.14, 0, 0],
      [0.06, 0, 0],
      [0.24, 0, 0],
      [0.52, 0, 0],
      [0.14, 0, 0],
    ]),
    quatTrack('RightThigh', [0, 0.4, 0.8, 1.2, 1.6], [
      [0.36, 0, 0],
      [0.12, 0, 0],
      [-0.42, 0, 0],
      [0, 0, 0],
      [0.36, 0, 0],
    ]),
    quatTrack('RightShin', [0, 0.4, 0.8, 1.2, 1.6], [
      [0.24, 0, 0],
      [0.52, 0, 0],
      [0.14, 0, 0],
      [0.06, 0, 0],
      [0.24, 0, 0],
    ]),
    quatTrack('LeftUpperArm', [0, 0.8, 1.6], [[0.34, 0, 0.1], [-0.26, 0, 0.08], [0.34, 0, 0.1]]),
    quatTrack('RightUpperArm', [0, 0.8, 1.6], [[-0.12, 0, -0.14], [0.22, 0, -0.14], [-0.12, 0, -0.14]]),
    quatTrack('RightForearm', [0, 0.8, 1.6], [[-0.45, 0, 0], [-0.32, 0, 0], [-0.45, 0, 0]]),
    quatTrack('SackRoot', [0, 0.4, 0.8, 1.2, 1.6], [
      [0.18, 0.22, 0.24],
      [0.24, 0.22, 0.28],
      [0.16, 0.22, 0.20],
      [0.24, 0.22, 0.28],
      [0.18, 0.22, 0.24],
    ]),
  ]);

  // 4. Fast hunched aggressive running chase
  const chase = new THREE.AnimationClip('chase', 0.72, [
    posTrack('Hips', [0, 0.18, 0.36, 0.54, 0.72], [
      [0, 1.0, 0],
      [0, 1.11, 0],
      [0, 0.99, 0],
      [0, 1.11, 0],
      [0, 1.0, 0],
    ]),
    quatTrack('Chest', [0, 0.36, 0.72], [[0.34, -0.14, 0], [0.36, 0.14, 0], [0.34, -0.14, 0]]),
    quatTrack('Head', [0, 0.36, 0.72], [[-0.24, 0.1, 0.08], [-0.26, -0.1, -0.08], [-0.24, 0.1, 0.08]]),
    quatTrack('LeftThigh', [0, 0.36, 0.72], [[-0.78, 0, 0], [0.68, 0, 0], [-0.78, 0, 0]]),
    quatTrack('LeftShin', [0, 0.18, 0.36, 0.54, 0.72], [
      [0.25, 0, 0],
      [0.75, 0, 0],
      [0.42, 0, 0],
      [0.92, 0, 0],
      [0.25, 0, 0],
    ]),
    quatTrack('RightThigh', [0, 0.36, 0.72], [[0.68, 0, 0], [-0.78, 0, 0], [0.68, 0, 0]]),
    quatTrack('RightShin', [0, 0.18, 0.36, 0.54, 0.72], [
      [0.42, 0, 0],
      [0.92, 0, 0],
      [0.25, 0, 0],
      [0.75, 0, 0],
      [0.42, 0, 0],
    ]),
    quatTrack('LeftUpperArm', [0, 0.36, 0.72], [[-0.85, 0, 0.25], [0.45, 0, 0.22], [-0.85, 0, 0.25]]),
    quatTrack('LeftForearm', [0, 0.36, 0.72], [[-0.65, 0, 0], [-0.95, 0, 0], [-0.65, 0, 0]]),
    quatTrack('RightUpperArm', [0, 0.36, 0.72], [[-0.62, 0.1, -0.35], [-1.05, 0.15, -0.25], [-0.62, 0.1, -0.35]]),
    quatTrack('RightForearm', [0, 0.36, 0.72], [[-0.52, 0, 0], [-0.3, 0, 0], [-0.52, 0, 0]]),
    quatTrack('Jaw', [0, 0.36, 0.72], [[0.28, 0, 0], [0.42, 0, 0], [0.28, 0, 0]]),
  ]);

  // 5. Heavy overhead rusty Christmas axe attack
  const attack = new THREE.AnimationClip('attack', 0.95, [
    quatTrack('Chest', [0, 0.32, 0.56, 0.95], [
      [0.12, 0, 0],
      [-0.22, -0.34, 0.08],
      [0.46, 0.28, -0.10],
      [0.12, 0, 0],
    ]),
    quatTrack('RightUpperArm', [0, 0.32, 0.56, 0.95], [
      [-0.2, 0, -0.15],
      [-2.35, -0.22, -0.32],
      [-0.18, 0.25, -0.12],
      [-0.2, 0, -0.15],
    ]),
    quatTrack('RightForearm', [0, 0.32, 0.56, 0.95], [
      [-0.4, 0, 0],
      [-0.95, 0, 0],
      [-0.12, 0, 0],
      [-0.4, 0, 0],
    ]),
    quatTrack('LeftUpperArm', [0, 0.32, 0.56, 0.95], [
      [-0.1, 0, 0.1],
      [-0.85, 0, 0.45],
      [0.32, 0, 0.2],
      [-0.1, 0, 0.1],
    ]),
    quatTrack('Jaw', [0, 0.32, 0.56, 0.95], [
      [0.08, 0, 0],
      [0.48, 0, 0],
      [0.54, 0, 0],
      [0.08, 0, 0],
    ]),
  ]);

  // 6. Searching for player
  const search = new THREE.AnimationClip('search', 3.4, [
    quatTrack('Chest', [0, 0.9, 2.2, 3.4], [
      [0.14, 0, 0],
      [0.18, -0.32, 0],
      [0.18, 0.34, 0],
      [0.14, 0, 0],
    ]),
    quatTrack('Head', [0, 0.9, 1.7, 2.6, 3.4], [
      [0.05, 0, 0],
      [0.08, -0.58, 0.16],
      [0.04, 0.08, -0.12],
      [0.08, 0.62, -0.18],
      [0.05, 0, 0],
    ]),
    quatTrack('LeftUpperArm', [0, 1.7, 3.4], [[-0.25, 0, 0.15], [-0.45, 0.12, 0.2], [-0.25, 0, 0.15]]),
    quatTrack('RightUpperArm', [0, 1.7, 3.4], [[-0.15, 0, -0.18], [-0.35, 0, -0.22], [-0.15, 0, -0.18]]),
  ]);

  // 7. Looking creepily through a doorway
  const lookDoor = new THREE.AnimationClip('look_door', 2.8, [
    posTrack('Hips', [0, 0.9, 2.1, 2.8], [[0, 1.04, 0], [0, 1.0, 0.08], [0, 1.0, 0.08], [0, 1.04, 0]]),
    quatTrack('Chest', [0, 0.9, 2.1, 2.8], [[0.1, 0, 0], [0.36, 0.12, 0.14], [0.34, -0.10, -0.06], [0.1, 0, 0]]),
    quatTrack('Head', [0, 0.9, 1.6, 2.2, 2.8], [
      [0, 0, 0],
      [-0.22, 0.35, 0.38],
      [-0.24, -0.32, -0.28],
      [-0.18, 0.18, 0.32],
      [0, 0, 0],
    ]),
    quatTrack('LeftUpperArm', [0, 0.9, 2.1, 2.8], [[0.1, 0, 0.1], [-1.05, 0.15, 0.22], [-1.05, 0.15, 0.22], [0.1, 0, 0.1]]),
    quatTrack('LeftForearm', [0, 0.9, 2.1, 2.8], [[-0.2, 0, 0], [-0.55, 0, 0], [-0.55, 0, 0], [-0.2, 0, 0]]),
  ]);

  // 8. Unnatural head tilt stare
  const headTilt = new THREE.AnimationClip('head_tilt', 2.4, [
    quatTrack('Neck', [0, 0.8, 1.8, 2.4], [[0, 0, 0], [0.06, 0, 0.28], [0.06, 0, 0.34], [0, 0, 0]]),
    quatTrack('Head', [0, 0.6, 1.3, 1.9, 2.4], [
      [0, 0, 0],
      [0.04, 0.08, 0.44],
      [0.02, 0.05, 0.52],
      [0.06, -0.06, -0.36],
      [0, 0, 0],
    ]),
    quatTrack('Jaw', [0, 0.9, 1.9, 2.4], [[0.06, 0, 0], [0.24, 0, 0], [0.28, 0, 0], [0.06, 0, 0]]),
  ]);

  // 9. Terrifying scream
  const scream = new THREE.AnimationClip('scream', 1.6, [
    quatTrack('Chest', [0, 0.3, 1.1, 1.6], [[0.12, 0, 0], [-0.22, 0, 0], [-0.18, 0.06, 0], [0.12, 0, 0]]),
    quatTrack('Head', [0, 0.28, 1.1, 1.6], [[0, 0, 0], [-0.36, 0, 0.10], [-0.32, -0.08, -0.10], [0, 0, 0]]),
    quatTrack('Jaw', [0, 0.25, 1.15, 1.6], [[0.06, 0, 0], [0.64, 0, 0], [0.58, 0, 0], [0.06, 0, 0]]),
    quatTrack('LeftUpperArm', [0, 0.28, 1.1, 1.6], [
      [0.1, 0, 0.1],
      [-0.85, -0.25, 0.85],
      [-0.78, -0.2, 0.92],
      [0.1, 0, 0.1],
    ]),
    quatTrack('RightUpperArm', [0, 0.28, 1.1, 1.6], [
      [0.1, 0, -0.1],
      [-1.15, 0.25, -0.82],
      [-1.08, 0.2, -0.90],
      [0.1, 0, -0.1],
    ]),
  ]);

  // 10. Grabbing lunge animation
  const grab = new THREE.AnimationClip('grab', 1.2, [
    posTrack('Hips', [0, 0.35, 0.8, 1.2], [[0, 1.05, 0], [0, 0.98, 0.22], [0, 1.02, 0.14], [0, 1.05, 0]]),
    quatTrack('Chest', [0, 0.35, 0.8, 1.2], [[0.1, 0, 0], [0.34, 0, 0], [0.22, 0, 0], [0.1, 0, 0]]),
    quatTrack('LeftUpperArm', [0, 0.35, 0.8, 1.2], [
      [0.05, 0, 0.1],
      [-1.42, 0.18, 0.22],
      [-1.25, -0.05, 0.15],
      [0.05, 0, 0.1],
    ]),
    quatTrack('RightUpperArm', [0, 0.35, 0.8, 1.2], [
      [0.05, 0, -0.1],
      [-1.38, -0.18, -0.25],
      [-1.18, 0.05, -0.18],
      [0.05, 0, -0.1],
    ]),
    quatTrack('LeftForearm', [0, 0.35, 0.8, 1.2], [[-0.25, 0, 0], [-0.45, 0, 0], [-0.92, 0, 0], [-0.25, 0, 0]]),
    quatTrack('RightForearm', [0, 0.35, 0.8, 1.2], [[-0.25, 0, 0], [-0.45, 0, 0], [-0.88, 0, 0], [-0.25, 0, 0]]),
    quatTrack('Jaw', [0, 0.35, 0.8, 1.2], [[0.08, 0, 0], [0.46, 0, 0], [0.22, 0, 0], [0.08, 0, 0]]),
  ]);

  // 11. Victory (menacing towering laugh holding weapon aloft)
  const victory = new THREE.AnimationClip('victory', 2.4, [
    quatTrack('Chest', [0, 0.8, 1.6, 2.4], [[0.08, 0, 0], [-0.14, 0, 0], [-0.08, 0, 0], [0.08, 0, 0]]),
    quatTrack('RightUpperArm', [0, 0.7, 1.8, 2.4], [[0.1, 0, -0.1], [-2.55, 0, -0.28], [-2.42, 0, -0.22], [0.1, 0, -0.1]]),
    quatTrack('LeftUpperArm', [0, 0.7, 1.8, 2.4], [[0.1, 0, 0.1], [-0.55, 0, 0.42], [-0.42, 0, 0.36], [0.1, 0, 0.1]]),
    quatTrack('Head', [0, 0.7, 1.2, 1.8, 2.4], [[0, 0, 0], [-0.28, 0, 0.08], [-0.18, 0, -0.08], [-0.28, 0, 0.06], [0, 0, 0]]),
    quatTrack('Jaw', [0, 0.7, 1.1, 1.5, 2.4], [[0.1, 0, 0], [0.55, 0, 0], [0.32, 0, 0], [0.55, 0, 0], [0.1, 0, 0]]),
  ]);

  // 12. Defeat (staggering collapse onto knee)
  const defeat = new THREE.AnimationClip('defeat', 2.0, [
    posTrack('Hips', [0, 0.8, 1.6, 2.0], [[0, 1.06, 0], [0, 0.78, -0.1], [0, 0.52, -0.16], [0, 0.48, -0.16]]),
    quatTrack('Chest', [0, 0.8, 2.0], [[0.1, 0, 0], [0.42, -0.15, 0.12], [0.68, 0.1, 0.18]]),
    quatTrack('Head', [0, 0.8, 2.0], [[0, 0, 0], [0.35, -0.2, 0.25], [0.52, 0, 0.35]]),
    quatTrack('LeftThigh', [0, 1.2, 2.0], [[0, 0, 0], [-0.85, 0, 0], [-1.05, 0, 0]]),
    quatTrack('RightThigh', [0, 1.2, 2.0], [[0, 0, 0], [0.45, 0, 0], [0.65, 0, 0]]),
    quatTrack('RightUpperArm', [0, 1.2, 2.0], [[0.1, 0, -0.1], [0.35, 0, -0.4], [0.45, 0, -0.55]]),
  ]);

  return {
    idle,
    breathing,
    walk,
    chase,
    attack,
    search,
    look_door: lookDoor,
    head_tilt: headTilt,
    scream,
    grab,
    victory,
    defeat,
  };
}
