import * as THREE from 'three';
import { GLOW_PALETTE, type EscapeItemDef, type ItemModelKind } from './types';

export interface GlowingItemHandle {
  def: EscapeItemDef;
  group: THREE.Group;
  light: THREE.PointLight;
  emissiveMaterials: THREE.MeshStandardMaterial[];
  baseY: number;
  baseEmissive: number;
  baseLightIntensity: number;
  phase: number;
  collected: boolean;
  setVisible: (visible: boolean) => void;
  markCollected: () => void;
  dispose: () => void;
}

function buildItemGeometry(kind: ItemModelKind, mainMat: THREE.Material, accentMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  switch (kind) {
    case 'key_brass':
    case 'key_red': {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 8, 16), mainMat);
      bow.position.set(-0.14, 0, 0);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 8), mainMat);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.set(0.06, 0, 0);
      const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.07, 0.018), accentMat);
      tooth1.position.set(0.14, -0.038, 0);
      const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.055, 0.018), accentMat);
      tooth2.position.set(0.19, -0.03, 0);
      g.add(bow, shaft, tooth1, tooth2);
      g.rotation.z = 0.45;
      break;
    }
    case 'door_handle': {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.028), accentMat);
      const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 8), mainMat);
      spindle.rotation.x = Math.PI / 2;
      spindle.position.set(0, 0.03, 0.05);
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.036, 0.032), mainMat);
      lever.position.set(0.09, 0.03, 0.09);
      g.add(plate, spindle, lever);
      break;
    }
    case 'fuse': {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.22, 12), mainMat);
      body.rotation.z = Math.PI / 2;
      const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.055, 12), accentMat);
      capL.rotation.z = Math.PI / 2;
      capL.position.x = -0.11;
      const capR = capL.clone();
      capR.position.x = 0.11;
      g.add(body, capL, capR);
      break;
    }
    case 'diary': {
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.34), accentMat);
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.042, 0.31), mainMat);
      pages.position.x = 0.008;
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.08), mainMat);
      clasp.position.set(0.125, 0, 0);
      g.add(cover, pages, clasp);
      g.rotation.set(0.28, 0.35, 0);
      break;
    }
    case 'wrench': {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.025), mainMat);
      const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.024, 6, 12, Math.PI * 1.4), accentMat);
      jaw.position.set(0.19, 0, 0);
      jaw.rotation.z = Math.PI * 0.3;
      g.add(shaft, jaw);
      g.rotation.z = 0.38;
      break;
    }
    case 'component': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), accentMat);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.032, 8, 16), mainMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.06;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 10), mainMat);
      core.position.y = 0.06;
      g.add(base, coil, core);
      break;
    }
    case 'symbol': {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.035, 16), accentMat);
      disc.rotation.x = Math.PI / 2;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 8, 16), mainMat);
      const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), mainMat);
      g.add(disc, ring, inner);
      break;
    }
    case 'rope': {
      for (let i = 0; i < 3; i++) {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.026, 8, 16), mainMat);
        loop.rotation.x = Math.PI / 2;
        loop.position.y = i * 0.042;
        g.add(loop);
      }
      const knot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.06), accentMat);
      knot.position.set(0.12, 0.04, 0);
      g.add(knot);
      break;
    }
  }
  return g;
}

/**
 * Creates a subtly glowing, gently bobbing collectible item.
 * Respects depthTest so items are NEVER visible through solid walls,
 * and uses low-intensity point light falloff so rooms stay dark & moody.
 */
export function createGlowingCollectible(def: EscapeItemDef, scene: THREE.Scene): GlowingItemHandle {
  const palette = GLOW_PALETTE[def.category];

  const mainMat = new THREE.MeshStandardMaterial({
    color: palette.color,
    emissive: new THREE.Color(palette.emissive),
    emissiveIntensity: palette.emissiveIntensity,
    roughness: def.kind === 'diary' || def.kind === 'rope' ? 0.72 : 0.32,
    metalness: def.kind === 'diary' || def.kind === 'rope' ? 0.08 : 0.76,
    depthTest: true,
    depthWrite: true,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: def.kind === 'diary' ? '#4a2b1c' : '#2f2b27',
    emissive: new THREE.Color(palette.emissive),
    emissiveIntensity: palette.emissiveIntensity * 0.25,
    roughness: 0.56,
    metalness: 0.55,
    depthTest: true,
    depthWrite: true,
  });

  const group = buildItemGeometry(def.kind, mainMat, accentMat);
  group.name = `Collectible_${def.id}`;
  group.position.set(def.x, def.y, def.z);
  scene.add(group);

  // Subtle local glow light — small distance & decay so it never floods the room
  const light = new THREE.PointLight(palette.color, palette.lightIntensity, 2.8, 1.9);
  light.position.set(def.x, def.y + 0.18, def.z);
  scene.add(light);

  let collected = false;
  const phase = (def.x * 1.37 + def.z * 2.13) % (Math.PI * 2);

  return {
    def,
    group,
    light,
    emissiveMaterials: [mainMat, accentMat],
    baseY: def.y,
    baseEmissive: palette.emissiveIntensity,
    baseLightIntensity: palette.lightIntensity,
    phase,
    get collected() {
      return collected;
    },
    set collected(v: boolean) {
      collected = v;
    },
    setVisible: (visible: boolean) => {
      if (collected) return;
      group.visible = visible;
      light.visible = visible;
    },
    markCollected: () => {
      collected = true;
      group.visible = false;
      light.visible = false;
      light.intensity = 0;
    },
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      });
      mainMat.dispose();
      accentMat.dispose();
      scene.remove(group);
      scene.remove(light);
    },
  };
}

/**
 * Updates subtle float bob, slow rotation & gentle pulse for all active glowing items.
 */
export function updateGlowingCollectibles(handles: GlowingItemHandle[], elapsed: number): void {
  for (let i = 0; i < handles.length; i++) {
    const h = handles[i];
    if (h.collected || !h.group.visible) continue;
    const wave = Math.sin(elapsed * 2.1 + h.phase);
    const pulse = 0.8 + 0.25 * (0.5 + 0.5 * Math.sin(elapsed * 2.8 + h.phase));
    h.group.position.y = h.baseY + wave * 0.045;
    h.group.rotation.y = elapsed * 0.55 + h.phase;
    h.light.position.y = h.group.position.y + 0.16;
    h.light.intensity = h.baseLightIntensity * pulse;
    h.emissiveMaterials[0].emissiveIntensity = h.baseEmissive * pulse;
  }
}
