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

// Illustrative study region — clearly disclosed as illustrative until real project AOI is supplied
const STUDY_REGION = { lat: 18.5, lon: 73.8 }; // Western Peninsular India (illustrative)
const START_ORIENT = createNorthUpOrientation(15.5, 88.5, 0.22, 0.14); // Matches EODOSS end orientation
const END_ORIENT = createNorthUpOrientation(STUDY_REGION.lat, STUDY_REGION.lon, 0.24, 0.02);

/**
 * Connected Shared-Earth sequence for LISS-IV + SAR:
 * Reuses the EXACT same 2K Earth textures (cached by Three.js Loader), shaders,
 * lighting, and observation satellite as EODOSS.
 *
 * Chapters:
 * 01 Globe (Transit): Pulls back from EODOSS's Bay of Bengal view & smoothly rotates Earth westward.
 * 02 Optical (LISS-IV): Sunlit passive optical sensing pass with soft swath cone over the illustrative region.
 * 03 Radar (SAR): Shifts lighting smoothly toward shadow/night side & sweeps an active radar pulse cone.
 */
export default function LissSarSequence({ progressRef, isCompact = false, exploreMode = false }) {
  const { camera } = useThree();
  const earthGroupRef = useRef(null);
  const cloudsRef = useRef(null);
  const satRef = useRef(null);
  const markerRingRef = useRef(null);
  const smoothedP = useRef(0);
  const cloudShift = useRef(0);
  const currentSun = useRef(SHARED_SUN_DIR.clone());

  // Reuses cached GPU textures already fetched by EODOSS (zero duplicate asset download!)
  const [dayMap, cloudMap, nightMap] = useLoader(THREE.TextureLoader, [
    '/textures/2k_earth_daymap.jpg',
    '/textures/2k_earth_clouds.jpg',
    '/textures/2k_earth_nightmap.jpg',
  ]);
  const solarTex = useMemo(() => getSolarPanelTexture(), []);

  useMemo(() => {
    [dayMap, cloudMap, nightMap].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.anisotropy = 4;
    });
  }, [dayMap, cloudMap, nightMap]);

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

  // Subtle AOI target marker anchored to Earth's local surface
  const aoiPose = useMemo(() => {
    const pos = uvLatLonToSphere(STUDY_REGION.lat, STUDY_REGION.lon, SHARED_EARTH_RADIUS * 1.022);
    const normal = pos.clone().normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    return { pos, q };
  }, []);

  // Polar/sun-synchronous orbit arc for LISS-IV / SAR sensing geometry
  const orbitCurve = useMemo(() => {
    const pts = [];
    const r = SHARED_EARTH_RADIUS + 0.62;
    for (let i = 0; i <= 96; i += 1) {
      const a = (i / 96) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.sin(a) * r * 0.25, Math.sin(a) * r * 0.96, Math.cos(a) * r));
    }
    return new THREE.CatmullRomCurve3(pts, true);
  }, []);

  const orbitLine = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints(orbitCurve.getPoints(128));
    const mat = new THREE.LineBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.24 });
    return new THREE.LineLoop(geo, mat);
  }, [orbitCurve]);

  // Sensor swath cone lines (optical cyan -> radar amber shift!)
  const beamGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
    return geo;
  }, []);

  const beamObj = useMemo(() => {
    const mat = new THREE.LineBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0 });
    return new THREE.LineSegments(beamGeo, mat);
  }, [beamGeo]);

  const tmpSat = useMemo(() => new THREE.Vector3(), []);
  const tmpCam = useMemo(() => new THREE.Vector3(), []);
  const tmpLook = useMemo(() => new THREE.Vector3(), []);
  const tmpSunDay = useMemo(() => SHARED_SUN_DIR.clone(), []);
  // Night/twilight sun angle for SAR chapter showing radar observation across darkness!
  const tmpSunNight = useMemo(() => new THREE.Vector3(-5.2, 0.8, -2.6).normalize(), []);
  const tmpColOptical = useMemo(() => new THREE.Color('#7dd3fc'), []);
  const tmpColSar = useMemo(() => new THREE.Color('#e2b270'), []);
  const tmpAoiWorld = useMemo(() => new THREE.Vector3(), []);
  const tmpCorner = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    return () => {
      earthMat.dispose();
      atmoMat.dispose();
      haloMat.dispose();
      orbitLine.geometry.dispose();
      orbitLine.material.dispose();
      beamGeo.dispose();
      beamObj.material.dispose();
    };
  }, [earthMat, atmoMat, haloMat, orbitLine, beamGeo, beamObj]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    smoothedP.current = THREE.MathUtils.lerp(smoothedP.current, progressRef.current, delta * 3.8);
    const p = smoothedP.current;

    if (cloudsRef.current) {
      const dr = delta * 0.0055;
      cloudsRef.current.rotation.y += dr;
      cloudShift.current = (cloudShift.current + dr / (Math.PI * 2)) % 1;
      earthMat.uniforms.uCloudShift.value = cloudShift.current;
    }

    // Smoothly rotate globe from EODOSS Bay of Bengal view -> illustrative LISS-IV/SAR region
    const tRotate = smoothRange(p, 0.0, 0.34);
    if (earthGroupRef.current) {
      earthGroupRef.current.quaternion.slerpQuaternions(START_ORIENT, END_ORIENT, tRotate);
      tmpAoiWorld.copy(aoiPose.pos).applyQuaternion(earthGroupRef.current.quaternion);
    }

    // Shift sunlight from daylight (LISS-IV optical) -> twilight/night (SAR radar) in Chapter 03!
    const tSar = smoothRange(p, 0.62, 0.9);
    currentSun.current.lerpVectors(tmpSunDay, tmpSunNight, tSar).normalize();
    earthMat.uniforms.uSunDir.value.copy(currentSun.current);
    atmoMat.uniforms.uSunDir.value.copy(currentSun.current);
    haloMat.uniforms.uSunDir.value.copy(currentSun.current);

    // Move satellite cleanly along sun-synchronous arc
    if (satRef.current) {
      const u = (0.04 + p * 0.14 + Math.sin(t * 0.16) * 0.015) % 1;
      orbitCurve.getPointAt(u, tmpSat);
      satRef.current.position.copy(tmpSat);
      satRef.current.lookAt(0, 0, 0);
      satRef.current.rotateX(-Math.PI / 2);

      // Update swath footprint rays connecting satellite down toward the AOI
      const offsets = [
        [-0.18, 0.16],
        [0.18, 0.16],
        [0.18, -0.16],
        [-0.18, -0.16],
      ];
      const attr = beamGeo.attributes.position;
      for (let i = 0; i < 4; i += 1) {
        tmpCorner
          .copy(tmpAoiWorld)
          .add(new THREE.Vector3(offsets[i][0], offsets[i][1], 0))
          .normalize()
          .multiplyScalar(SHARED_EARTH_RADIUS * 1.018);
        attr.setXYZ(i * 2, tmpSat.x, tmpSat.y, tmpSat.z);
        attr.setXYZ(i * 2 + 1, tmpCorner.x, tmpCorner.y, tmpCorner.z);
      }
      attr.needsUpdate = true;
    }

    // Swath shifts smoothly from cool optical cyan -> warm amber radar backscatter tone
    const swathVis = smoothRange(p, 0.28, 0.44);
    beamObj.visible = swathVis > 0.02;
    beamObj.material.opacity = swathVis * (0.35 + 0.18 * Math.sin(t * 2.2));
    beamObj.material.color.lerpColors(tmpColOptical, tmpColSar, tSar);

    // Gentle AOI reticle pulse
    if (markerRingRef.current) {
      const showMarker = smoothRange(p, 0.18, 0.36);
      markerRingRef.current.visible = showMarker > 0.02;
      const pulse = (t * 0.48) % 1;
      markerRingRef.current.scale.setScalar(0.8 + pulse * 1.25);
      markerRingRef.current.material.opacity = showMarker * (1 - pulse) * 0.72;
      markerRingRef.current.material.color.lerpColors(tmpColOptical, tmpColSar, tSar);
    }

    // Camera choreography: wide full globe -> close optical pass -> oblique SAR shadow pass
    if (!exploreMode) {
      const tOpt = smoothRange(p, 0.28, 0.6);
      const tRad = smoothRange(p, 0.62, 0.94);

      const posGlobe = new THREE.Vector3(0.45, 0.35, isCompact ? 6.9 : 5.95);
      const posOpt = new THREE.Vector3(-0.35, 0.42, isCompact ? 4.95 : 4.2);
      const posSar = new THREE.Vector3(1.15, 0.28, isCompact ? 4.9 : 4.1);

      tmpCam.lerpVectors(posGlobe, posOpt, tOpt);
      tmpCam.lerp(posSar, tRad);
      camera.position.lerp(tmpCam, delta * 3.8);

      const lookGlobe = new THREE.Vector3(0, 0, 0);
      const lookOpt = tmpAoiWorld.clone().multiplyScalar(0.62);
      const lookSar = tmpAoiWorld.clone().multiplyScalar(0.58);
      tmpLook.lerpVectors(lookGlobe, lookOpt, tOpt);
      tmpLook.lerp(lookSar, tRad);
      camera.lookAt(tmpLook);
    }
  });

  return (
    <>
      <color attach="background" args={['#04060b']} />
      <ambientLight intensity={0.08} color="#90b4d8" />
      <directionalLight position={SHARED_SUN_DIR.clone().multiplyScalar(7).toArray()} intensity={2.7} color="#fff6ea" />

      <DeepSpaceEnvironment isCompact={isCompact} intensity={1.0} />

      <group ref={earthGroupRef}>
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

        {/* Subtle illustrative study-area marker */}
        <group position={aoiPose.pos} quaternion={aoiPose.q}>
          <mesh>
            <sphereGeometry args={[0.02, 10, 10]} />
            <meshBasicMaterial color="#eef6fc" depthWrite={false} />
          </mesh>
          <mesh ref={markerRingRef}>
            <ringGeometry args={[0.055, 0.072, 28]} />
            <meshBasicMaterial color="#7dd3fc" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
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

      <primitive object={orbitLine} />
      <primitive object={beamObj} />
      <SharedObservationSatellite satRef={satRef} solarTex={solarTex} />

      <ExploreControls active={exploreMode} target={[0, 0, 0]} />
      <CinematicPostFX enabled={!isCompact} bloomStrength={0.18} bloomRadius={0.4} bloomThreshold={0.82} />
    </>
  );
}
