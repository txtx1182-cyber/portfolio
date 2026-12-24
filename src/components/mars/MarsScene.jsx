import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import MarsFallback from './MarsFallback';
import WebGLErrorBoundary from './WebGLErrorBoundary';
import DeepSpaceEnvironment from '../space/DeepSpaceEnvironment';
import {
  PhotorealisticEarth,
  PhotorealisticJupiter,
  PhotorealisticMars,
  PhotorealisticSaturn,
} from '../space/PlanetaryBody';

const HERO_SUN = new THREE.Vector3(5.2, 2.0, 3.2).normalize();

function checkWebGLSupport() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

function HeroWorld({ planet, isCompact, reducedMotion }) {
  const rigRef = useRef(null);
  const { pointer } = useThree();
  const segments = isCompact ? 48 : 72;
  const speed = reducedMotion ? 0 : undefined;

  useFrame((_, rawDelta) => {
    if (!rigRef.current || reducedMotion) return;
    const d = Math.min(rawDelta, 0.05);
    rigRef.current.rotation.x = THREE.MathUtils.lerp(rigRef.current.rotation.x, pointer.y * 0.05, d * 2.2);
    rigRef.current.rotation.y = THREE.MathUtils.lerp(rigRef.current.rotation.y, pointer.x * 0.08, d * 2.2);
  });

  return (
    <>
      <color attach="background" args={['#04060b']} />
      <ambientLight intensity={0.08} color="#9dbce0" />
      <directionalLight position={HERO_SUN.clone().multiplyScalar(8).toArray()} intensity={2.6} color="#fff6ea" />

      <DeepSpaceEnvironment isCompact={isCompact} intensity={1.12} drift={!reducedMotion} />

      <group ref={rigRef} position={[isCompact ? 0 : 1.15, isCompact ? 0.55 : 0.05, 0]}>
        {planet === 'mars' && (
          <PhotorealisticMars radius={1.52} sunDir={HERO_SUN} segments={segments} rotateSpeed={speed ?? 0.042} />
        )}
        {planet === 'earth' && (
          <PhotorealisticEarth radius={1.52} sunDir={HERO_SUN} segments={segments} rotateSpeed={speed ?? 0.036} />
        )}
        {planet === 'jupiter' && (
          <PhotorealisticJupiter radius={1.56} sunDir={HERO_SUN} segments={segments} rotateSpeed={speed ?? 0.055} />
        )}
        {planet === 'saturn' && (
          <PhotorealisticSaturn radius={isCompact ? 0.84 : 1.06} sunDir={HERO_SUN} segments={segments} rotateSpeed={speed ?? 0.04} />
        )}
      </group>
    </>
  );
}

export default function MarsScene({ activePlanet = 'mars' }) {
  const containerRef = useRef(null);
  const [webglState, setWebglState] = useState('checking');
  const [isVisible, setIsVisible] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [isCompact, setIsCompact] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setWebglState(checkWebGLSupport() ? 'ready' : 'unavailable');

    const mqMobile = window.matchMedia('(max-width: 767px)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    setIsCompact(mqMobile.matches);
    setReducedMotion(mqMotion.matches);

    const onMobileChange = (e) => setIsCompact(e.matches);
    const onMotionChange = (e) => setReducedMotion(e.matches);
    const onVisibilityChange = () => setTabVisible(!document.hidden);

    mqMobile.addEventListener('change', onMobileChange);
    mqMotion.addEventListener('change', onMotionChange);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      mqMobile.removeEventListener('change', onMobileChange);
      mqMotion.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setIsVisible(entries[0].isIntersecting);
      },
      { threshold: 0.02 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const shouldAnimate = isVisible && tabVisible && webglState === 'ready';

  return (
    <div ref={containerRef} className="mars-canvas-wrap" aria-label={`Interactive 3D ${activePlanet} scene`}>
      {webglState === 'ready' ? (
        <WebGLErrorBoundary>
          <Canvas
            camera={{ position: [isCompact ? 0 : 0.75, isCompact ? 0.4 : 0.22, isCompact ? 5.6 : 5.25], fov: 38, near: 0.1, far: 120 }}
            dpr={isCompact ? [1, 1.25] : [1, 1.75]}
            frameloop={shouldAnimate ? 'always' : 'never'}
            gl={{
              antialias: !isCompact,
              alpha: false,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.05,
            }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener(
                'webglcontextlost',
                (e) => {
                  e.preventDefault();
                  setWebglState('unavailable');
                },
                false
              );
            }}
            style={{ width: '100%', height: '100%', touchAction: 'pan-y' }}
          >
            <Suspense fallback={null}>
              <HeroWorld planet={activePlanet} isCompact={isCompact} reducedMotion={reducedMotion} />
            </Suspense>
            <OrbitControls
              enableZoom={false}
              enablePan={false}
              enableDamping
              dampingFactor={0.055}
              rotateSpeed={0.45}
              target={[isCompact ? 0 : 0.9, isCompact ? 0.4 : 0, 0]}
              minPolarAngle={Math.PI * 0.24}
              maxPolarAngle={Math.PI * 0.76}
            />
          </Canvas>
        </WebGLErrorBoundary>
      ) : (
        <MarsFallback label="Mars globe static fallback" />
      )}
    </div>
  );
}
