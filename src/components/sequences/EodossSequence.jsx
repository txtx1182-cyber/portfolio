import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  CYCLONE_CENTER,
  getEarthTextures,
  getSolarPanelTexture,
} from './earthTextures';
import CinematicPostFX from './CinematicPostFX';
import ExploreControls, { smoothRange } from './CinematicCameraRig';

const EARTH_RADIUS = 1.92;
const SUN_DIR = new THREE.Vector3(5.6, 2.2, 3.4).normalize();

function uvLatLonToSphere(latDeg, lonDeg, radius) {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const u = (lon + Math.PI) / (Math.PI * 2);
  const phi = u * Math.PI * 2;
  const theta = Math.PI / 2 - lat;
  return new THREE.Vector3(
    -radius * Math.cos(phi) * Math.sin(theta),
    radius * Math.cos(theta),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

// Custom GLSL atmospheric limb shader with warm amber terminator transition
const atmoVert = `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const atmoFrag = `
  uniform vec3 uSunDir;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    float ndv = clamp(dot(vNormalWorld, vViewDir), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 3.1);
    float ndl = dot(vNormalWorld, normalize(uSunDir));
    float day = smoothstep(-0.28, 0.72, ndl);
    float dusk = exp(-pow((ndl + 0.04) / 0.24, 2.0));
    vec3 rayleigh = vec3(0.28, 0.64, 1.0);
    vec3 sunset = vec3(0.92, 0.56, 0.34);
    vec3 col = mix(rayleigh, sunset, dusk * 0.42);
    float alpha = fresnel * (0.08 + 0.68 * day + 0.16 * dusk);
    gl_FragColor = vec4(col, alpha);
  }
`;

const haloFrag = `
  uniform vec3 uSunDir;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    float ndv = clamp(dot(-vNormalWorld, vViewDir), 0.0, 1.0);
    float glow = pow(ndv, 5.8);
    float sun = smoothstep(-0.25, 0.85, dot(vNormalWorld, normalize(uSunDir)));
    gl_FragColor = vec4(vec3(0.32, 0.68, 0.98), glow * (0.06 + 0.26 * sun));
  }
`;

// Night-side city lights additive overlay strictly masked off the sunlit hemisphere
const cityVert = `
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  void main() {
    vUv = uv;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const cityFrag = `
  uniform sampler2D uCityMap;
  uniform vec3 uSunDir;
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  void main() {
    float ndl = dot(vNormalWorld, normalize(uSunDir));
    float nightMask = smoothstep(0.12, -0.24, ndl);
    vec3 lights = texture2D(uCityMap, vUv).rgb * nightMask * 1.15;
    gl_FragColor = vec4(lights, 1.0);
  }
`;

/**
 * Detailed Earth-observation spacecraft (gold MLI thermal foil bus,
 * radiator plates, star-tracker baffles, truss yokes, twin silicon solar wings,
 * parabolic high-gain dish, nadir sapphire optical telescope, status strobe).
 */
function ObservationSatellite({ satRef, solarTex }) {
  return (
    <group ref={satRef} scale={0.148}>
      {/* Core octagonal bus wrapped in warm gold MLI thermal foil */}
      <mesh>
        <cylinderGeometry args={[0.37, 0.41, 0.96, 8]} />
        <meshStandardMaterial color="#c0964c" metalness={0.86} roughness={0.28} />
      </mesh>

      {/* Dark machined avionics collar & thermal radiator fins */}
      <mesh position={[0, 0.52, 0]}>
        <cylinderGeometry args={[0.31, 0.36, 0.16, 8]} />
        <meshStandardMaterial color="#27303d" metalness={0.78} roughness={0.38} />
      </mesh>
      <mesh position={[0, 0.04, 0.42]}>
        <boxGeometry args={[0.42, 0.52, 0.05]} />
        <meshStandardMaterial color="#d8e1eb" metalness={0.42} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.04, -0.42]}>
        <boxGeometry args={[0.38, 0.44, 0.05]} />
        <meshStandardMaterial color="#d8e1eb" metalness={0.42} roughness={0.32} />
      </mesh>

      {/* Dual star-tracker optical baffles */}
      <mesh position={[-0.24, 0.64, -0.14]} rotation={[-0.45, 0, 0.3]}>
        <cylinderGeometry args={[0.055, 0.042, 0.18, 12]} />
        <meshStandardMaterial color="#1a222d" metalness={0.7} roughness={0.45} />
      </mesh>

      {/* Nadir optical payload housing + recessed coated sapphire lens */}
      <mesh position={[0, -0.56, 0]}>
        <cylinderGeometry args={[0.25, 0.28, 0.3, 18]} />
        <meshStandardMaterial color="#1b232e" metalness={0.74} roughness={0.34} />
      </mesh>
      <mesh position={[0, -0.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.175, 22]} />
        <meshStandardMaterial
          color="#0a2e4a"
          metalness={0.95}
          roughness={0.06}
          emissive="#1e628f"
          emissiveIntensity={0.65}
        />
      </mesh>

      {/* High-gain X-band parabolic antenna dish */}
      <group position={[0.2, 0.68, 0.12]} rotation={[0.48, 0.22, -0.35]}>
        <mesh>
          <cylinderGeometry args={[0.28, 0.055, 0.1, 20]} />
          <meshStandardMaterial color="#dce4ee" metalness={0.4} roughness={0.42} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <sphereGeometry args={[0.032, 10, 10]} />
          <meshBasicMaterial color="#9ae0ff" />
        </mesh>
      </group>

      {/* Left & Right solar array wings with rigid metallic edge rails */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 1.46, 0.06, 0]}>
          <mesh position={[-side * 0.9, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.028, 0.028, 0.58, 8]} />
            <meshStandardMaterial color="#9fb0c4" metalness={0.86} roughness={0.28} />
          </mesh>
          <mesh position={[-side * 0.62, 0, 0]}>
            <boxGeometry args={[0.06, 0.06, 0.58]} />
            <meshStandardMaterial color="#64748b" metalness={0.82} roughness={0.34} />
          </mesh>
          <mesh>
            <boxGeometry args={[1.68, 0.03, 0.66]} />
            <meshStandardMaterial map={solarTex} metalness={0.65} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* Subtle telemetry strobe */}
      <mesh position={[-0.28, 0.62, 0.2]}>
        <sphereGeometry args={[0.038, 10, 10]} />
        <meshBasicMaterial color="#bae6fd" />
      </mesh>
    </group>
  );
}

const CYCLONE_LOCAL = uvLatLonToSphere(CYCLONE_CENTER.lat, CYCLONE_CENTER.lon, 1).normalize();
const EARTH_ORIENT_Q = new THREE.Quaternion().setFromUnitVectors(
  CYCLONE_LOCAL,
  new THREE.Vector3(0.18, 0.14, 1).normalize()
);

const STORM_TRACK_COORDS = [
  [10.2, 92.6],
  [12.4, 91.0],
  [14.2, 89.6],
  [CYCLONE_CENTER.lat, CYCLONE_CENTER.lon],
  [18.1, 86.8],
  [20.4, 85.4],
];

const RESPONSE_NODES = [
  { name: 'Node A', lat: 19.8, lon: 85.8 },
  { name: 'Node B', lat: 17.7, lon: 83.3 },
  { name: 'Node C', lat: 21.6, lon: 87.9 },
];

export default function EodossSequence({ progressRef, isCompact = false, exploreMode = false }) {
  const { camera } = useThree();
  const satRef = useRef(null);
  const cloudsInnerRef = useRef(null);
  const cloudsOuterRef = useRef(null);
  const overlayGroupRef = useRef(null);
  const ringRefs = useRef([]);
  const smoothedP = useRef(0);
  const orbitT = useRef(0.35);

  const earthTex = useMemo(
    () => getEarthTextures(isCompact ? 896 : 2048, isCompact ? 448 : 1024),
    [isCompact]
  );
  const solarTex = useMemo(() => getSolarPanelTexture(), []);

  const atmoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uSunDir: { value: SUN_DIR.clone() } },
        vertexShader: atmoVert,
        fragmentShader: atmoFrag,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const haloMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uSunDir: { value: SUN_DIR.clone() } },
        vertexShader: atmoVert,
        fragmentShader: haloFrag,
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const cityMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uCityMap: { value: earthTex.cityMap },
          uSunDir: { value: SUN_DIR.clone() },
        },
        vertexShader: cityVert,
        fragmentShader: cityFrag,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [earthTex.cityMap]
  );

  const orbitCurve = useMemo(() => {
    const pts = [];
    const r = EARTH_RADIUS + 0.68;
    for (let i = 0; i <= 96; i += 1) {
      const a = (i / 96) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.42, Math.sin(a) * r * 0.9));
    }
    return new THREE.CatmullRomCurve3(pts, true);
  }, []);

  const orbitLineObj = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints(orbitCurve.getPoints(128));
    const mat = new THREE.LineBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.22 });
    return new THREE.LineLoop(geo, mat);
  }, [orbitCurve]);

  const stormLineObj = useMemo(() => {
    const pts = STORM_TRACK_COORDS.map(([lat, lon]) => uvLatLonToSphere(lat, lon, EARTH_RADIUS * 1.036));
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(56));
    const mat = new THREE.LineBasicMaterial({ color: '#e2b270', transparent: true, opacity: 0 });
    return new THREE.Line(geo, mat);
  }, []);

  // Satellite nadir observation swath lines pointing toward cyclone center
  const swathGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 3), 3));
    return geo;
  }, []);

  const swathObj = useMemo(() => {
    const mat = new THREE.LineBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0 });
    return new THREE.LineSegments(swathGeo, mat);
  }, [swathGeo]);

  const nodeData = useMemo(() => {
    return RESPONSE_NODES.map((n) => {
      const pos = uvLatLonToSphere(n.lat, n.lon, EARTH_RADIUS * 1.032);
      const normal = pos.clone().normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      return { ...n, pos, q };
    });
  }, []);

  const starsGeo = useMemo(() => {
    const count = isCompact ? 160 : 300;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const r = 20 + ((i * 53) % 100) * 0.14;
      const t = ((i * 137.5) % 360) * (Math.PI / 180);
      const p = Math.acos(1 - 2 * (((i * 23 + 7) % count) / count));
      arr[i * 3] = r * Math.sin(p) * Math.cos(t);
      arr[i * 3 + 1] = r * Math.cos(p);
      arr[i * 3 + 2] = r * Math.sin(p) * Math.sin(t);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, [isCompact]);

  const cycloneWorld = useMemo(
    () => uvLatLonToSphere(CYCLONE_CENTER.lat, CYCLONE_CENTER.lon, EARTH_RADIUS).applyQuaternion(EARTH_ORIENT_Q),
    []
  );
  const swathTargets = useMemo(
    () => [
      uvLatLonToSphere(CYCLONE_CENTER.lat + 3.2, CYCLONE_CENTER.lon - 3.6, EARTH_RADIUS * 1.015).applyQuaternion(EARTH_ORIENT_Q),
      uvLatLonToSphere(CYCLONE_CENTER.lat - 3.4, CYCLONE_CENTER.lon + 3.2, EARTH_RADIUS * 1.015).applyQuaternion(EARTH_ORIENT_Q),
      cycloneWorld.clone().multiplyScalar(1.015),
    ],
    [cycloneWorld]
  );

  const tmpCamPos = useMemo(() => new THREE.Vector3(), []);
  const tmpLook = useMemo(() => new THREE.Vector3(), []);
  const tmpSatPos = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    return () => {
      atmoMat.dispose();
      haloMat.dispose();
      cityMat.dispose();
      orbitLineObj.geometry.dispose();
      orbitLineObj.material.dispose();
      stormLineObj.geometry.dispose();
      stormLineObj.material.dispose();
      swathGeo.dispose();
      swathObj.material.dispose();
      starsGeo.dispose();
    };
  }, [atmoMat, haloMat, cityMat, orbitLineObj, stormLineObj, swathGeo, swathObj, starsGeo]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const targetP = progressRef.current;
    smoothedP.current = THREE.MathUtils.lerp(smoothedP.current, targetP, delta * 3.8);
    const p = smoothedP.current;

    // Gentle cloud layer parallax & rotation
    orbitT.current += delta * 0.04;
    if (cloudsInnerRef.current) {
      cloudsInnerRef.current.rotation.y += delta * 0.004;
    }
    if (cloudsOuterRef.current) {
      cloudsOuterRef.current.rotation.y += delta * 0.0062;
    }

    // Satellite orbital motion
    if (satRef.current) {
      const satU = (0.19 + p * 0.14 + Math.sin(orbitT.current) * 0.018) % 1;
      orbitCurve.getPointAt(satU, tmpSatPos);
      satRef.current.position.copy(tmpSatPos);
      satRef.current.lookAt(0, 0, 0);
      satRef.current.rotateX(-Math.PI / 2);

      // Update nadir observation scan lines from satellite to cyclone region
      const attr = swathGeo.attributes.position;
      for (let i = 0; i < 3; i += 1) {
        attr.setXYZ(i * 2, tmpSatPos.x, tmpSatPos.y, tmpSatPos.z);
        attr.setXYZ(i * 2 + 1, swathTargets[i].x, swathTargets[i].y, swathTargets[i].z);
      }
      attr.needsUpdate = true;
    }

    // Four-stage camera choreography:
    // Scene A (0.00 -> 0.28): Orbit — close tracking alongside sunlit satellite
    // Scene B (0.28 -> 0.56): Earth Approach — sweeping wide planetary view & terminator
    // Scene C (0.56 -> 0.80): Cyclone Observation — hovering over rotating storm eye + scan lines
    // Scene D (0.80 -> 1.00): Response Intelligence — oblique corridor & expanding coastal rings
    if (!exploreMode) {
      const tApproach = smoothRange(p, 0.12, 0.42);
      const tCyclone = smoothRange(p, 0.42, 0.68);
      const tResponse = smoothRange(p, 0.72, 0.96);

      const posOrbit = tmpSatPos
        .clone()
        .add(new THREE.Vector3(isCompact ? 0.95 : 1.05, 0.35, isCompact ? 2.25 : 1.95));
      const posApproach = new THREE.Vector3(-0.85, 0.55, isCompact ? 6.4 : 5.4);
      const posCyclone = cycloneWorld
        .clone()
        .normalize()
        .multiplyScalar(isCompact ? 4.85 : 4.25)
        .add(new THREE.Vector3(-0.28, isCompact ? -0.3 : 0.22, 0));
      const posResponse = cycloneWorld
        .clone()
        .normalize()
        .multiplyScalar(isCompact ? 4.5 : 3.72)
        .add(new THREE.Vector3(-0.98, isCompact ? -0.78 : -0.5, 0.35));

      tmpCamPos.lerpVectors(posOrbit, posApproach, tApproach);
      tmpCamPos.lerp(posCyclone, tCyclone);
      tmpCamPos.lerp(posResponse, tResponse);
      camera.position.lerp(tmpCamPos, delta * 4.2);

      const lookOrbit = tmpSatPos.clone().lerp(cycloneWorld, 0.35);
      const lookApproach = new THREE.Vector3(-0.15, 0.05, 0);
      const lookCyclone = cycloneWorld.clone().multiplyScalar(0.95);
      const lookResponse = cycloneWorld.clone().add(new THREE.Vector3(-0.2, 0.1, 0));

      tmpLook.lerpVectors(lookOrbit, lookApproach, tApproach);
      tmpLook.lerp(lookCyclone, tCyclone);
      tmpLook.lerp(lookResponse, tResponse);
      camera.lookAt(tmpLook);
    }

    // Swath lines appear softly during Cyclone Observation (Scene C)
    const swathFade =
      smoothRange(p, 0.48, 0.62) * (1 - smoothRange(p, 0.84, 0.98) * 0.45);
    swathObj.material.opacity = swathFade * 0.26;

    // Storm track & coastal coordination rings reveal during Scene D
    const respFade = smoothRange(p, 0.72, 0.9);
    stormLineObj.material.opacity = respFade * 0.92;
    if (overlayGroupRef.current) {
      overlayGroupRef.current.children.forEach((child) => {
        if (child.material && child !== stormLineObj) {
          child.material.opacity = respFade * (isCompact ? 0.68 : 0.94);
        }
      });
    }
    ringRefs.current.forEach((ring, i) => {
      if (!ring) return;
      const pulse = (t * 0.55 + i * 0.33) % 1;
      ring.scale.setScalar(0.65 + pulse * 1.45);
      if (ring.material) {
        ring.material.opacity = respFade * (1 - pulse) * 0.65;
      }
    });
  });

  return (
    <>
      <color attach="background" args={['#05070a']} />
      <ambientLight intensity={0.1} color="#78a6cc" />
      <directionalLight position={[5.6, 2.2, 3.4]} intensity={3.35} color="#fff4e4" />
      <directionalLight position={[-4.5, -1.6, -2.5]} intensity={0.18} color="#7dd3fc" />

      <points geometry={starsGeo}>
        <pointsMaterial color="#d8e9fa" size={0.048} sizeAttenuation transparent opacity={0.42} depthWrite={false} />
      </points>

      <group quaternion={EARTH_ORIENT_Q}>
        {/* Earth surface */}
        <mesh>
          <sphereGeometry args={[EARTH_RADIUS, isCompact ? 48 : 80, isCompact ? 48 : 80]} />
          <meshStandardMaterial
            map={earthTex.albedoMap}
            roughnessMap={earthTex.roughnessMap}
            roughness={1.0}
            metalness={0.06}
          />
        </mesh>

        {/* Night-side golden city lights */}
        <mesh scale={1.002} material={cityMat}>
          <sphereGeometry args={[EARTH_RADIUS, 48, 48]} />
        </mesh>

        {/* Lower dense cloud deck + cyclone core */}
        <mesh ref={cloudsInnerRef} scale={1.012}>
          <sphereGeometry args={[EARTH_RADIUS, isCompact ? 44 : 64, isCompact ? 44 : 64]} />
          <meshStandardMaterial
            map={earthTex.cloudMap}
            transparent
            opacity={0.86}
            roughness={0.88}
            depthWrite={false}
          />
        </mesh>

        {/* Upper wispy parallax cloud layer for subtle volumetric storm depth */}
        <mesh ref={cloudsOuterRef} scale={1.022} rotation={[0.008, -0.015, 0.004]}>
          <sphereGeometry args={[EARTH_RADIUS, isCompact ? 40 : 56, isCompact ? 40 : 56]} />
          <meshStandardMaterial
            map={earthTex.cloudMap}
            transparent
            opacity={0.38}
            roughness={0.92}
            depthWrite={false}
          />
        </mesh>

        {/* Scene D overlays: trajectory + coastal coordination markers & pulse rings */}
        <group ref={overlayGroupRef}>
          <primitive object={stormLineObj} />
          {nodeData.map((node, i) => (
            <group key={node.name} position={node.pos} quaternion={node.q}>
              <mesh>
                <sphereGeometry args={[0.025, 12, 12]} />
                <meshBasicMaterial color="#9ae0ff" transparent opacity={0} />
              </mesh>
              <mesh ref={(el) => { ringRefs.current[i] = el; }}>
                <ringGeometry args={[0.055, 0.072, 28]} />
                <meshBasicMaterial color="#7dd3fc" transparent opacity={0} side={THREE.DoubleSide} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Atmospheric Fresnel limb scatter + warm dusk edge + soft Rayleigh halo */}
      <mesh scale={1.034}>
        <sphereGeometry args={[EARTH_RADIUS, 48, 48]} />
        <primitive object={atmoMat} attach="material" />
      </mesh>
      <mesh scale={1.15}>
        <sphereGeometry args={[EARTH_RADIUS, 40, 40]} />
        <primitive object={haloMat} attach="material" />
      </mesh>

      {/* Orbit arc, nadir observation swath & detailed satellite */}
      <primitive object={orbitLineObj} />
      <primitive object={swathObj} />
      <ObservationSatellite satRef={satRef} solarTex={solarTex} />

      <ExploreControls active={exploreMode} target={[0, 0, 0]} />
      <CinematicPostFX enabled={!isCompact} bloomStrength={0.22} bloomRadius={0.44} bloomThreshold={0.76} />
    </>
  );
}
