import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { FLOOR_META } from '../mansionData';
import { useMansionMapStore } from '../useMansionMapStore';

export const CameraRig: React.FC = () => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  const activeFloor = useMansionMapStore((s) => s.activeFloor);
  const basementTopDown = useMansionMapStore((s) => s.basementTopDown);
  const cameraFocus = useMansionMapStore((s) => s.cameraFocus);
  const zoomStep = useMansionMapStore((s) => s.zoomStep);

  // Desired animation target & position (null when idle)
  const animRef = useRef<{
    target: THREE.Vector3;
    position: THREE.Vector3;
    active: boolean;
  }>({
    target: new THREE.Vector3(0, 0.5, 0),
    position: new THREE.Vector3(0, 22, 24),
    active: false,
  });

  // Track pressed keyboard keys
  const keysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keysRef.current.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Animate camera when switching floors or toggling basement top-down
  useEffect(() => {
    if (activeFloor === 'all') {
      animRef.current.target.set(0, 2.0, 0);
      animRef.current.position.set(28, 28, 32);
      animRef.current.active = true;
      return;
    }

    if (activeFloor === 'basement' && basementTopDown) {
      animRef.current.target.set(2, -4.5, 1);
      animRef.current.position.set(2, 34, 1.05);
      animRef.current.active = true;
      return;
    }

    const meta = FLOOR_META[activeFloor];
    animRef.current.target.set(...meta.cameraTarget);
    animRef.current.position.set(...meta.cameraPos);
    animRef.current.active = true;
  }, [activeFloor, basementTopDown]);

  // Animate camera when focusing on a specific room or checkpoint
  useEffect(() => {
    if (!cameraFocus) return;
    animRef.current.target.set(...cameraFocus.target);
    if (cameraFocus.position) {
      animRef.current.position.set(...cameraFocus.position);
    }
    animRef.current.active = true;
  }, [cameraFocus]);

  // Handle UI + / - zoom buttons
  useEffect(() => {
    if (!zoomStep || !controlsRef.current) return;
    const ctrl = controlsRef.current;
    const offset = camera.position.clone().sub(ctrl.target);
    const currentDist = offset.length();
    const nextDist = THREE.MathUtils.clamp(currentDist + zoomStep.delta, 7, 62);
    offset.setLength(nextDist);
    camera.position.copy(ctrl.target).add(offset);
    ctrl.update();
  }, [zoomStep, camera]);

  const forwardVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());
  const upVec = useRef(new THREE.Vector3(0, 1, 0));

  useFrame((_, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const dt = Math.min(delta, 0.05);

    // 1. Smoothly animate camera if an auto-focus transition is active
    if (animRef.current.active) {
      const alpha = 1 - Math.exp(-6.5 * dt);
      ctrl.target.lerp(animRef.current.target, alpha);
      camera.position.lerp(animRef.current.position, alpha);

      if (
        ctrl.target.distanceTo(animRef.current.target) < 0.08 &&
        camera.position.distanceTo(animRef.current.position) < 0.12
      ) {
        animRef.current.active = false;
      }
    }

    // 2. Keyboard navigation (WASD pan, Q/E rotate, R/F vertical)
    const keys = keysRef.current;
    if (keys.size > 0) {
      const panSpeed = 16 * dt;
      const rotSpeed = 1.6 * dt;
      const vertSpeed = 10 * dt;

      camera.getWorldDirection(forwardVec.current);
      forwardVec.current.y = 0;
      if (forwardVec.current.lengthSq() > 0.0001) {
        forwardVec.current.normalize();
      } else {
        forwardVec.current.set(0, 0, -1);
      }
      rightVec.current.crossVectors(forwardVec.current, upVec.current).normalize();

      const moveDelta = new THREE.Vector3();
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveDelta.addScaledVector(forwardVec.current, panSpeed);
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveDelta.addScaledVector(forwardVec.current, -panSpeed);
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveDelta.addScaledVector(rightVec.current, panSpeed);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveDelta.addScaledVector(rightVec.current, -panSpeed);
      if (keys.has('KeyR')) moveDelta.y += vertSpeed;
      if (keys.has('KeyF')) moveDelta.y -= vertSpeed;

      if (moveDelta.lengthSq() > 0) {
        animRef.current.active = false;
        ctrl.target.add(moveDelta);
        camera.position.add(moveDelta);
      }

      // Q / E horizontal orbit rotation
      let yawDelta = 0;
      if (keys.has('KeyQ')) yawDelta += rotSpeed;
      if (keys.has('KeyE')) yawDelta -= rotSpeed;
      if (yawDelta !== 0) {
        animRef.current.active = false;
        const offset = camera.position.clone().sub(ctrl.target);
        offset.applyAxisAngle(upVec.current, yawDelta);
        camera.position.copy(ctrl.target).add(offset);
      }
    }

    // 3. Anti-clipping bounds clamping
    ctrl.target.x = THREE.MathUtils.clamp(ctrl.target.x, -24, 26);
    ctrl.target.y = THREE.MathUtils.clamp(ctrl.target.y, -7, 13);
    ctrl.target.z = THREE.MathUtils.clamp(ctrl.target.z, -20, 22);
    if (camera.position.y < ctrl.target.y + 1.5) {
      camera.position.y = ctrl.target.y + 1.5;
    }

    ctrl.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={6}
      maxDistance={64}
      maxPolarAngle={Math.PI * 0.46}
      minPolarAngle={0.05}
      mouseButtons={{
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      }}
      touches={{
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      }}
      onStart={() => {
        animRef.current.active = false;
      }}
    />
  );
};
