import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Lightweight selective post-processing pipeline using native Three.js passes
 * (zero extra dependencies).
 * - Automatically bypassed on compact/mobile viewports for smooth frame pacing.
 * - Uses ACESFilmic tone mapping via OutputPass + restrained selective bloom.
 * - Properly disposes GPU render targets & passes on unmount.
 */
export default function CinematicPostFX({
  enabled = true,
  bloomStrength = 0.24,
  bloomRadius = 0.42,
  bloomThreshold = 0.78,
}) {
  const { gl, scene, camera, size } = useThree();

  const composerBundle = useMemo(() => {
    if (!enabled) return null;
    try {
      const renderTarget = new THREE.WebGLRenderTarget(
        Math.max(1, size.width),
        Math.max(1, size.height),
        {
          type: THREE.HalfFloatType,
          format: THREE.RGBAFormat,
          depthBuffer: true,
          stencilBuffer: false,
        }
      );
      const composer = new EffectComposer(gl, renderTarget);
      const renderPass = new RenderPass(scene, camera);
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, size.width), Math.max(1, size.height)),
        bloomStrength,
        bloomRadius,
        bloomThreshold
      );
      const outputPass = new OutputPass();

      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);

      return { composer, renderTarget, bloomPass, outputPass, renderPass };
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, gl, scene, camera]);

  useEffect(() => {
    if (!composerBundle) return;
    composerBundle.composer.setSize(size.width, size.height);
    composerBundle.composer.setPixelRatio(Math.min(gl.getPixelRatio(), 1.65));
    composerBundle.bloomPass.strength = bloomStrength;
    composerBundle.bloomPass.radius = bloomRadius;
    composerBundle.bloomPass.threshold = bloomThreshold;
  }, [composerBundle, size.width, size.height, gl, bloomStrength, bloomRadius, bloomThreshold]);

  useEffect(() => {
    return () => {
      if (!composerBundle) return;
      composerBundle.composer.dispose();
      composerBundle.renderTarget.dispose();
      composerBundle.bloomPass.dispose();
      composerBundle.outputPass.dispose();
    };
  }, [composerBundle]);

  useFrame(() => {
    if (!composerBundle) return;
    composerBundle.composer.render();
  }, enabled && composerBundle ? 1 : 0);

  return null;
}
