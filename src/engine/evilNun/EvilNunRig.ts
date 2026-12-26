import * as THREE from 'three';
import { createEvilNunTextures, type EvilNunTextureSet } from './textures';

export interface NunFingerJoint {
  base: THREE.Group;
  tip: THREE.Group;
}

export interface EvilNunJoints {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  veilRoot: THREE.Group;
  veilTailL: THREE.Group;
  veilTailR: THREE.Group;
  rosary: THREE.Group;
  skirtFront: THREE.Group;
  skirtBack: THREE.Group;
  leftShoulder: THREE.Group;
  leftUpperArm: THREE.Group;
  leftForearm: THREE.Group;
  leftHand: THREE.Group;
  rightShoulder: THREE.Group;
  rightUpperArm: THREE.Group;
  rightForearm: THREE.Group;
  rightHand: THREE.Group;
  leftThigh: THREE.Group;
  leftShin: THREE.Group;
  leftFoot: THREE.Group;
  rightThigh: THREE.Group;
  rightShin: THREE.Group;
  rightFoot: THREE.Group;
  leftFingers: NunFingerJoint[];
  rightFingers: NunFingerJoint[];
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
}

export interface EvilNunRig {
  group: THREE.Group;
  joints: EvilNunJoints;
  auraPoints: THREE.Points;
  auraMaterial: THREE.PointsMaterial;
  aggressionRimLight: THREE.PointLight;
  setAggression: (level: number, elapsed: number) => void;
  setUnblinkingBlink: (closedAmount: number) => void;
  updateSecondaryMotion: (dt: number, elapsed: number, moveSpeed: number, twitchAmount: number) => void;
  dispose: () => void;
}

function buildLongBonyHand(
  skinMat: THREE.Material,
  nailMat: THREE.Material,
  side: -1 | 1,
  gripping: boolean
): { hand: THREE.Group; fingers: NunFingerJoint[] } {
  const hand = new THREE.Group();
  hand.name = side === -1 ? 'LeftHand' : 'RightHand';

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.088, 0.022), skinMat);
  palm.position.set(0, -0.044, 0);
  palm.castShadow = true;
  hand.add(palm);

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.019, 0.042, 7), skinMat);
  wrist.position.set(0, 0.01, 0);
  hand.add(wrist);

  const fingers: NunFingerJoint[] = [];
  const lengths = [0.068, 0.078, 0.074, 0.058]; // Unnaturally long bony fingers
  const xOffsets = [-0.019, -0.006, 0.006, 0.019];

  for (let i = 0; i < 4; i++) {
    const base = new THREE.Group();
    base.name = `${side === -1 ? 'L' : 'R'}Finger${i}_Base`;
    base.position.set(xOffsets[i] * side, -0.086, 0.003);

    const k1 = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 5, 5), skinMat);
    base.add(k1);

    const prox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0052, 0.0044, lengths[i] * 0.56, 6),
      skinMat
    );
    prox.position.y = -lengths[i] * 0.28;
    base.add(prox);

    const tip = new THREE.Group();
    tip.name = `${side === -1 ? 'L' : 'R'}Finger${i}_Tip`;
    tip.position.y = -lengths[i] * 0.56;

    const k2 = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 5, 5), skinMat);
    tip.add(k2);

    const dist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0042, 0.0032, lengths[i] * 0.58, 6),
      skinMat
    );
    dist.position.y = -lengths[i] * 0.29;
    tip.add(dist);

    // Dirty hooked fingernail
    const nail = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.022, 5), nailMat);
    nail.position.set(0, -lengths[i] * 0.6, 0.003);
    nail.rotation.x = Math.PI + 0.18;
    tip.add(nail);

    base.rotation.x = gripping ? 1.18 : 0.18 + i * 0.05;
    tip.rotation.x = gripping ? 1.24 : 0.22 + i * 0.04;

    base.add(tip);
    hand.add(base);
    fingers.push({ base, tip });
  }

  // Long bony thumb
  const thumbBase = new THREE.Group();
  thumbBase.name = `${side === -1 ? 'L' : 'R'}Thumb_Base`;
  thumbBase.position.set(0.026 * side, -0.042, 0.012);
  thumbBase.rotation.z = -0.52 * side;
  thumbBase.rotation.x = gripping ? 0.85 : 0.22;

  const tProx = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0048, 0.052, 6), skinMat);
  tProx.position.y = -0.026;
  thumbBase.add(tProx);

  const thumbTip = new THREE.Group();
  thumbTip.position.y = -0.052;
  const tNail = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.02, 5), nailMat);
  tNail.position.set(0, -0.015, 0.002);
  tNail.rotation.x = Math.PI + 0.15;
  thumbTip.add(tNail);
  thumbBase.add(thumbTip);
  hand.add(thumbBase);
  fingers.push({ base: thumbBase, tip: thumbTip });

  return { hand, fingers };
}

/**
 * Builds the photorealistic, tall (~2.08m), unnaturally elongated Evil Nun rig.
 * Named joints are compatible with THREE.AnimationMixer and GLTFExporter.
 */
export function buildEvilNunRig(): EvilNunRig {
  const tex: EvilNunTextureSet = createEvilNunTextures();
  const disposables: { dispose: () => void }[] = [];
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.skinMap,
      bumpMap: tex.skinBump,
      bumpScale: 0.02,
      roughnessMap: tex.skinRoughness,
      roughness: 0.68,
      metalness: 0.02,
    })
  );

  const socketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0e0b0c',
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const habitMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.habitMap,
      bumpMap: tex.habitBump,
      bumpScale: 0.032,
      roughnessMap: tex.habitRoughness,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );

  const wimpleMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.wimpleMap,
      bumpMap: tex.wimpleBump,
      bumpScale: 0.018,
      roughness: 0.88,
      metalness: 0.01,
      side: THREE.DoubleSide,
    })
  );

  const shoeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#131110',
      roughness: 0.64,
      metalness: 0.06,
    })
  );

  const rosaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3f3d3c',
      roughness: 0.42,
      metalness: 0.78,
    })
  );

  const beadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1b1614',
      roughness: 0.56,
      metalness: 0.12,
    })
  );

  const nailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#26201a',
      roughness: 0.52,
      metalness: 0.06,
    })
  );

  const teethMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9e9278',
      roughness: 0.48,
      metalness: 0.04,
    })
  );

  const lipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#5a4344',
      roughness: 0.7,
    })
  );

  const mouthInsideMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#160708',
      roughness: 0.94,
    })
  );

  const rulerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.woodMap,
      bumpMap: tex.woodBump,
      bumpScale: 0.018,
      roughness: 0.72,
      metalness: 0.06,
    })
  );

  // Realistic wet sunken eye — NO oversized neon emissive glow!
  const eyeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: tex.eyeMap,
      roughness: 0.12,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0.0,
    })
  );

  // ── Root & Elongated Skeleton ──
  const root = new THREE.Group();
  root.name = 'EvilNunRoot';

  const hips = new THREE.Group();
  hips.name = 'Hips';
  hips.position.set(0, 1.08, 0);
  root.add(hips);

  // Subtle legs & worn black leather shoes peeking beneath torn skirt
  const buildLeg = (side: -1 | 1) => {
    const thigh = new THREE.Group();
    thigh.name = side === -1 ? 'LeftThigh' : 'RightThigh';
    thigh.position.set(0.11 * side, -0.02, 0);

    const shin = new THREE.Group();
    shin.name = side === -1 ? 'LeftShin' : 'RightShin';
    shin.position.y = -0.52;

    const legCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.042, 0.5, 8), habitMat);
    legCyl.position.y = -0.24;
    shin.add(legCyl);

    const foot = new THREE.Group();
    foot.name = side === -1 ? 'LeftFoot' : 'RightFoot';
    foot.position.set(0, -0.5, 0.02);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.068, 0.23), shoeMat);
    shoe.position.set(0, -0.02, 0.05);
    foot.add(shoe);

    shin.add(foot);
    thigh.add(shin);
    hips.add(thigh);
    return { thigh, shin, foot };
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Layered torn black wool habit skirt
  const skirtFront = new THREE.Group();
  skirtFront.name = 'SkirtFront';
  skirtFront.position.set(0, 0.02, 0.01);
  const frontMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.42, 1.06, 16, 1, true, -Math.PI * 0.52, Math.PI * 1.04),
    habitMat
  );
  frontMesh.position.y = -0.52;
  frontMesh.castShadow = true;
  skirtFront.add(frontMesh);
  // Central scapular drape panel
  const scapularF = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.98, 0.018), habitMat);
  scapularF.position.set(0, -0.49, 0.23);
  scapularF.rotation.x = -0.14;
  skirtFront.add(scapularF);
  hips.add(skirtFront);

  const skirtBack = new THREE.Group();
  skirtBack.name = 'SkirtBack';
  skirtBack.position.set(0, 0.02, -0.01);
  const backMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.44, 1.08, 16, 1, true, Math.PI * 0.48, Math.PI * 1.04),
    habitMat
  );
  backMesh.position.y = -0.53;
  backMesh.castShadow = true;
  skirtBack.add(backMesh);
  hips.add(skirtBack);

  // Rope cincture belt
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.018, 6, 16), beadMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.04;
  hips.add(belt);

  // ── Spine & Thin Elongated Torso ──
  const spine = new THREE.Group();
  spine.name = 'Spine';
  spine.position.set(0, 0.08, 0);
  hips.add(spine);

  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.20, 0.26, 12), habitMat);
  waist.position.y = 0.13;
  waist.castShadow = true;
  spine.add(waist);

  const chest = new THREE.Group();
  chest.name = 'Chest';
  chest.position.set(0, 0.26, 0.01);
  chest.rotation.x = 0.11; // Slightly bent eerie posture
  spine.add(chest);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.168, 0.40, 14), habitMat);
  torso.scale.set(1.06, 1.0, 0.78);
  torso.position.y = 0.18;
  torso.castShadow = true;
  chest.add(torso);

  // Dingy stained white linen bib / guimpe
  const bib = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.228, 0.22, 14), wimpleMat);
  bib.scale.set(1.06, 1.0, 0.80);
  bib.position.set(0, 0.31, 0.015);
  chest.add(bib);

  // Old hanging beaded rosary & ornate crucifix
  const rosary = new THREE.Group();
  rosary.name = 'Rosary';
  rosary.position.set(0, 0.36, 0.145);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const angle = (t - 0.5) * 1.1;
    const bx = Math.sin(angle) * 0.08;
    const by = -Math.cos(angle) * 0.11 + 0.04;
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 6, 6), beadMat);
    bead.position.set(bx, by, 0.025 + Math.cos(angle) * 0.02);
    rosary.add(bead);
  }
  const chainDrop = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.12, 5), rosaryMat);
  chainDrop.position.set(0, -0.11, 0.045);
  rosary.add(chainDrop);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.13, 0.01), rosaryMat);
  crossV.position.set(0, -0.21, 0.046);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.016, 0.01), rosaryMat);
  crossH.position.set(0, -0.185, 0.046);
  rosary.add(crossV, crossH);
  chest.add(rosary);

  // ── Thin Neck & Gaunt Sculpted Head ──
  const neck = new THREE.Group();
  neck.name = 'Neck';
  neck.position.set(0, 0.41, 0.02);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.064, 0.14, 10), skinMat);
  neckMesh.position.y = 0.06;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 0.13, 0.015);
  neck.add(head);

  // Elongated gaunt cranium
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.128, 22, 20), skinMat);
  cranium.scale.set(0.86, 1.16, 0.96);
  cranium.position.set(0, 0.095, 0);
  cranium.castShadow = true;
  head.add(cranium);

  // Sharp protruding cheekbones & hollow sunken cheek contour
  [-0.072, 0.072].forEach((cx) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), skinMat);
    cheek.scale.set(0.88, 0.65, 0.85);
    cheek.position.set(cx, 0.056, 0.082);
    head.add(cheek);
  });

  // Heavy furrowed brow ridge casting shadow into sockets
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.026, 0.056), skinMat);
  brow.position.set(0, 0.146, 0.098);
  brow.rotation.x = 0.2;
  head.add(brow);

  // Sharp crooked gaunt nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.074, 7), skinMat);
  nose.position.set(0, 0.086, 0.136);
  nose.rotation.x = 0.34;
  head.add(nose);

  // Deep dark eye sockets + realistic wet sunken eyes + unblinking eyelids
  let leftEyelid!: THREE.Mesh;
  let rightEyelid!: THREE.Mesh;
  [-0.042, 0.042].forEach((ex, idx) => {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.029, 10, 10), socketMat);
    socket.scale.set(1.1, 0.92, 0.82);
    socket.position.set(ex, 0.112, 0.094);
    head.add(socket);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 12, 12), eyeMat);
    eye.name = idx === 0 ? 'LeftEye' : 'RightEye';
    eye.position.set(ex, 0.112, 0.109);
    head.add(eye);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.02), skinMat);
    lid.position.set(ex, 0.129, 0.108);
    head.add(lid);
    if (idx === 0) leftEyelid = lid;
    else rightEyelid = lid;
  });

  // Slightly open dark mouth + upper damaged discolored teeth
  const mouthCavity = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.046, 0.042), mouthInsideMat);
  mouthCavity.position.set(0, 0.024, 0.088);
  head.add(mouthCavity);

  const upperLip = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.01, 0.018), lipMat);
  upperLip.position.set(0, 0.046, 0.108);
  head.add(upperLip);

  for (let i = 0; i < 6; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.0095, 0.014 + (i % 2) * 0.004, 0.009), teethMat);
    tooth.position.set(-0.026 + i * 0.0104, 0.036, 0.106);
    tooth.rotation.z = (i - 2.5) * 0.06;
    head.add(tooth);
  }

  // Articulated jaw for subtle open mouth & terrifying scream
  const jaw = new THREE.Group();
  jaw.name = 'Jaw';
  jaw.position.set(0, 0.032, 0.048);
  const chin = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.064, 0.078), skinMat);
  chin.position.set(0, -0.028, 0.022);
  jaw.add(chin);

  const lowerLip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.01, 0.016), lipMat);
  lowerLip.position.set(0, -0.002, 0.06);
  jaw.add(lowerLip);

  for (let i = 0; i < 5; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.013, 0.009), teethMat);
    tooth.position.set(-0.022 + i * 0.011, 0.004, 0.056);
    jaw.add(tooth);
  }
  head.add(jaw);

  // Stained white wimple framing face
  const wimpleFrame = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.022, 8, 18), wimpleMat);
  wimpleFrame.scale.set(0.92, 1.12, 1.0);
  wimpleFrame.position.set(0, 0.096, 0.018);
  head.add(wimpleFrame);

  // Traditional long black veil draping back and shoulders
  const veilRoot = new THREE.Group();
  veilRoot.name = 'VeilRoot';
  veilRoot.position.set(0, 0.12, -0.02);
  const veilCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    habitMat
  );
  veilCap.scale.set(0.96, 1.06, 1.05);
  veilCap.position.set(0, 0.03, 0);
  veilRoot.add(veilCap);

  const veilBack = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.28, 0.72, 14, 1, true, Math.PI * 0.42, Math.PI * 1.16), habitMat);
  veilBack.position.set(0, -0.34, -0.04);
  veilBack.castShadow = true;
  veilRoot.add(veilBack);

  const veilTailL = new THREE.Group();
  veilTailL.name = 'VeilTailL';
  veilTailL.position.set(-0.15, -0.1, -0.02);
  const tailLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 0.018), habitMat);
  tailLMesh.position.y = -0.31;
  veilTailL.add(tailLMesh);
  veilRoot.add(veilTailL);

  const veilTailR = new THREE.Group();
  veilTailR.name = 'VeilTailR';
  veilTailR.position.set(0.15, -0.1, -0.02);
  const tailRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 0.018), habitMat);
  tailRMesh.position.y = -0.31;
  veilTailR.add(tailRMesh);
  veilRoot.add(veilTailR);
  head.add(veilRoot);

  // ── Elongated Thin Arms + Bony Clawed Fingers + Wooden Ruler ──
  const buildArm = (side: -1 | 1, withRuler: boolean) => {
    const shoulder = new THREE.Group();
    shoulder.name = side === -1 ? 'LeftShoulder' : 'RightShoulder';
    shoulder.position.set(0.235 * side, 0.35, 0.01);
    chest.add(shoulder);

    const upperArm = new THREE.Group();
    upperArm.name = side === -1 ? 'LeftUpperArm' : 'RightUpperArm';
    shoulder.add(upperArm);

    const uSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.36, 10), habitMat);
    uSleeve.position.y = -0.18;
    uSleeve.castShadow = true;
    upperArm.add(uSleeve);

    const forearm = new THREE.Group();
    forearm.name = side === -1 ? 'LeftForearm' : 'RightForearm';
    forearm.position.y = -0.36;
    upperArm.add(forearm);

    const fSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.095, 0.36, 10), habitMat);
    fSleeve.position.y = -0.18;
    fSleeve.castShadow = true;
    forearm.add(fSleeve);

    const { hand, fingers } = buildLongBonyHand(skinMat, nailMat, side, withRuler);
    hand.position.set(0, -0.36, 0);
    forearm.add(hand);

    if (withRuler) {
      const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.56, 0.012), rulerMat);
      ruler.position.set(0, -0.04, 0.22);
      ruler.rotation.x = Math.PI * 0.44;
      ruler.castShadow = true;
      hand.add(ruler);
    }

    return { shoulder, upperArm, forearm, hand, fingers };
  };

  const leftArm = buildArm(-1, false);
  const rightArm = buildArm(1, true);

  // Subtle dark supernatural wisps + cold dim rim light active ONLY when aggressive
  const particleCount = 38;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 0.95;
    positions[i * 3 + 1] = 0.4 + Math.random() * 1.65;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 0.95;
  }
  const auraGeo = new THREE.BufferGeometry();
  auraGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  disposables.push(auraGeo);

  const auraMaterial = trackMat(
    new THREE.PointsMaterial({
      color: '#342c3c',
      size: 0.075,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const auraPoints = new THREE.Points(auraGeo, auraMaterial);
  auraPoints.name = 'NunAggressionWisps';
  auraPoints.visible = false;
  root.add(auraPoints);

  const aggressionRimLight = new THREE.PointLight('#4c2630', 0.0, 2.8, 2.0);
  aggressionRimLight.position.set(0, 1.75, 0.35);
  root.add(aggressionRimLight);

  const joints: EvilNunJoints = {
    root,
    hips,
    spine,
    chest,
    neck,
    head,
    jaw,
    veilRoot,
    veilTailL,
    veilTailR,
    rosary,
    skirtFront,
    skirtBack,
    leftShoulder: leftArm.shoulder,
    leftUpperArm: leftArm.upperArm,
    leftForearm: leftArm.forearm,
    leftHand: leftArm.hand,
    rightShoulder: rightArm.shoulder,
    rightUpperArm: rightArm.upperArm,
    rightForearm: rightArm.forearm,
    rightHand: rightArm.hand,
    leftThigh: leftLeg.thigh,
    leftShin: leftLeg.shin,
    leftFoot: leftLeg.foot,
    rightThigh: rightLeg.thigh,
    rightShin: rightLeg.shin,
    rightFoot: rightLeg.foot,
    leftFingers: leftArm.fingers,
    rightFingers: rightArm.fingers,
    leftEyelid,
    rightEyelid,
  };

  return {
    group: root,
    joints,
    auraPoints,
    auraMaterial,
    aggressionRimLight,
    setAggression: (level: number, elapsed: number) => {
      const c = THREE.MathUtils.clamp(level, 0, 1);
      auraMaterial.opacity = c * 0.34;
      auraPoints.visible = c > 0.03;
      if (auraPoints.visible) {
        auraPoints.rotation.y = elapsed * 0.45;
      }
      // Subtle cold shadow sheen only when chasing/attacking — NO neon eye bulbs
      aggressionRimLight.intensity = c * (0.35 + Math.sin(elapsed * 8) * 0.1);
    },
    setUnblinkingBlink: (closedAmount: number) => {
      const lidY = THREE.MathUtils.lerp(0.129, 0.112, THREE.MathUtils.clamp(closedAmount, 0, 1));
      leftEyelid.position.y = lidY;
      rightEyelid.position.y = lidY;
    },
    updateSecondaryMotion: (dt: number, elapsed: number, moveSpeed: number, twitchAmount: number) => {
      const sway = 0.03 + Math.min(0.18, moveSpeed * 0.045);
      const freq = 1.9 + moveSpeed * 1.15;

      veilRoot.rotation.x = THREE.MathUtils.lerp(
        veilRoot.rotation.x,
        moveSpeed * 0.045 + Math.sin(elapsed * freq) * sway * 0.25,
        Math.min(1, dt * 6)
      );
      veilTailL.rotation.z = Math.sin(elapsed * freq + 0.4) * sway;
      veilTailR.rotation.z = -Math.sin(elapsed * freq + 0.8) * sway;
      rosary.rotation.z = Math.sin(elapsed * (freq * 1.35)) * (sway * 1.4);
      rosary.rotation.x = Math.cos(elapsed * (freq * 0.9)) * (sway * 0.65);

      skirtFront.rotation.x = Math.sin(elapsed * freq) * sway * 0.35;
      skirtBack.rotation.x = -Math.sin(elapsed * freq) * sway * 0.45;

      // Subtle eerie twitching bony fingers
      const tw = 0.04 + twitchAmount * 0.2;
      for (let i = 0; i < joints.leftFingers.length; i++) {
        const f = joints.leftFingers[i];
        const pulse = Math.sin(elapsed * (5.2 + i * 1.9) + i * 1.7) * Math.sin(elapsed * 1.6 + i);
        f.base.rotation.x = 0.22 + pulse * tw;
        f.tip.rotation.x = 0.28 + pulse * tw * 1.3;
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
