import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

export interface ExportNunResult {
  format: 'glb' | 'gltf';
  data: ArrayBuffer | Record<string, unknown>;
}

/**
 * Exports The Evil Nun rig and all AnimationClips to GLB or GLTF via GLTFExporter.
 */
export function exportEvilNunGLB(
  root: THREE.Object3D,
  animations: THREE.AnimationClip[],
  binary = true
): Promise<ExportNunResult> {
  const exporter = new GLTFExporter();
  return new Promise((resolve, reject) => {
    exporter.parse(
      root,
      (result) => {
        if (binary && result instanceof ArrayBuffer) {
          resolve({ format: 'glb', data: result });
        } else {
          resolve({ format: 'gltf', data: result as Record<string, unknown> });
        }
      },
      (err) => reject(err),
      {
        binary,
        animations,
        onlyVisible: false,
      }
    );
  });
}

export async function downloadEvilNunGLB(
  root: THREE.Object3D,
  animations: THREE.AnimationClip[],
  filename = 'evil_nun.glb'
): Promise<void> {
  const exported = await exportEvilNunGLB(root, animations, true);
  if (!(exported.data instanceof ArrayBuffer)) return;
  const blob = new Blob([exported.data], { type: 'model/gltf-binary' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
