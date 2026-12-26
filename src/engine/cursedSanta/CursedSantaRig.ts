import * as THREE from 'three';
import { createCursedSantaTextures, type CursedSantaTextureSet } from './textures';

export interface FingerJoint {
  base: THREE.Group;
  tip: THREE.Group;
}

export interface CursedSantaJoints {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  smileCornerL: THREE.Mesh;
  smileCornerR: THREE.Mesh;
  beardRoot: THREE.Group;
  beardTip: THREE.Group;
  hatTip: THREE.Group;
  leftShoulder: THREE.Group;
  leftUpperArm: THREE.Group;
  leftForearm: THREE.Group;
  leftHand: THREE.Group;
  rightShoulder: THREE.Group;
  rightUpperArm: THREE.Group;
  rightForearm: THREE.Group;
  rightHand: THREE.Group;
  weaponRoot: THREE.Group;
  sackRoot: THREE.Group;
  leftThigh: THREE.Group;
  leftShin: THREE.Group;
  leftFoot: THREE.Group;
  rightThigh: THREE.Group;
  rightShin: THREE.Group;
  rightFoot: THREE.Group;
  coatFront: THREE.Group;
  coatBack: THREE.Group;
  beltOrnaments: THREE.Group[];
  leftFingers: FingerJoint[];
  rightFingers: FingerJoint[];
}

export interface CursedSantaRig {
  group: THREE.Group;
  joints: CursedSantaJoints;
  eyeMaterial: THREE.MeshPhysicalMaterial;
  auraPoints: THREE.Points;
  auraMaterial: THREE.PointsMaterial;
  weaponRimLight: THREE.PointLight;
  setAggression: (level: number, elapsed: number) => void;
  setEyeAlert: (level: number) => void;
  setSmileFactor: (factor: number) => void;
  updateSecondaryMotion: (dt: number, elapsed: number, moveSpeed: number, twitchAmount: number) => void;
  dispose: () => void;
}

function buildArticulatedBonyHand(
  skinMat: THREE.Material,
  nailMat: THREE.Material,
  side: -1 | 1,
  gripping: boolean
): { hand: THREE.Group; fingers: FingerJoint[] } {
  const hand = new THREE.Group();
  hand.name = side === -1 ? 'LeftHand' : 'RightHand';

  // Gaunt bony palm with protruding metacarpal knuckles
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.088, 0.032), skinMat);
  palm.position.set(0, -0.044, 0);
  palm.castShadow = true;
  hand.add(palm);

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.045, 8), skinMat);
  wrist.position.set(0, 0.008, 0);
  hand.add(wrist);

  const fingers: FingerJoint[] = [];
  const lengths = [0.056, 0.064, 0.061, 0.048];
  const xOffsets = [-0.024, -0.008, 0.008, 0.024];

  for (let i = 0; i < 4; i++) {
    const base = new THREE.Group();
    base.name = `${side === -1 ? 'L' : 'R'}Finger${i}_Base`;
    base.position.set(xOffsets[i] * side, -0.084, 0.005);

    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 6, 6), skinMat);
    base.add(knuckle);

    const prox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0072, 0.0062, lengths[i] * 0.58, 6),
      skinMat
    );
    prox.position.y = -lengths[i] * 0.29;
    base.add(prox);

    const tip = new THREE.Group();
    tip.name = `${side === -1 ? 'L' : 'R'}Finger${i}_Tip`;
    tip.position.y = -lengths[i] * 0.58;

    const midKnuckle = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 5, 5), skinMat);
    tip.add(midKnuckle);

    const dist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.0042, lengths[i] * 0.56, 6),
      skinMat
    );
    dist.position.y = -lengths[i] * 0.28;
    tip.add(dist);

    // Long, dirty, hooked fingernail
    const nail = new THREE.Mesh(new THREE.ConeGeometry(0.0048, 0.022, 5), nailMat);
    nail.position.set(0, -lengths[i] * 0.58, 0.003);
    nail.rotation.x = Math.PI + 0.22;
    tip.add(nail);

    base.rotation.x = gripping ? 1.15 : 0.22 + i * 0.04;
    tip.rotation.x = gripping ? 1.2 : 0.28 + i * 0.03;

    base.add(tip);
    hand.add(base);
    fingers.push({ base, tip });
  }

  // Long opposable thumb
  const thumbBase = new THREE.Group();
  thumbBase.name = `${side === -1 ? 'L' : 'R'}Thumb_Base`;
  thumbBase.position.set(0.034 * side, -0.04, 0.015);
  thumbBase.rotation.z = -0.58 * side;
  thumbBase.rotation.x = gripping ? 0.85 : 0.25;

  const tProx = new THREE.Mesh(new THREE.CylinderGeometry(0.0082, 0.0068, 0.046, 6), skinMat);
  tProx.position.y = -0.023;
  thumbBase.add(tProx);

  const thumbTip = new THREE.Group();
  thumbTip.position.y = -0.046;
  thumbTip.rotation.x = gripping ? 0.72 : 0.18;
  const tNail = new THREE.Mesh(new THREE.ConeGeometry(0.0052, 0.02, 5), nailMat);
  tNail.position.set(0, -0.016, 0.002);
  tNail.rotation.x = Math.PI + 0.15;
  thumbTip.add(tNail);
  thumbBase.add(thumbTip);
  hand.add(thumbBase);
  fingers.push({ base: thumbBase, tip: thumbTip });

  return { hand, fingers };
}

function buildChristmasAxeWeapon(
  candyIronMat: THREE.Material,
  rustIronMat: THREE.Material,
  sackMat: THREE.Material,
  driedBloodMat: THREE.Material
): THREE.Group {
  const weapon = new THREE.Group();
  weapon.name = 'WeaponRoot';

  // Long twisted iron candy-cane shaft (~1.42 m)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.38, 10), candyIronMat);
  shaft.position.y = 0.22;
  shaft.castShadow = true;
  weapon.add(shaft);

  // Curved iron candy-cane crook at the top pommel
  const crook = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 14, Math.PI * 1.1), candyIronMat);
  crook.position.set(0.11, 0.88, 0);
  crook.rotation.z = -0.08;
  crook.castShadow = true;
  weapon.add(crook);

  const crookSpike = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.12, 6), rustIronMat);
  crookSpike.position.set(0.22, 0.84, 0);
  crookSpike.rotation.z = -Math.PI * 0.88;
  weapon.add(crookSpike);

  // Stained burlap grip wraps
  for (let i = 0; i < 3; i++) {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.009, 6, 10), sackMat);
    wrap.rotation.x = Math.PI / 2 + (i % 2 === 0 ? 0.18 : -0.18);
    wrap.position.y = -0.12 + i * 0.075;
    weapon.add(wrap);
  }

  // Heavy collar binding the axe head
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.14, 0.068), rustIronMat);
  collar.position.set(0, 0.68, 0);
  weapon.add(collar);

  // Large notched crescent axe blade
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0.065);
  bladeShape.quadraticCurveTo(-0.18, 0.13, -0.34, 0.22);
  bladeShape.quadraticCurveTo(-0.37, 0.08, -0.35, 0.04); // notch
  bladeShape.lineTo(-0.31, 0.015);
  bladeShape.quadraticCurveTo(-0.36, -0.08, -0.33, -0.22);
  bladeShape.quadraticCurveTo(-0.16, -0.14, 0, -0.065);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  bladeGeo.center();
  const blade = new THREE.Mesh(bladeGeo, rustIronMat);
  blade.position.set(-0.19, 0.68, 0);
  blade.castShadow = true;
  weapon.add(blade);

  // Dried blood crust along cutting edge
  const edgeCrust = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.34, 0.032), driedBloodMat);
  edgeCrust.position.set(-0.35, 0.68, 0);
  weapon.add(edgeCrust);

  // Opposite rear pick spike
  const rearSpike = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.18, 6), rustIronMat);
  rearSpike.position.set(0.11, 0.68, 0);
  rearSpike.rotation.z = -Math.PI / 2;
  weapon.add(rearSpike);

  // Hanging iron chain loop off the pommel
  for (let i = 0; i < 4; i++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 5, 8), rustIronMat);
    link.position.set(0, -0.49 - i * 0.036, 0);
    link.rotation.y = (i % 2) * (Math.PI / 2);
    weapon.add(link);
  }

  return weapon;
}

function buildGiftSack(
  sackMat: THREE.Material,
  leatherMat: THREE.Material,
  rustIronMat: THREE.Material
): THREE.Group {
  const sackRoot = new THREE.Group();
  sackRoot.name = 'SackRoot';

  // Main bulging slumped burlap body
  const mainBag = new THREE.Mesh(new THREE.SphereGeometry(0.30, 12, 10), sackMat);
  mainBag.scale.set(0.88, 1.38, 0.72);
  mainBag.position.set(0.04, -0.18, -0.02);
  mainBag.castShadow = true;
  sackRoot.add(mainBag);

  // Mysterious internal bulges poking through the cloth
  const bulge1 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), sackMat);
  bulge1.position.set(-0.12, -0.06, -0.16);
  sackRoot.add(bulge1);

  const bulge2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.14), sackMat);
  bulge2.position.set(0.14, -0.26, -0.15);
  bulge2.rotation.set(0.3, 0.2, -0.25);
  sackRoot.add(bulge2);

  // Cinched neck + rope knot
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.16, 0.18, 10), sackMat);
  neck.position.set(0.02, 0.24, 0.03);
  sackRoot.add(neck);

  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 6, 12), leatherMat);
  rope.rotation.x = Math.PI / 2;
  rope.position.set(0.02, 0.23, 0.03);
  sackRoot.add(rope);

  // Flared ruffled top opening
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.085, 0.12, 10, 1, true), sackMat);
  rim.position.set(0.02, 0.34, 0.03);
  sackRoot.add(rim);

  // Mysterious peeking jagged object (rusted iron prong/antler silhouette)
  const peekPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.28, 6), rustIronMat);
  peekPipe.position.set(-0.04, 0.42, 0.02);
  peekPipe.rotation.set(-0.22, 0, 0.32);
  sackRoot.add(peekPipe);

  return sackRoot;
}

/**
 * Builds the full, articulated, AnimationMixer-compatible Cursed Santa 3D rig (~2.22m tall).
 * Fully modular — zero coupling to maps, camera, or player controller.
 */
export function buildCursedSantaRig(): CursedSantaRig {
  const tex: CursedSantaTextureSet = createCursedSantaTextures();
  const disposables: { dispose: () => void }[] = [];

  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.skinMap,
      bumpMap: tex.skinBump,
      bumpScale: 0.022,
      roughnessMap: tex.skinRoughness,
      roughness: 0.72,
      metalness: 0.02,
    })
  );

  const socketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#100c0d',
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const coatMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.coatMap,
      bumpMap: tex.coatBump,
      bumpScale: 0.032,
      roughnessMap: tex.coatRoughness,
      roughness: 0.9,
      metalness: 0.03,
      side: THREE.DoubleSide,
    })
  );

  const furMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.furMap,
      bumpMap: tex.furBump,
      bumpScale: 0.04,
      roughness: 0.95,
      metalness: 0.01,
    })
  );

  const beardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.beardMap,
      bumpMap: tex.beardBump,
      bumpScale: 0.035,
      roughness: 0.92,
      metalness: 0.01,
      side: THREE.DoubleSide,
    })
  );

  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.leatherMap,
      bumpMap: tex.leatherBump,
      bumpScale: 0.024,
      roughness: 0.62,
      metalness: 0.08,
    })
  );

  const rustIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.rustMetalMap,
      bumpMap: tex.rustMetalBump,
      bumpScale: 0.03,
      roughness: 0.64,
      metalness: 0.78,
    })
  );

  const brassBellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#7a5e2d',
      bumpMap: tex.rustMetalBump,
      bumpScale: 0.014,
      roughness: 0.42,
      metalness: 0.85,
    })
  );

  const sackMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.sackMap,
      bumpMap: tex.sackBump,
      bumpScale: 0.038,
      roughness: 0.95,
      metalness: 0.01,
      side: THREE.DoubleSide,
    })
  );

  const candyIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.candyIronMap,
      bumpMap: tex.rustMetalBump,
      bumpScale: 0.025,
      roughness: 0.52,
      metalness: 0.65,
    })
  );

  const nailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2b241c',
      roughness: 0.48,
      metalness: 0.08,
    })
  );

  const teethMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#a89a7a',
      roughness: 0.52,
      metalness: 0.04,
    })
  );

  const lipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4f292b',
      roughness: 0.72,
      metalness: 0.02,
    })
  );

  const mouthInsideMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1b0708',
      roughness: 0.92,
    })
  );

  const driedBloodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2c0708',
      roughness: 0.42,
      metalness: 0.08,
    })
  );

  // Realistic wet eye with subtle clearcoat glint; emissive only faintly activates on alert
  const eyeMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: tex.eyeMap,
      roughness: 0.14,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      emissive: new THREE.Color('#5b0a0a'),
      emissiveIntensity: 0.0,
    })
  );

  // ── Root & Skeleton Hierarchy ──
  const root = new THREE.Group();
  root.name = 'CursedSantaRoot';

  const hips = new THREE.Group();
  hips.name = 'Hips';
  hips.position.set(0, 1.06, 0);
  root.add(hips);

  // ── Legs & Large Heavy Black Leather Boots ──
  const buildLeg = (side: -1 | 1) => {
    const thigh = new THREE.Group();
    thigh.name = side === -1 ? 'LeftThigh' : 'RightThigh';
    thigh.position.set(0.145 * side, -0.02, 0);

    const thighMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.088, 0.48, 10), coatMat);
    thighMesh.position.y = -0.24;
    thighMesh.castShadow = true;
    thigh.add(thighMesh);

    const shin = new THREE.Group();
    shin.name = side === -1 ? 'LeftShin' : 'RightShin';
    shin.position.y = -0.48;

    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.086, 0.44, 10), leatherMat);
    bootShaft.position.y = -0.22;
    bootShaft.castShadow = true;
    shin.add(bootShaft);

    const bootCuff = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 6, 12), leatherMat);
    bootCuff.rotation.x = Math.PI / 2;
    bootCuff.position.y = -0.02;
    shin.add(bootCuff);

    const foot = new THREE.Group();
    foot.name = side === -1 ? 'LeftFoot' : 'RightFoot';
    foot.position.set(0, -0.46, 0.02);

    const bootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.11, 0.30), leatherMat);
    bootUpper.position.set(0, -0.035, 0.065);
    bootUpper.castShadow = true;
    foot.add(bootUpper);

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), leatherMat);
    toeCap.scale.set(0.95, 0.72, 1.0);
    toeCap.position.set(0, -0.04, 0.21);
    foot.add(toeCap);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.032, 0.32), rustIronMat);
    sole.position.set(0, -0.092, 0.068);
    foot.add(sole);

    shin.add(foot);
    thigh.add(shin);
    hips.add(thigh);
    return { thigh, shin, foot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // ── Torn Coat Tails (front & back sway panels) ──
  const coatFront = new THREE.Group();
  coatFront.name = 'CoatFront';
  coatFront.position.set(0, -0.02, 0.02);
  const frontPanel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.44, 0.88, 12, 1, true, -Math.PI * 0.48, Math.PI * 0.96),
    coatMat
  );
  frontPanel.position.y = -0.42;
  frontPanel.castShadow = true;
  coatFront.add(frontPanel);
  const furHemF = new THREE.Mesh(
    new THREE.TorusGeometry(0.43, 0.044, 7, 14, Math.PI * 0.96),
    furMat
  );
  furHemF.rotation.x = Math.PI / 2;
  furHemF.rotation.z = Math.PI * 0.02;
  furHemF.position.y = -0.85;
  coatFront.add(furHemF);
  hips.add(coatFront);

  const coatBack = new THREE.Group();
  coatBack.name = 'CoatBack';
  coatBack.position.set(0, -0.02, -0.02);
  const backPanel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.46, 0.92, 12, 1, true, Math.PI * 0.52, Math.PI * 0.96),
    coatMat
  );
  backPanel.position.y = -0.44;
  backPanel.castShadow = true;
  coatBack.add(backPanel);
  const furHemB = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.044, 7, 14, Math.PI * 0.96),
    furMat
  );
  furHemB.rotation.x = Math.PI / 2;
  furHemB.rotation.z = Math.PI * 1.02;
  furHemB.position.y = -0.89;
  coatBack.add(furHemB);
  hips.add(coatBack);

  // Pelvis wrap & wide old leather belt with rusty buckle
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.20, 14), coatMat);
  pelvis.position.y = 0.06;
  hips.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.302, 0.302, 0.115, 16), leatherMat);
  belt.position.y = 0.09;
  hips.add(belt);

  const buckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.13, 0.04), rustIronMat);
  buckleFrame.position.set(0, 0.09, 0.295);
  hips.add(buckleFrame);
  const buckleHole = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.072, 0.048), leatherMat);
  buckleHole.position.set(0, 0.09, 0.295);
  hips.add(buckleHole);

  // Broken Christmas ornaments & small tarnished brass bells hanging from belt
  const beltOrnaments: THREE.Group[] = [];
  const ornamentColors = ['#581014', '#6d5722', '#173828'];
  [-0.24, -0.14, 0.18, 0.27].forEach((ox, idx) => {
    const orbGroup = new THREE.Group();
    const oz = idx === 0 || idx === 3 ? 0.19 : 0.265;
    orbGroup.position.set(ox, 0.04, oz);

    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.09, 5), rustIronMat);
    chain.position.y = -0.045;
    orbGroup.add(chain);

    if (idx % 2 === 0) {
      // Cracked broken glass bauble
      const baubleMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: ornamentColors[idx % ornamentColors.length],
          roughness: 0.28,
          metalness: 0.65,
          clearcoat: 0.8,
        })
      );
      const bauble = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 10, 8, 0, Math.PI * 1.65),
        baubleMat
      );
      bauble.position.y = -0.12;
      bauble.rotation.set(0.3, idx * 1.2, 0.4);
      orbGroup.add(bauble);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.022, 6), rustIronMat);
      cap.position.y = -0.082;
      orbGroup.add(cap);
    } else {
      // Tarnished brass bell
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.068, 8), brassBellMat);
      bell.position.y = -0.115;
      orbGroup.add(bell);
      const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), rustIronMat);
      clapper.position.y = -0.148;
      orbGroup.add(clapper);
    }
    hips.add(orbGroup);
    beltOrnaments.push(orbGroup);
  });

  // ── Spine & Tall Gaunt-Broad Chest ──
  const spine = new THREE.Group();
  spine.name = 'Spine';
  spine.position.set(0, 0.14, 0);
  hips.add(spine);

  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.28, 12), coatMat);
  waist.position.y = 0.14;
  waist.castShadow = true;
  spine.add(waist);

  const chest = new THREE.Group();
  chest.name = 'Chest';
  chest.position.set(0, 0.28, 0.01);
  chest.rotation.x = 0.09; // Slight predatory forward hunch
  spine.add(chest);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.255, 0.46, 14), coatMat);
  torso.scale.set(1.12, 1.0, 0.84);
  torso.position.y = 0.22;
  torso.castShadow = true;
  chest.add(torso);

  // Ragged front vertical fur trim stripe + tarnished brass buttons
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.62, 0.055), furMat);
  frontTrim.position.set(0, 0.14, 0.235);
  chest.add(frontTrim);

  [0.08, 0.22, 0.34].forEach((by) => {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.018, 8), rustIronMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0.04, by, 0.26);
    chest.add(btn);
  });

  // Dirty matted fur shoulder mantle / collar
  const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.068, 8, 16), furMat);
  furCollar.scale.set(1.14, 1.0, 0.86);
  furCollar.rotation.x = Math.PI / 2 + 0.08;
  furCollar.position.set(0, 0.44, 0.02);
  furCollar.castShadow = true;
  chest.add(furCollar);

  // Diagonal worn leather strap across chest holding the gift sack
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.64, 0.03), leatherMat);
  strap.position.set(-0.04, 0.24, 0.215);
  strap.rotation.z = -0.58;
  chest.add(strap);

  // Huge worn-out gift sack slung over left shoulder / back
  const sackRoot = buildGiftSack(sackMat, leatherMat, rustIronMat);
  sackRoot.position.set(-0.22, 0.24, -0.26);
  sackRoot.rotation.set(0.18, 0.22, 0.26);
  chest.add(sackRoot);

  // ── Neck & Sculpted Horrifying Head ──
  const neck = new THREE.Group();
  neck.name = 'Neck';
  neck.position.set(0, 0.47, 0.03);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.095, 0.14, 10), skinMat);
  neckMesh.position.y = 0.05;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 0.13, 0.02);
  neck.add(head);

  // Elongated gaunt cranium
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.148, 20, 18), skinMat);
  cranium.scale.set(0.92, 1.12, 1.0);
  cranium.position.set(0, 0.10, 0);
  cranium.castShadow = true;
  head.add(cranium);

  // Sharp sunken cheekbones
  [-0.088, 0.088].forEach((cx) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), skinMat);
    cheek.scale.set(0.9, 0.72, 0.88);
    cheek.position.set(cx, 0.055, 0.095);
    head.add(cheek);
  });

  // Heavy furrowed brow ridge overhanging deep black sockets
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.034, 0.068), skinMat);
  brow.position.set(0, 0.155, 0.118);
  brow.rotation.x = 0.18;
  head.add(brow);

  // Bushy tangled white eyebrows
  [-0.052, 0.052].forEach((bx, idx) => {
    const eBrow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.022, 0.034), beardMat);
    eBrow.position.set(bx, 0.158, 0.142);
    eBrow.rotation.z = idx === 0 ? -0.26 : 0.26;
    head.add(eBrow);
  });

  // Crooked gaunt frostbitten nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.082, 7), skinMat);
  nose.position.set(0, 0.092, 0.156);
  nose.rotation.x = 0.36;
  head.add(nose);

  // Deep black eye sockets + realistic wet bloodshot eyes
  [-0.05, 0.05].forEach((ex, idx) => {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), socketMat);
    socket.scale.set(1.12, 0.9, 0.85);
    socket.position.set(ex, 0.116, 0.112);
    head.add(socket);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0175, 12, 12), eyeMaterial);
    eye.name = idx === 0 ? 'LeftEye' : 'RightEye';
    eye.position.set(ex, 0.116, 0.13);
    head.add(eye);
  });

  // Dark mouth cavity + upper discolored teeth
  const mouthCavity = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.052, 0.05), mouthInsideMat);
  mouthCavity.position.set(0, 0.018, 0.105);
  head.add(mouthCavity);

  for (let i = 0; i < 6; i++) {
    const tx = -0.04 + i * 0.016;
    const h = i === 1 || i === 4 ? 0.022 : 0.017;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.012, h, 0.012), teethMat);
    tooth.position.set(tx, 0.032 - (i % 2) * 0.002, 0.128);
    tooth.rotation.z = (i - 2.5) * 0.07;
    head.add(tooth);
  }

  // Creeping terrifying smile corners (widened via setSmileFactor)
  const smileCornerL = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.013, 0.018), lipMat);
  smileCornerL.position.set(-0.058, 0.024, 0.126);
  smileCornerL.rotation.z = -0.25;
  const smileCornerR = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.013, 0.018), lipMat);
  smileCornerR.position.set(0.058, 0.024, 0.126);
  smileCornerR.rotation.z = 0.25;
  head.add(smileCornerL, smileCornerR);

  // Articulated jaw with lower crooked teeth & tangled beard hanging from chin
  const jaw = new THREE.Group();
  jaw.name = 'Jaw';
  jaw.position.set(0, 0.032, 0.06);
  const chinMesh = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.075, 0.095), skinMat);
  chinMesh.position.set(0, -0.036, 0.025);
  jaw.add(chinMesh);

  for (let i = 0; i < 5; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.011), teethMat);
    tooth.position.set(-0.034 + i * 0.017, -0.014, 0.072);
    tooth.rotation.z = ((i % 2) - 0.5) * 0.18;
    jaw.add(tooth);
  }

  // Long dirty tangled white beard (segmented for sway animation)
  const beardRoot = new THREE.Group();
  beardRoot.name = 'BeardRoot';
  beardRoot.position.set(0, -0.048, 0.055);
  const beardUpper = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.26, 10), beardMat);
  beardUpper.scale.set(1.0, 1.0, 0.62);
  beardUpper.rotation.x = Math.PI;
  beardUpper.position.set(0, -0.11, 0.01);
  beardRoot.add(beardUpper);

  // Side tangled mustache tufts
  [-0.058, 0.058].forEach((mx, idx) => {
    const must = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.115, 7), beardMat);
    must.position.set(mx, 0.042, 0.026);
    must.rotation.z = idx === 0 ? -0.95 : 0.95;
    must.rotation.x = 0.22;
    beardRoot.add(must);
  });

  const beardTip = new THREE.Group();
  beardTip.name = 'BeardTip';
  beardTip.position.set(0, -0.22, 0.01);
  const beardLower = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.34, 9), beardMat);
  beardLower.scale.set(0.95, 1.0, 0.52);
  beardLower.rotation.x = Math.PI;
  beardLower.position.y = -0.14;
  beardTip.add(beardLower);
  beardRoot.add(beardTip);
  jaw.add(beardRoot);
  head.add(jaw);

  // Messy dirty white hair tufts spilling out from under hat
  [-0.13, -0.10, 0.10, 0.13, 0].forEach((hx, idx) => {
    const hair = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.24, 6), beardMat);
    hair.rotation.x = Math.PI + (idx === 4 ? 0.3 : 0.12);
    hair.rotation.z = hx * 1.4;
    hair.position.set(hx, 0.10, idx === 4 ? -0.13 : -0.05);
    head.add(hair);
  });

  // Tattered red Santa hat with sagging fur-trimmed brim and drooping pom-pom
  const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.046, 8, 16), furMat);
  hatBrim.rotation.x = Math.PI / 2 - 0.12;
  hatBrim.position.set(0, 0.20, -0.01);
  hatBrim.castShadow = true;
  head.add(hatBrim);

  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.148, 0.26, 12), coatMat);
  hatCone.position.set(0, 0.31, -0.045);
  hatCone.rotation.x = -0.35;
  hatCone.castShadow = true;
  head.add(hatCone);

  const hatTip = new THREE.Group();
  hatTip.name = 'HatTip';
  hatTip.position.set(0.04, 0.39, -0.12);
  const droop = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.28, 10), coatMat);
  droop.rotation.x = -1.65;
  droop.rotation.z = -0.32;
  droop.position.set(0.04, -0.03, -0.12);
  hatTip.add(droop);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), furMat);
  pom.position.set(0.09, -0.05, -0.24);
  hatTip.add(pom);
  head.add(hatTip);

  // ── Arms (Left free clawed hand, Right gripping rusty Christmas axe) ──
  const buildArm = (side: -1 | 1, withWeapon: boolean) => {
    const shoulder = new THREE.Group();
    shoulder.name = side === -1 ? 'LeftShoulder' : 'RightShoulder';
    shoulder.position.set(0.35 * side, 0.41, 0.01);
    chest.add(shoulder);

    const upperArm = new THREE.Group();
    upperArm.name = side === -1 ? 'LeftUpperArm' : 'RightUpperArm';
    shoulder.add(upperArm);

    const upperSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.078, 0.36, 10),
      coatMat
    );
    upperSleeve.position.y = -0.18;
    upperSleeve.castShadow = true;
    upperArm.add(upperSleeve);

    const forearm = new THREE.Group();
    forearm.name = side === -1 ? 'LeftForearm' : 'RightForearm';
    forearm.position.y = -0.36;
    upperArm.add(forearm);

    const foreSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.078, 0.088, 0.34, 10),
      coatMat
    );
    foreSleeve.position.y = -0.17;
    foreSleeve.castShadow = true;
    forearm.add(foreSleeve);

    // Dirty ragged fur sleeve cuff
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.032, 7, 12), furMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.33;
    forearm.add(cuff);

    const { hand, fingers } = buildArticulatedBonyHand(skinMat, nailMat, side, withWeapon);
    hand.position.set(0, -0.36, 0);
    forearm.add(hand);

    let weaponRoot: THREE.Group | null = null;
    if (withWeapon) {
      weaponRoot = buildChristmasAxeWeapon(candyIronMat, rustIronMat, sackMat, driedBloodMat);
      weaponRoot.position.set(-0.01, -0.05, 0.05);
      weaponRoot.rotation.set(Math.PI * 0.42, 0, 0.08);
      hand.add(weaponRoot);
    }

    return { shoulder, upperArm, forearm, hand, fingers, weaponRoot };
  };

  const leftArm = buildArm(-1, false);
  const rightArm = buildArm(1, true);
  const weaponRoot = rightArm.weaponRoot!;

  // Subtle weapon frost-ash aura & low crimson rim light active ONLY during attack/chase
  const particleCount = 44;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 1.1;
    positions[i * 3 + 1] = 0.6 + Math.random() * 1.6;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 1.1;
  }
  const auraGeo = new THREE.BufferGeometry();
  auraGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  disposables.push(auraGeo);

  const auraMaterial = trackMat(
    new THREE.PointsMaterial({
      color: '#5a1e1c',
      size: 0.075,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const auraPoints = new THREE.Points(auraGeo, auraMaterial);
  auraPoints.name = 'SupernaturalAura';
  root.add(auraPoints);

  const weaponRimLight = new THREE.PointLight('#7f1d1d', 0.0, 3.6, 2.0);
  weaponRimLight.position.set(0.25, 1.5, 0.4);
  root.add(weaponRimLight);

  const joints: CursedSantaJoints = {
    root,
    hips,
    spine,
    chest,
    neck,
    head,
    jaw,
    smileCornerL,
    smileCornerR,
    beardRoot,
    beardTip,
    hatTip,
    leftShoulder: leftArm.shoulder,
    leftUpperArm: leftArm.upperArm,
    leftForearm: leftArm.forearm,
    leftHand: leftArm.hand,
    rightShoulder: rightArm.shoulder,
    rightUpperArm: rightArm.upperArm,
    rightForearm: rightArm.forearm,
    rightHand: rightArm.hand,
    weaponRoot,
    sackRoot,
    leftThigh: leftLeg.thigh,
    leftShin: leftLeg.shin,
    leftFoot: leftLeg.foot,
    rightThigh: rightLeg.thigh,
    rightShin: rightLeg.shin,
    rightFoot: rightLeg.foot,
    coatFront,
    coatBack,
    beltOrnaments,
    leftFingers: leftArm.fingers,
    rightFingers: rightArm.fingers,
  };

  let smileLevel = 0;

  return {
    group: root,
    joints,
    eyeMaterial,
    auraPoints,
    auraMaterial,
    weaponRimLight,
    setEyeAlert: (level: number) => {
      const clamped = THREE.MathUtils.clamp(level, 0, 1);
      // Subtle eerie red tint inside dark eyes only on detection — NOT glowing bulbs
      eyeMaterial.emissiveIntensity = clamped * 0.58;
    },
    setAggression: (level: number, elapsed: number) => {
      const clamped = THREE.MathUtils.clamp(level, 0, 1);
      auraMaterial.opacity = clamped * 0.38;
      weaponRimLight.intensity = clamped * (0.45 + Math.sin(elapsed * 9) * 0.14);
      auraPoints.visible = clamped > 0.02;
      if (auraPoints.visible) {
        auraPoints.rotation.y = elapsed * 0.55;
      }
    },
    setSmileFactor: (factor: number) => {
      smileLevel = THREE.MathUtils.clamp(factor, 0, 1);
      smileCornerL.position.x = -0.056 - smileLevel * 0.02;
      smileCornerR.position.x = 0.056 + smileLevel * 0.02;
      smileCornerL.position.y = 0.024 + smileLevel * 0.014;
      smileCornerR.position.y = 0.024 + smileLevel * 0.014;
      smileCornerL.rotation.z = -0.25 - smileLevel * 0.42;
      smileCornerR.rotation.z = 0.25 + smileLevel * 0.42;
    },
    updateSecondaryMotion: (dt: number, elapsed: number, moveSpeed: number, twitchAmount: number) => {
      const swayAmp = 0.04 + Math.min(0.22, moveSpeed * 0.048);
      const freq = 2.1 + moveSpeed * 1.1;

      // Dynamic beard, hat drooping pom, coat tail & ornament bell sway
      beardRoot.rotation.x = THREE.MathUtils.lerp(
        beardRoot.rotation.x,
        Math.sin(elapsed * freq) * swayAmp * 0.55 + Math.max(0, jaw.rotation.x) * 0.25,
        Math.min(1, dt * 8)
      );
      beardTip.rotation.z = Math.sin(elapsed * (freq * 0.9) + 0.6) * swayAmp * 0.85;
      hatTip.rotation.z = Math.sin(elapsed * (freq * 0.85) + 1.1) * swayAmp * 1.15;

      coatFront.rotation.x = Math.sin(elapsed * freq) * swayAmp * 0.42;
      coatBack.rotation.x = -Math.sin(elapsed * freq) * swayAmp * 0.52;

      for (let i = 0; i < beltOrnaments.length; i++) {
        beltOrnaments[i].rotation.z = Math.sin(elapsed * (freq * 1.5) + i * 1.3) * (swayAmp * 1.6);
        beltOrnaments[i].rotation.x = Math.cos(elapsed * (freq * 1.1) + i) * (swayAmp * 0.7);
      }

      // Creepy finger twitching while standing or stalking
      const tw = 0.05 + twitchAmount * 0.22;
      for (let i = 0; i < joints.leftFingers.length; i++) {
        const f = joints.leftFingers[i];
        const pulse = Math.sin(elapsed * (4.5 + i * 1.7) + i * 2.1) * Math.sin(elapsed * 1.9 + i);
        f.base.rotation.x = 0.28 + pulse * tw;
        f.tip.rotation.x = 0.34 + pulse * tw * 1.25;
      }
    },
    dispose: () => {
      tex.dispose();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      for (const d of disposables) d.dispose();
    },
  };
}
