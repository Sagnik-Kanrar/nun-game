import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

export interface ExportSantaResult {
  format: 'glb' | 'gltf';
  data: ArrayBuffer | Record<string, unknown>;
}

/**
 * Exports the Cursed Santa character rig and all AnimationClips to GLB or GLTF
 * using Three.js GLTFExporter. Ready for Blender, Unreal, Unity, or web pipelines.
 */
export function exportCursedSantaGLB(
  root: THREE.Object3D,
  animations: THREE.AnimationClip[],
  binary = true
): Promise<ExportSantaResult> {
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

/**
 * Convenience browser download trigger (call only on explicit user action).
 */
export async function downloadCursedSantaGLB(
  root: THREE.Object3D,
  animations: THREE.AnimationClip[],
  filename = 'cursed_santa.glb'
): Promise<void> {
  const exported = await exportCursedSantaGLB(root, animations, true);
  if (!(exported.data instanceof ArrayBuffer)) return;
  const blob = new Blob([exported.data], { type: 'model/gltf-binary' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
