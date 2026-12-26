import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/examples/jsm/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export type QualityTier = 'high' | 'medium' | 'performance';

const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.20 },
    uGrain: { value: 0.015 },
    uContrast: { value: 1.0 },
    uSaturation: { value: 0.94 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uContrast;
    uniform float uSaturation;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      col = (col - 0.5) * uContrast + 0.5;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      vec2 centered = vUv - 0.5;
      float dist = dot(centered, centered);
      col *= smoothstep(0.85, 0.85 - uVignette, dist * 1.45);

      float n = (rand(vUv + fract(uTime)) - 0.5) * uGrain;
      col += n;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};

export class PostProcessingPipeline {
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private ssaoPass: SSAOPass;
  private bloomPass: UnrealBloomPass;
  private gradePass: ShaderPass;
  private outputPass: OutputPass;
  private renderer: THREE.WebGLRenderer;
  private bloomEnabled = true;
  private ssaoEnabled = true;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.renderer = renderer;
    const size = renderer.getSize(new THREE.Vector2());
    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);

    this.ssaoPass = new SSAOPass(scene, camera, size.x, size.y);
    this.ssaoPass.kernelRadius = 0.42;
    this.ssaoPass.minDistance = 0.002;
    this.ssaoPass.maxDistance = 0.12;
    this.ssaoPass.enabled = false;

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(size.x, size.y),
      0.14,
      0.42,
      0.92
    );
    this.gradePass = new ShaderPass(CinematicGradeShader);
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.ssaoPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.gradePass);
    this.composer.addPass(this.outputPass);
  }

  setSceneAndCamera(scene: THREE.Scene, camera: THREE.Camera): void {
    this.renderPass.scene = scene;
    this.renderPass.camera = camera;
    this.ssaoPass.scene = scene;
    this.ssaoPass.camera = camera;
  }

  setQuality(tier: QualityTier): void {
    if (tier === 'high') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
      this.renderer.shadowMap.enabled = true;
      this.ssaoEnabled = false;
      this.ssaoPass.enabled = false;
      this.bloomEnabled = true;
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.14;
      this.gradePass.enabled = true;
    } else if (tier === 'medium') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = true;
      this.ssaoEnabled = false;
      this.ssaoPass.enabled = false;
      this.bloomEnabled = true;
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.10;
      this.gradePass.enabled = true;
    } else {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.ssaoEnabled = false;
      this.ssaoPass.enabled = false;
      this.bloomEnabled = false;
      this.bloomPass.enabled = false;
      this.gradePass.enabled = false;
    }
    this.resize(window.innerWidth, window.innerHeight);
  }

  setBloom(enabled: boolean): void {
    this.bloomEnabled = enabled;
    this.bloomPass.enabled = enabled;
  }

  setSSAO(enabled: boolean): void {
    this.ssaoEnabled = enabled;
    this.ssaoPass.enabled = enabled;
  }

  isBloomEnabled(): boolean {
    return this.bloomEnabled;
  }

  isSSAOEnabled(): boolean {
    return this.ssaoEnabled;
  }

  resize(width: number, height: number): void {
    if (width < 1 || height < 1) return;
    this.composer.setSize(width, height);
    this.ssaoPass.setSize(width, height);
    this.bloomPass.setSize(width, height);
  }

  render(timeSec = 0): void {
    this.gradePass.uniforms.uTime.value = timeSec;
    this.composer.render();
  }

  dispose(): void {
    this.composer.dispose();
  }
}
