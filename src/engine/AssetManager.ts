import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AssetManifest, ThemeId } from '../types/map';
import { buildHauntedWallTextureSet } from './HauntedWallTextures';

export interface PBRTextureBundle {
  albedo: THREE.Texture;
  normal: THREE.Texture;
  roughness: THREE.Texture;
  ao: THREE.Texture;
}

export class AssetManager {
  private loader = new GLTFLoader();
  private texLoader = new THREE.TextureLoader();
  private modelCache = new Map<string, Promise<THREE.Group>>();
  private texCache = new Map<string, Promise<PBRTextureBundle>>();
  private envCache = new Map<ThemeId, THREE.Texture>();
  private manifestPromise: Promise<AssetManifest> | null = null;
  private maxAnisotropy = 8;

  constructor(renderer: THREE.WebGLRenderer) {
    this.maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }

  async getManifest(): Promise<AssetManifest> {
    if (!this.manifestPromise) {
      this.manifestPromise = fetch('/assets/manifest.json').then((r) => {
        if (!r.ok) throw new Error(`Failed to load asset manifest: ${r.status}`);
        return r.json();
      });
    }
    return this.manifestPromise;
  }

  async loadTextureSet(name: string): Promise<PBRTextureBundle> {
    const existing = this.texCache.get(name);
    if (existing) return existing;

    const promise = (async () => {
      const procedural = buildHauntedWallTextureSet(name, this.maxAnisotropy);
      if (procedural) return procedural;

      const base = `/assets/textures/${name}`;
      const [albedo, normal, roughness, ao] = await Promise.all([
        this.loadTex(`${base}/albedo.png`, true),
        this.loadTex(`${base}/normal.png`, false),
        this.loadTex(`${base}/roughness.png`, false),
        this.loadTex(`${base}/ao.png`, false),
      ]);
      return { albedo, normal, roughness, ao };
    })();

    this.texCache.set(name, promise);
    return promise;
  }

  private loadTex(url: string, isColor: boolean): Promise<THREE.Texture> {
    return new Promise((resolve, reject) => {
      this.texLoader.load(
        url,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.anisotropy = this.maxAnisotropy;
          if (isColor) {
            tex.colorSpace = THREE.SRGBColorSpace;
          }
          resolve(tex);
        },
        undefined,
        (err) => reject(err)
      );
    });
  }

  async createPBRMaterial(
    textureSet: string,
    repeatX = 1,
    repeatY = 1,
    overrides: Partial<THREE.MeshStandardMaterialParameters> = {}
  ): Promise<THREE.MeshStandardMaterial> {
    const bundle = await this.loadTextureSet(textureSet);
    const cloneWithRepeat = (t: THREE.Texture) => {
      const c = t.clone();
      c.repeat.set(repeatX, repeatY);
      c.needsUpdate = true;
      return c;
    };

    const mat = new THREE.MeshStandardMaterial({
      map: cloneWithRepeat(bundle.albedo),
      normalMap: cloneWithRepeat(bundle.normal),
      normalScale: new THREE.Vector2(1.28, 1.28),
      roughnessMap: cloneWithRepeat(bundle.roughness),
      aoMap: cloneWithRepeat(bundle.ao),
      aoMapIntensity: 0.9,
      roughness: 1.0,
      metalness: 0.0,
      ...overrides,
    });

    // Subtle world-space macro-variation to break up repetitive tiling on large walls/floors
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vMacroWorldPos;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>\nvMacroWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vMacroWorldPos;`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float macroWave = sin(vMacroWorldPos.x * 0.55) * cos(vMacroWorldPos.z * 0.55) * 0.06 + sin((vMacroWorldPos.x + vMacroWorldPos.y) * 1.1) * 0.03;
          float dampBase = smoothstep(0.0, 0.95, max(0.0, vMacroWorldPos.y));
          diffuseColor.rgb *= (0.98 + macroWave) * mix(0.86, 1.0, dampBase);`
        );
    };
    return mat;
  }

  async loadModel(category: string, name: string): Promise<THREE.Group> {
    const key = `${category}/${name}`;
    let templatePromise = this.modelCache.get(key);
    if (!templatePromise) {
      const url = `/assets/models/${category}/${name}.glb`;
      templatePromise = new Promise((resolve, reject) => {
        this.loader.load(
          url,
          async (gltf) => {
            const root = gltf.scene;
            const matPromises: Promise<void>[] = [];
            root.traverse((obj) => {
              if (obj instanceof THREE.Mesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
                // Ensure uv2 exists for aoMap
                if (obj.geometry.attributes.uv && !obj.geometry.attributes.uv2) {
                  obj.geometry.setAttribute('uv2', obj.geometry.attributes.uv);
                }
                const mat = obj.material as THREE.MeshStandardMaterial;
                const texSet = mat?.userData?.textureSet as string | undefined;
                if (texSet) {
                  matPromises.push(
                    this.loadTextureSet(texSet).then((bundle) => {
                      mat.map = bundle.albedo;
                      mat.normalMap = bundle.normal;
                      mat.normalScale = new THREE.Vector2(0.85, 0.85);
                      mat.roughnessMap = bundle.roughness;
                      mat.aoMap = bundle.ao;
                      mat.aoMapIntensity = 0.65;
                      mat.needsUpdate = true;
                    })
                  );
                }
              }
            });
            await Promise.all(matPromises);
            resolve(root);
          },
          undefined,
          (err) => reject(err)
        );
      });
      this.modelCache.set(key, templatePromise);
    }

    const template = await templatePromise;
    return template.clone(true);
  }

  /**
   * Generates a custom equirectangular HDR-like PMREM environment map per theme
   * so metallic/glossy PBR surfaces have realistic directional reflections.
   */
  getThemeEnvironment(renderer: THREE.WebGLRenderer, theme: ThemeId): THREE.Texture {
    const cached = this.envCache.get(theme);
    if (cached) return cached;

    const w = 128;
    const h = 64;
    const data = new Uint8Array(w * h * 4);
    const palettes: Record<ThemeId, { top: number[]; horizon: number[]; bottom: number[]; accent: number[] }> = {
      mansion: {
        top: [28, 36, 48],
        horizon: [68, 76, 82],
        bottom: [26, 22, 18],
        accent: [255, 208, 148],
      },
      hospital: {
        top: [44, 58, 60],
        horizon: [86, 106, 102],
        bottom: [26, 32, 32],
        accent: [210, 242, 248],
      },
      bunker: {
        top: [28, 32, 30],
        horizon: [64, 68, 60],
        bottom: [20, 20, 18],
        accent: [235, 190, 128],
      },
      hotel: {
        top: [36, 34, 32],
        horizon: [92, 74, 52],
        bottom: [28, 22, 16],
        accent: [255, 218, 152],
      },
    };
    const pal = palettes[theme];

    for (let y = 0; y < h; y++) {
      const v = y / (h - 1);
      for (let x = 0; x < w; x++) {
        const u = x / (w - 1);
        const idx = (y * w + x) * 4;
        let r: number, g: number, b: number;
        if (v < 0.5) {
          const t = v * 2.0;
          r = pal.top[0] * (1 - t) + pal.horizon[0] * t;
          g = pal.top[1] * (1 - t) + pal.horizon[1] * t;
          b = pal.top[2] * (1 - t) + pal.horizon[2] * t;
        } else {
          const t = (v - 0.5) * 2.0;
          r = pal.horizon[0] * (1 - t) + pal.bottom[0] * t;
          g = pal.horizon[1] * (1 - t) + pal.bottom[1] * t;
          b = pal.horizon[2] * (1 - t) + pal.bottom[2] * t;
        }
        // Subtle directional specular highlights
        const spot = Math.exp(-((u - 0.35) ** 2 * 40 + (v - 0.35) ** 2 * 40));
        r = Math.min(255, r + pal.accent[0] * spot * 0.65);
        g = Math.min(255, g + pal.accent[1] * spot * 0.65);
        b = Math.min(255, b + pal.accent[2] * spot * 0.65);

        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }

    const rawTex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    rawTex.mapping = THREE.EquirectangularReflectionMapping;
    rawTex.colorSpace = THREE.SRGBColorSpace;
    rawTex.needsUpdate = true;

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envRT = pmrem.fromEquirectangular(rawTex);
    rawTex.dispose();
    pmrem.dispose();

    this.envCache.set(theme, envRT.texture);
    return envRT.texture;
  }
}
