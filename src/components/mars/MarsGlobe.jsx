import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getMarsTextures } from './marsTextures';

const MARS_RADIUS = 1.48;
const AXIAL_TILT = (25.19 * Math.PI) / 180;
const SUN_DIR = new THREE.Vector3(4.5, 1.8, 3.2).normalize();

// Helper converting Mars planetocentric coords to 3D point on sphere
function latLonToVec3(latDeg, lonDeg, radius = MARS_RADIUS) {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const c = Math.cos(lat);
  return new THREE.Vector3(radius * c * Math.cos(lon), radius * Math.sin(lat), radius * c * Math.sin(lon));
}

// Create thin elliptical orbit ring geometry
function createOrbitRing(radiusX, radiusZ, segments = 128) {
  const pts = [];
  for (let i = 0; i <= segments; i += 1) {
    const theta = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(theta) * radiusX, 0, Math.sin(theta) * radiusZ));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

// Subtle atmospheric limb shader (dusty amber near sunlit limb, faint ice-cyan halo edge)
const atmosphereVertexShader = `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const atmosphereFragmentShader = `
  uniform vec3 uSunDir;
  uniform vec3 uDayColor;
  uniform vec3 uEdgeColor;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    float ndv = clamp(dot(vNormalWorld, vViewDir), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 3.6);
    float sunFactor = smoothstep(-0.35, 0.75, dot(vNormalWorld, normalize(uSunDir)));
    vec3 col = mix(uEdgeColor, uDayColor, sunFactor * 0.78);
    float alpha = fresnel * (0.14 + 0.56 * sunFactor);
    gl_FragColor = vec4(col, alpha);
  }
`;

const outerHaloFragmentShader = `
  uniform vec3 uSunDir;
  uniform vec3 uHaloColor;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    float ndv = clamp(dot(-vNormalWorld, vViewDir), 0.0, 1.0);
    // Smooth falloff to 0 at the outer silhouette edge so no hard ring appears
    float glow = pow(ndv, 5.2);
    float sunFactor = smoothstep(-0.25, 0.85, dot(vNormalWorld, normalize(uSunDir)));
    gl_FragColor = vec4(uHaloColor, glow * (0.12 + 0.32 * sunFactor));
  }
`;

const MARKERS = [
  { name: 'Jezero', lat: 18.45, lon: 77.4, color: '#7dd3fc' },
  { name: 'Olympus', lat: 18.6, lon: -133.8, color: '#e2e8f0' },
  { name: 'Valles', lat: -11.5, lon: -65.0, color: '#e2e8f0' },
];

export default function MarsGlobe({ isCompact = false, reducedMotion = false }) {
  const rigRef = useRef(null);
  const planetRef = useRef(null);
  const orbiterRef = useRef(null);
  const orbiterAngleRef = useRef(0.9);
  const { pointer } = useThree();

  const textures = useMemo(() => {
    const w = isCompact ? 768 : 1536;
    const h = isCompact ? 384 : 768;
    return getMarsTextures(w, h);
  }, [isCompact]);

  const segments = isCompact ? 48 : 72;

  const atmoMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: SUN_DIR.clone() },
          uDayColor: { value: new THREE.Color('#d8a07a') },
          uEdgeColor: { value: new THREE.Color('#7dd3fc') },
        },
        vertexShader: atmosphereVertexShader,
        fragmentShader: atmosphereFragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const haloMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: SUN_DIR.clone() },
          uHaloColor: { value: new THREE.Color('#7dd3fc') },
        },
        vertexShader: atmosphereVertexShader,
        fragmentShader: outerHaloFragmentShader,
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const orbits = useMemo(
    () => ({
      primary: createOrbitRing(2.08, 2.02, 128),
      secondary: createOrbitRing(2.38, 2.28, 128),
    }),
    []
  );

  // Subtle sparse starfield backdrop
  const starsGeometry = useMemo(() => {
    const count = isCompact ? 220 : 380;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const r = 16 + ((i * 73) % 100) * 0.14;
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const phi = Math.acos(1 - 2 * (((i * 29 + 11) % count) / count));
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [isCompact]);

  const markerObjects = useMemo(
    () =>
      MARKERS.map((m) => {
        const pos = latLonToVec3(m.lat, m.lon, MARS_RADIUS * 1.006);
        const tip = latLonToVec3(m.lat, m.lon, MARS_RADIUS * 1.095);
        const stemGeo = new THREE.BufferGeometry().setFromPoints([pos, tip]);
        const stemMat = new THREE.LineBasicMaterial({ color: m.color, transparent: true, opacity: 0.55 });
        const line = new THREE.Line(stemGeo, stemMat);
        return { ...m, pos, tip, line, stemGeo, stemMat };
      }),
    []
  );

  // Dispose custom GPU resources on unmount
  useEffect(() => {
    return () => {
      atmoMaterial.dispose();
      haloMaterial.dispose();
      orbits.primary.dispose();
      orbits.secondary.dispose();
      starsGeometry.dispose();
      markerObjects.forEach((m) => {
        m.stemGeo.dispose();
        m.stemMat.dispose();
      });
    };
  }, [atmoMaterial, haloMaterial, orbits, starsGeometry, markerObjects]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);

    if (planetRef.current && !reducedMotion) {
      planetRef.current.rotation.y += delta * 0.075;
    }

    // Gentle pointer parallax tilt on outer rig (does not fight OrbitControls)
    if (rigRef.current && !reducedMotion) {
      const targetX = pointer.y * 0.07;
      const targetY = pointer.x * 0.1;
      rigRef.current.rotation.x = THREE.MathUtils.lerp(rigRef.current.rotation.x, targetX, delta * 2.5);
      rigRef.current.rotation.y = THREE.MathUtils.lerp(rigRef.current.rotation.y, targetY, delta * 2.5);
    }

    // Subtle spacecraft beacon traveling along primary orbit
    if (orbiterRef.current) {
      if (!reducedMotion) {
        orbiterAngleRef.current += delta * 0.28;
      }
      const a = orbiterAngleRef.current;
      orbiterRef.current.position.set(Math.cos(a) * 2.08, 0, Math.sin(a) * 2.02);
    }
  });

  return (
    <>
      <color attach="background" args={['#05070a']} />

      {/* Restrained astronomical lighting: crisp sun key + cool ambient bounce */}
      <ambientLight intensity={0.14} color="#8fb4cc" />
      <directionalLight position={[4.5, 1.8, 3.2]} intensity={3.1} color="#fff1e2" />
      <directionalLight position={[-4.5, -1.0, -3.5]} intensity={0.28} color="#7dd3fc" />

      {/* Sparse distant starfield */}
      <points geometry={starsGeometry}>
        <pointsMaterial
          color="#cfe3f5"
          size={0.045}
          sizeAttenuation
          transparent
          opacity={0.42}
          depthWrite={false}
        />
      </points>

      <group ref={rigRef}>
        {/* Planet axial tilt group */}
        <group rotation={[0.08, -1.9, AXIAL_TILT]}>
          <group ref={planetRef}>
            {/* Mars body */}
            <mesh>
              <sphereGeometry args={[MARS_RADIUS, segments, segments]} />
              <meshStandardMaterial
                map={textures.albedoMap}
                bumpMap={textures.bumpMap}
                bumpScale={0.032}
                roughnessMap={textures.roughnessMap}
                roughness={0.94}
                metalness={0.02}
              />
            </mesh>

            {/* Surface technical marker stems (subtle, aerospace precision) */}
            {markerObjects.map((m) => (
              <group key={m.name}>
                <mesh position={m.pos}>
                  <sphereGeometry args={[0.017, 10, 10]} />
                  <meshBasicMaterial color={m.color} />
                </mesh>
                <primitive object={m.line} />
                <mesh position={m.tip}>
                  <sphereGeometry args={[0.011, 8, 8]} />
                  <meshBasicMaterial color={m.color} transparent opacity={0.9} />
                </mesh>
              </group>
            ))}
          </group>

          {/* Thin atmospheric limb scattering */}
          <mesh scale={1.018}>
            <sphereGeometry args={[MARS_RADIUS, 48, 48]} />
            <primitive object={atmoMaterial} attach="material" />
          </mesh>

          {/* Soft outer atmospheric halo (fades to zero at outer edge) */}
          <mesh scale={1.14}>
            <sphereGeometry args={[MARS_RADIUS, 40, 40]} />
            <primitive object={haloMaterial} attach="material" />
          </mesh>
        </group>

        {/* Primary tilted science orbit ring + moving beacon */}
        <group rotation={[0.42, 0.25, -0.32]}>
          <lineLoop geometry={orbits.primary}>
            <lineBasicMaterial color="#7dd3fc" transparent opacity={0.28} />
          </lineLoop>
          <mesh ref={orbiterRef} position={[2.08, 0, 0]}>
            <sphereGeometry args={[0.026, 12, 12]} />
            <meshBasicMaterial color="#bae6fd" />
          </mesh>
        </group>

        {/* Secondary polar-inclined reference orbit ring */}
        <group rotation={[1.22, -0.5, 0.45]}>
          <lineLoop geometry={orbits.secondary}>
            <lineBasicMaterial color="#cbd5e1" transparent opacity={0.12} />
          </lineLoop>
        </group>
      </group>
    </>
  );
}
