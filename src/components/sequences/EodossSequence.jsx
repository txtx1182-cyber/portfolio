import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getSolarPanelTexture } from './earthTextures';
import CinematicPostFX from './CinematicPostFX';
import ExploreControls, { smoothRange } from './CinematicCameraRig';
import DeepSpaceEnvironment from '../space/DeepSpaceEnvironment';
import {
  SHARED_EARTH_RADIUS,
  SHARED_SUN_DIR,
  SharedObservationSatellite,
  createNorthUpOrientation,
  sharedAtmoFrag,
  sharedAtmoVert,
  sharedEarthFrag,
  sharedEarthVert,
  sharedHaloFrag,
  uvLatLonToSphere,
} from '../space/earthShared';

// Illustrative Bay of Bengal cyclone target on the real 2K Earth equirectangular map
const CYCLONE_COORDS = { lat: 15.5, lon: 88.5 };
const EARTH_ORIENT_Q = createNorthUpOrientation(CYCLONE_COORDS.lat, CYCLONE_COORDS.lon, 0.22, 0.14);

// Soft illustrative turbulent cyclone vortex texture (localized decal over Bay of Bengal)
function createCycloneDecalTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const hash = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };
  const noise = (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1);
    const d = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const fbm = (x, y) => {
    let v = 0;
    let a = 0.5;
    let f = 1;
    for (let i = 0; i < 5; i += 1) {
      v += a * noise(x * f, y * f);
      f *= 2.08;
      a *= 0.5;
    }
    return v;
  };

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const dx = (px / size - 0.5) * 2;
      const dy = (py / size - 0.5) * 2;
      const r = Math.sqrt(dx * dx + dy * dy);
      if (r >= 1.0) continue;
      const theta = Math.atan2(dy, dx);
      const swirl = theta + 4.8 * Math.log(r + 0.14);
      const sx = Math.cos(swirl) * (1.2 + r * 3.5);
      const sy = Math.sin(swirl) * (1.2 + r * 3.5);
      const t1 = fbm(sx * 1.4 + 2.3, sy * 1.4 - 1.1);
      const t2 = fbm(sx * 3.8, sy * 3.8 + 4.2);

      const arm = 0.5 + 0.5 * Math.sin(swirl * 2.0 + t1 * 3.6);
      const arm2 = 0.5 + 0.5 * Math.sin(swirl * 3.0 - t2 * 2.4 + 1.1);
      const bands = Math.pow(arm, 1.4) * 0.68 + Math.pow(arm2, 1.7) * 0.42;

      const eye = Math.max(0, Math.min(1, (r + (t1 - 0.5) * 0.06 - 0.07) / 0.11));
      const eyewall = Math.exp(-Math.pow((r - 0.16) / 0.15, 2)) * (0.8 + t2 * 0.35);
      const outer = Math.pow(Math.max(0, 1 - r), 1.45) * (bands * 0.85 + t1 * 0.25);
      const alpha = Math.max(0, Math.min(0.92, (eyewall + outer) * eye));

      const idx = (py * size + px) * 4;
      const lum = Math.round(212 + alpha * 40);
      data[idx] = lum;
      data[idx + 1] = Math.min(255, lum + 3);
      data[idx + 2] = Math.min(255, lum + 7);
      data[idx + 3] = Math.round(alpha * 225);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const STORM_TRACK_COORDS = [
  [10.2, 92.6],
  [12.4, 91.0],
  [14.2, 89.6],
  [CYCLONE_COORDS.lat, CYCLONE_COORDS.lon],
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
  const cloudsRef = useRef(null);
  const cycloneRef = useRef(null);
  const overlayGroupRef = useRef(null);
  const ringRefs = useRef([]);
  const smoothedP = useRef(0);
  const orbitT = useRef(0.35);
  const cloudShift = useRef(0);

  const [dayMap, cloudMap, nightMap] = useLoader(THREE.TextureLoader, [
    '/textures/2k_earth_daymap.jpg',
    '/textures/2k_earth_clouds.jpg',
    '/textures/2k_earth_nightmap.jpg',
  ]);

  useMemo(() => {
    [dayMap, cloudMap, nightMap].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.anisotropy = 4;
    });
  }, [dayMap, cloudMap, nightMap]);

  const solarTex = useMemo(() => getSolarPanelTexture(), []);
  const cycloneTex = useMemo(() => createCycloneDecalTexture(isCompact ? 320 : 512), [isCompact]);

  const earthMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uDayMap: { value: dayMap },
          uCloudMap: { value: cloudMap },
          uNightMap: { value: nightMap },
          uSunDir: { value: SHARED_SUN_DIR.clone() },
          uCloudShift: { value: 0 },
        },
        vertexShader: sharedEarthVert,
        fragmentShader: sharedEarthFrag,
      }),
    [dayMap, cloudMap, nightMap]
  );

  const atmoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uSunDir: { value: SHARED_SUN_DIR.clone() } },
        vertexShader: sharedAtmoVert,
        fragmentShader: sharedAtmoFrag,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const haloMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uSunDir: { value: SHARED_SUN_DIR.clone() } },
        vertexShader: sharedAtmoVert,
        fragmentShader: sharedHaloFrag,
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const orbitCurve = useMemo(() => {
    const pts = [];
    const r = SHARED_EARTH_RADIUS + 0.68;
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
    const pts = STORM_TRACK_COORDS.map(([lat, lon]) => uvLatLonToSphere(lat, lon, SHARED_EARTH_RADIUS * 1.036));
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(56));
    const mat = new THREE.LineBasicMaterial({ color: '#e2b270', transparent: true, opacity: 0 });
    return new THREE.Line(geo, mat);
  }, []);

  const swathGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 3), 3));
    return geo;
  }, []);

  const swathObj = useMemo(() => {
    const mat = new THREE.LineBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0 });
    return new THREE.LineSegments(swathGeo, mat);
  }, [swathGeo]);

  const cyclonePose = useMemo(() => {
    const pos = uvLatLonToSphere(CYCLONE_COORDS.lat, CYCLONE_COORDS.lon, SHARED_EARTH_RADIUS * 1.022);
    const normal = pos.clone().normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    return { pos, q };
  }, []);

  const nodeData = useMemo(() => {
    return RESPONSE_NODES.map((n) => {
      const pos = uvLatLonToSphere(n.lat, n.lon, SHARED_EARTH_RADIUS * 1.032);
      const normal = pos.clone().normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      return { ...n, pos, q };
    });
  }, []);

  const cycloneWorld = useMemo(
    () => uvLatLonToSphere(CYCLONE_COORDS.lat, CYCLONE_COORDS.lon, SHARED_EARTH_RADIUS).applyQuaternion(EARTH_ORIENT_Q),
    []
  );
  const swathTargets = useMemo(
    () => [
      uvLatLonToSphere(CYCLONE_COORDS.lat + 3.2, CYCLONE_COORDS.lon - 3.6, SHARED_EARTH_RADIUS * 1.02).applyQuaternion(EARTH_ORIENT_Q),
      uvLatLonToSphere(CYCLONE_COORDS.lat - 3.4, CYCLONE_COORDS.lon + 3.2, SHARED_EARTH_RADIUS * 1.02).applyQuaternion(EARTH_ORIENT_Q),
      cycloneWorld.clone().multiplyScalar(1.02),
    ],
    [cycloneWorld]
  );

  const tmpCamPos = useMemo(() => new THREE.Vector3(), []);
  const tmpLook = useMemo(() => new THREE.Vector3(), []);
  const tmpSatPos = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    return () => {
      earthMat.dispose();
      atmoMat.dispose();
      haloMat.dispose();
      cycloneTex.dispose();
      orbitLineObj.geometry.dispose();
      orbitLineObj.material.dispose();
      stormLineObj.geometry.dispose();
      stormLineObj.material.dispose();
      swathGeo.dispose();
      swathObj.material.dispose();
    };
  }, [earthMat, atmoMat, haloMat, cycloneTex, orbitLineObj, stormLineObj, swathGeo, swathObj]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const targetP = progressRef.current;
    smoothedP.current = THREE.MathUtils.lerp(smoothedP.current, targetP, delta * 3.8);
    const p = smoothedP.current;

    orbitT.current += delta * 0.04;
    if (cloudsRef.current) {
      const dr = delta * 0.0065;
      cloudsRef.current.rotation.y += dr;
      cloudShift.current = (cloudShift.current + dr / (Math.PI * 2)) % 1;
      earthMat.uniforms.uCloudShift.value = cloudShift.current;
    }
    if (cycloneRef.current) {
      cycloneRef.current.rotation.z += delta * 0.14;
      const stormVis = smoothRange(p, 0.16, 0.56);
      cycloneRef.current.material.opacity = 0.25 + stormVis * 0.72;
    }

    if (satRef.current) {
      const satU = (0.19 + p * 0.14 + Math.sin(orbitT.current) * 0.018) % 1;
      orbitCurve.getPointAt(satU, tmpSatPos);
      satRef.current.position.copy(tmpSatPos);
      satRef.current.lookAt(0, 0, 0);
      satRef.current.rotateX(-Math.PI / 2);

      const attr = swathGeo.attributes.position;
      for (let i = 0; i < 3; i += 1) {
        attr.setXYZ(i * 2, tmpSatPos.x, tmpSatPos.y, tmpSatPos.z);
        attr.setXYZ(i * 2 + 1, swathTargets[i].x, swathTargets[i].y, swathTargets[i].z);
      }
      attr.needsUpdate = true;
    }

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

    const swathFade =
      smoothRange(p, 0.48, 0.62) * (1 - smoothRange(p, 0.84, 0.98) * 0.45);
    swathObj.material.opacity = swathFade * 0.28;

    const respFade = smoothRange(p, 0.72, 0.9);
    stormLineObj.material.opacity = respFade * 0.92;
    stormLineObj.visible = respFade > 0.02;
    if (overlayGroupRef.current) {
      overlayGroupRef.current.visible = respFade > 0.02;
      overlayGroupRef.current.children.forEach((child) => {
        if (child.material && child !== stormLineObj) {
          child.material.opacity = respFade * (isCompact ? 0.68 : 0.94);
        }
      });
    }
    ringRefs.current.forEach((ring, i) => {
      if (!ring) return;
      ring.visible = respFade > 0.02;
      const pulse = (t * 0.55 + i * 0.33) % 1;
      ring.scale.setScalar(0.65 + pulse * 1.45);
      if (ring.material) {
        ring.material.opacity = respFade * (1 - pulse) * 0.65;
      }
    });
  });

  return (
    <>
      <color attach="background" args={['#04060b']} />
      <ambientLight intensity={0.08} color="#90b4d8" />
      <directionalLight position={[5.6, 2.2, 3.4]} intensity={2.85} color="#fff6ea" />

      <DeepSpaceEnvironment isCompact={isCompact} intensity={1.08} />

      <group quaternion={EARTH_ORIENT_Q}>
        <mesh material={earthMat}>
          <sphereGeometry args={[SHARED_EARTH_RADIUS, isCompact ? 48 : 80, isCompact ? 48 : 80]} />
        </mesh>

        <mesh ref={cloudsRef} scale={1.012}>
          <sphereGeometry args={[SHARED_EARTH_RADIUS, isCompact ? 44 : 64, isCompact ? 44 : 64]} />
          <meshStandardMaterial
            map={cloudMap}
            alphaMap={cloudMap}
            transparent
            opacity={0.78}
            roughness={0.94}
            metalness={0}
            depthWrite={false}
          />
        </mesh>

        {/* Localized illustrative rotating cyclone overlay over Bay of Bengal */}
        <group position={cyclonePose.pos} quaternion={cyclonePose.q}>
          <mesh ref={cycloneRef}>
            <planeGeometry args={[1.05, 1.05]} />
            <meshBasicMaterial
              map={cycloneTex}
              transparent
              opacity={0.5}
              depthWrite={false}
            />
          </mesh>
        </group>

        <group ref={overlayGroupRef} visible={false}>
          <primitive object={stormLineObj} />
          {nodeData.map((node, i) => (
            <group key={node.name} position={node.pos} quaternion={node.q}>
              <mesh>
                <sphereGeometry args={[0.024, 12, 12]} />
                <meshBasicMaterial color="#9ae0ff" transparent opacity={0} depthWrite={false} />
              </mesh>
              <mesh ref={(el) => { ringRefs.current[i] = el; }}>
                <ringGeometry args={[0.055, 0.072, 28]} />
                <meshBasicMaterial
                  color="#7dd3fc"
                  transparent
                  opacity={0}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      <mesh scale={1.032}>
        <sphereGeometry args={[SHARED_EARTH_RADIUS, 48, 48]} />
        <primitive object={atmoMat} attach="material" />
      </mesh>
      <mesh scale={1.14}>
        <sphereGeometry args={[SHARED_EARTH_RADIUS, 40, 40]} />
        <primitive object={haloMat} attach="material" />
      </mesh>

      <primitive object={orbitLineObj} />
      <primitive object={swathObj} />
      <SharedObservationSatellite satRef={satRef} solarTex={solarTex} />

      <ExploreControls active={exploreMode} target={[0, 0, 0]} />
      <CinematicPostFX enabled={!isCompact} bloomStrength={0.2} bloomRadius={0.42} bloomThreshold={0.8} />
    </>
  );
}
