import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ORBIT_R, STAR_RADIUS, computeTransitFromProgress } from './transitMath';
import CinematicPostFX from './CinematicPostFX';
import ExploreControls, { smoothRange } from './CinematicCameraRig';

const starVert = `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying vec3 vObjPos;
  void main() {
    vObjPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const starFrag = `
  uniform float uTime;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying vec3 vObjPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p *= 2.08;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float ndv = clamp(dot(vNormalWorld, vViewDir), 0.0, 1.0);
    float gran = fbm(vObjPos * 4.4 + vec3(uTime * 0.05, uTime * 0.035, 0.0));
    float fine = fbm(vObjPos * 10.5 - vec3(uTime * 0.03, 0.0, uTime * 0.04));
    float spot = smoothstep(0.66, 0.84, fbm(vObjPos * 2.4 + vec3(1.5, 0.0, uTime * 0.015)));
    float limb = pow(ndv, 0.48);

    vec3 core = vec3(1.12, 1.02, 0.86);
    vec3 mid = vec3(0.98, 0.66, 0.34);
    vec3 edge = vec3(0.66, 0.28, 0.12);

    vec3 col = mix(edge, mid, smoothstep(0.0, 0.56, limb));
    col = mix(col, core, smoothstep(0.42, 1.0, limb) * (0.64 + gran * 0.36));
    col *= 0.86 + fine * 0.2;
    col *= 1.0 - spot * 0.22;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const coronaFrag = `
  uniform float uIntensity;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    float ndv = clamp(dot(-vNormalWorld, vViewDir), 0.0, 1.0);
    float glow = pow(ndv, 4.4);
    gl_FragColor = vec4(vec3(1.0, 0.68, 0.36), glow * uIntensity);
  }
`;

export default function KeplerSequence({ progressRef, isCompact = false, exploreMode = false }) {
  const { camera } = useThree();
  const planetRef = useRef(null);
  const smoothedP = useRef(0);

  const starMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: starVert,
        fragmentShader: starFrag,
      }),
    []
  );

  const innerCoronaMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uIntensity: { value: 0.46 } },
        vertexShader: starVert,
        fragmentShader: coronaFrag,
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const outerCoronaMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uIntensity: { value: 0.16 } },
        vertexShader: starVert,
        fragmentShader: coronaFrag,
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const orbitLine = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 128; i += 1) {
      const a = (i / 128) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.sin(a) * ORBIT_R, 0, Math.cos(a) * ORBIT_R));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.24 });
    return new THREE.LineLoop(geo, mat);
  }, []);

  const starsGeo = useMemo(() => {
    const count = isCompact ? 150 : 280;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const r = 16 + ((i * 61) % 100) * 0.14;
      const t = ((i * 137.5) % 360) * (Math.PI / 180);
      const p = Math.acos(1 - 2 * (((i * 19 + 5) % count) / count));
      arr[i * 3] = r * Math.sin(p) * Math.cos(t);
      arr[i * 3 + 1] = r * Math.cos(p);
      arr[i * 3 + 2] = r * Math.sin(p) * Math.sin(t);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, [isCompact]);

  useEffect(() => {
    return () => {
      starMat.dispose();
      innerCoronaMat.dispose();
      outerCoronaMat.dispose();
      orbitLine.geometry.dispose();
      orbitLine.material.dispose();
      starsGeo.dispose();
    };
  }, [starMat, innerCoronaMat, outerCoronaMat, orbitLine, starsGeo]);

  const tmpPos = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    starMat.uniforms.uTime.value += delta;

    smoothedP.current = THREE.MathUtils.lerp(smoothedP.current, progressRef.current, delta * 4.2);
    const p = smoothedP.current;

    const { x, z } = computeTransitFromProgress(p);
    if (planetRef.current) {
      planetRef.current.position.set(x, 0, z);
    }

    if (!exploreMode) {
      const tEdge = smoothRange(p, 0.08, 0.34);
      const tOut = smoothRange(p, 0.72, 0.98);

      const pos1 = new THREE.Vector3(isCompact ? 1.1 : 1.5, 1.85, isCompact ? 6.8 : 6.1);
      const pos2 = new THREE.Vector3(0.0, 0.02, isCompact ? 6.9 : 5.75);
      const pos3 = new THREE.Vector3(-1.3, 1.15, isCompact ? 7.2 : 6.5);

      tmpPos.lerpVectors(pos1, pos2, tEdge);
      tmpPos.lerp(pos3, tOut);
      camera.position.lerp(tmpPos, delta * 4.2);
      camera.lookAt(0, -0.05, 0);
    }
  });

  return (
    <>
      <color attach="background" args={['#05070a']} />

      <points geometry={starsGeo}>
        <pointsMaterial color="#d8e9fa" size={0.045} sizeAttenuation transparent opacity={0.4} depthWrite={false} />
      </points>

      {/* Luminous host star + dual soft volumetric-looking corona halos */}
      <mesh material={starMat}>
        <sphereGeometry args={[STAR_RADIUS, isCompact ? 40 : 72, isCompact ? 40 : 72]} />
      </mesh>
      <mesh scale={1.38} material={innerCoronaMat}>
        <sphereGeometry args={[STAR_RADIUS, 36, 36]} />
      </mesh>
      <mesh scale={1.9} material={outerCoronaMat}>
        <sphereGeometry args={[STAR_RADIUS, 32, 32]} />
      </mesh>

      <primitive object={orbitLine} />

      {/* Proportionate transiting exoplanet with backlit atmospheric rim */}
      <group ref={planetRef} position={[-2.1, 0, 1.9]}>
        <mesh>
          <sphereGeometry args={[0.098, 28, 28]} />
          <meshStandardMaterial color="#070a10" roughness={0.95} metalness={0.04} />
        </mesh>
        <mesh scale={1.09}>
          <sphereGeometry args={[0.098, 24, 24]} />
          <meshBasicMaterial color="#93d5fa" transparent opacity={0.38} side={THREE.BackSide} />
        </mesh>
      </group>

      <ExploreControls active={exploreMode} target={[0, 0, 0]} />
      <CinematicPostFX enabled={!isCompact} bloomStrength={0.34} bloomRadius={0.55} bloomThreshold={0.72} />
    </>
  );
}
