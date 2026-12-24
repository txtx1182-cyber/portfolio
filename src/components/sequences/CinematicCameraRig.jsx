import { useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Reusable easing helpers for smooth documentary camera choreography.
 */
export function easeInOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function smoothRange(p, start, end) {
  if (end <= start) return 0;
  const t = Math.max(0, Math.min(1, (p - start) / (end - start)));
  return easeInOutCubic(t);
}

/**
 * Non-conflicting OrbitControls wrapper activated ONLY when user pauses
 * the scroll choreography to freely inspect the 3D scene.
 */
export default function ExploreControls({
  active = false,
  target = [0, 0, 0],
  minDistance = 2.6,
  maxDistance = 9.0,
}) {
  const controlsRef = useRef(null);
  const { camera } = useThree();
  const targetVec = useRef(new THREE.Vector3(0, 0, 0));

  useEffect(() => {
    if (active && controlsRef.current) {
      targetVec.current.set(target[0], target[1], target[2]);
      controlsRef.current.target.copy(targetVec.current);
      controlsRef.current.update();
    }
  }, [active, target, camera]);

  if (!active) return null;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableZoom={false}
      enablePan={false}
      enableDamping
      dampingFactor={0.055}
      rotateSpeed={0.5}
      minDistance={minDistance}
      maxDistance={maxDistance}
      minPolarAngle={Math.PI * 0.14}
      maxPolarAngle={Math.PI * 0.86}
    />
  );
}
