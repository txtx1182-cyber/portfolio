import { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import MarsGlobe from './MarsGlobe';
import MarsFallback from './MarsFallback';
import WebGLErrorBoundary from './WebGLErrorBoundary';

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

export default function MarsScene() {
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
    <div ref={containerRef} className="mars-canvas-wrap" aria-label="Interactive 3D Mars globe">
      {webglState === 'ready' ? (
        <WebGLErrorBoundary>
          <Canvas
            camera={{ position: [0, 0.16, isCompact ? 4.65 : 4.7], fov: 38, near: 0.1, far: 60 }}
            dpr={isCompact ? [1, 1.25] : [1, 1.65]}
            frameloop={shouldAnimate ? 'always' : 'never'}
            gl={{
              antialias: !isCompact,
              alpha: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.06,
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
            <MarsGlobe isCompact={isCompact} reducedMotion={reducedMotion} />
            <OrbitControls
              enableZoom={false}
              enablePan={false}
              enableDamping
              dampingFactor={0.055}
              rotateSpeed={0.45}
              minPolarAngle={Math.PI * 0.28}
              maxPolarAngle={Math.PI * 0.72}
            />
          </Canvas>
        </WebGLErrorBoundary>
      ) : (
        <MarsFallback label="Mars globe static fallback" />
      )}
    </div>
  );
}
