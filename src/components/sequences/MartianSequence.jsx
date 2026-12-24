import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { JEZERO_TRAVERSE_TARGETS } from '../../data/portfolioData';
import {
  buildMolaTerrainGeometry,
  loadMolaJezeroData,
  projectLatLonToTerrain,
} from './molaTerrain';
import CinematicPostFX from './CinematicPostFX';
import ExploreControls, { smoothRange } from './CinematicCameraRig';
import DeepSpaceEnvironment from '../space/DeepSpaceEnvironment';

const MARS_RADIUS = 1.62;
const SUN_DIR = new THREE.Vector3(4.5, 2.2, 3.0).normalize();

const marsAtmoVert = `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const marsAtmoFrag = `
  uniform vec3 uSunDir;
  uniform float uOpacity;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    float ndv = clamp(dot(vNormalWorld, vViewDir), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 3.4);
    float sun = smoothstep(-0.32, 0.72, dot(vNormalWorld, normalize(uSunDir)));
    vec3 col = mix(vec3(0.49, 0.83, 0.99), vec3(0.86, 0.62, 0.44), sun * 0.82);
    gl_FragColor = vec4(col, fresnel * (0.12 + 0.56 * sun) * uOpacity);
  }
`;

// Custom GLSL shader for REAL NASA MGS MOLA 128ppd terrain with slope shading,
// smooth anti-aliased contours, and soft horizon dust distance fade
const terrainVert = `
  varying vec3 vNormalWorld;
  varying float vElevM;
  varying float vEdgeFade;
  varying float vDist;
  uniform float uMeanElev;
  uniform float uVertScale;
  void main() {
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vElevM = uMeanElev + position.y / uVertScale;
    vec2 edge = abs(position.xz) / 2.7;
    float e = max(edge.x, edge.y);
    vEdgeFade = 1.0 - smoothstep(0.76, 1.0, e);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vDist = length(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const terrainFrag = `
  uniform vec3 uSunDir;
  uniform float uOpacity;
  uniform float uContourReveal;
  varying vec3 vNormalWorld;
  varying float vElevM;
  varying float vEdgeFade;
  varying float vDist;
  void main() {
    vec3 n = normalize(vNormalWorld);
    float diff = clamp(dot(n, normalize(uSunDir)), 0.0, 1.0);
    float light = 0.2 + 0.9 * pow(diff, 0.88);

    // Slope-aware Martian geology: steep crater scarps expose darker basaltic rock
    float slope = 1.0 - clamp(n.y, 0.0, 1.0);
    float rockMask = smoothstep(0.14, 0.46, slope);

    // Hypsometric Martian elevation ramp (-2907m floor -> -1402m western rim)
    float h = clamp((vElevM + 2907.0) / 1505.0, 0.0, 1.0);
    vec3 lowCol = vec3(0.24, 0.16, 0.13);
    vec3 midCol = vec3(0.58, 0.35, 0.23);
    vec3 highCol = vec3(0.79, 0.56, 0.41);
    vec3 baseCol = h < 0.5
      ? mix(lowCol, midCol, h * 2.0)
      : mix(midCol, highCol, (h - 0.5) * 2.0);

    vec3 basalt = vec3(0.22, 0.14, 0.12);
    baseCol = mix(baseCol, basalt, rockMask * 0.46);

    vec3 col = baseCol * light;

    // Anti-aliased elevation contour lines (minor 90m & major 270m index)
    float minorWave = abs(fract(vElevM / 90.0 - 0.5) - 0.5) / max(fwidth(vElevM / 90.0), 0.001);
    float majorWave = abs(fract(vElevM / 270.0 - 0.5) - 0.5) / max(fwidth(vElevM / 270.0), 0.001);
    float minorLine = 1.0 - smoothstep(0.45, 1.35, minorWave);
    float majorLine = 1.0 - smoothstep(0.55, 1.65, majorWave);

    vec3 contourCol = vec3(0.49, 0.83, 0.99);
    float contourAmt = (minorLine * 0.25 + majorLine * 0.62) * uContourReveal;
    col = mix(col, contourCol, clamp(contourAmt, 0.0, 0.72));

    // Subtle Martian horizon dust haze blending smoothly into space black
    float haze = smoothstep(5.0, 10.5, vDist);
    col = mix(col, vec3(0.06, 0.045, 0.042), haze * 0.65);

    gl_FragColor = vec4(col, uOpacity * vEdgeFade);
  }
`;

export default function MartianSequence({ progressRef, isCompact = false, exploreMode = false }) {
  const { camera } = useThree();
  const globeGroupRef = useRef(null);
  const globeMatRef = useRef(null);
  const terrainGroupRef = useRef(null);
  const pinGroupRef = useRef(null);
  const smoothedP = useRef(0);

  const [molaBundle, setMolaBundle] = useState(null);

  const marsMap = useLoader(THREE.TextureLoader, '/textures/2k_mars.jpg');
  useMemo(() => {
    marsMap.colorSpace = THREE.SRGBColorSpace;
    marsMap.wrapS = THREE.RepeatWrapping;
    marsMap.anisotropy = 4;
  }, [marsMap]);

  const atmoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: SUN_DIR.clone() },
          uOpacity: { value: 1 },
        },
        vertexShader: marsAtmoVert,
        fragmentShader: marsAtmoFrag,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    let active = true;
    loadMolaJezeroData()
      .then((mola) => {
        if (!active) return;
        const { geometry, meanElevationM } = buildMolaTerrainGeometry(mola);
        const targetPts = JEZERO_TRAVERSE_TARGETS.map((t) => ({
          ...t,
          pos: projectLatLonToTerrain(mola, meanElevationM, t.lat, t.lng, 0.032),
          tip: projectLatLonToTerrain(mola, meanElevationM, t.lat, t.lng, 0.2),
        }));
        const routeCurve = new THREE.CatmullRomCurve3(targetPts.map((t) => t.pos));
        const routeGeo = new THREE.BufferGeometry().setFromPoints(routeCurve.getPoints(120));
        const routeMat = new THREE.LineBasicMaterial({
          color: '#7dd3fc',
          transparent: true,
          opacity: 0,
        });
        const routeLine = new THREE.Line(routeGeo, routeMat);

        const pinStems = targetPts.map((t) => {
          const g = new THREE.BufferGeometry().setFromPoints([t.pos, t.tip]);
          const m = new THREE.LineBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0 });
          return new THREE.Line(g, m);
        });

        setMolaBundle({ geometry, meanElevationM, targetPts, routeLine, pinStems });
      })
      .catch(() => {
        // Keep globe view gracefully if DEM fails
      });
    return () => {
      active = false;
    };
  }, []);

  const terrainMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: new THREE.Vector3(4.2, 2.0, -1.9).normalize() },
          uOpacity: { value: 0 },
          uContourReveal: { value: 0 },
          uMeanElev: { value: -2154.5 },
          uVertScale: { value: 0.00085 },
        },
        vertexShader: terrainVert,
        fragmentShader: terrainFrag,
        transparent: true,
      }),
    []
  );

  useEffect(() => {
    if (molaBundle) {
      terrainMat.uniforms.uMeanElev.value = molaBundle.meanElevationM;
    }
  }, [molaBundle, terrainMat]);

  useEffect(() => {
    return () => {
      atmoMat.dispose();
      terrainMat.dispose();
      if (molaBundle) {
        molaBundle.geometry.dispose();
        molaBundle.routeLine.geometry.dispose();
        molaBundle.routeLine.material.dispose();
        molaBundle.pinStems.forEach((s) => {
          s.geometry.dispose();
          s.material.dispose();
        });
      }
    };
  }, [atmoMat, terrainMat, molaBundle]);

  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpLook = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    smoothedP.current = THREE.MathUtils.lerp(smoothedP.current, progressRef.current, delta * 3.8);
    const p = smoothedP.current;

    const fadeTerrain = molaBundle ? smoothRange(p, 0.24, 0.48) : 0;
    const contourReveal = smoothRange(p, 0.52, 0.78);
    const routeReveal = smoothRange(p, 0.6, 0.86);

    if (globeGroupRef.current) {
      globeGroupRef.current.rotation.y += delta * 0.05;
      globeGroupRef.current.visible = fadeTerrain < 0.99;
      globeGroupRef.current.scale.setScalar(1 + fadeTerrain * 0.35);
    }
    if (globeMatRef.current) {
      globeMatRef.current.opacity = 1 - fadeTerrain;
    }
    atmoMat.uniforms.uOpacity.value = 1 - fadeTerrain;

    terrainMat.uniforms.uOpacity.value = fadeTerrain;
    terrainMat.uniforms.uContourReveal.value = contourReveal;

    if (terrainGroupRef.current) {
      terrainGroupRef.current.visible = fadeTerrain > 0.01;
    }

    if (molaBundle) {
      molaBundle.routeLine.material.opacity = routeReveal * 0.95;
      // Progressive route draw-on from T1 -> T9
      const totalPts = 121;
      const drawCount = Math.max(2, Math.floor(routeReveal * totalPts));
      molaBundle.routeLine.geometry.setDrawRange(0, drawCount);
      molaBundle.pinStems.forEach((s, i) => {
        const pinFade = smoothRange(routeReveal, i * 0.06, i * 0.06 + 0.32);
        s.material.opacity = pinFade * 0.65;
      });
    }
    if (pinGroupRef.current) {
      pinGroupRef.current.children.forEach((ch, i) => {
        const pinFade = smoothRange(routeReveal, i * 0.06, i * 0.06 + 0.32);
        if (ch.material) ch.material.opacity = pinFade * 0.95;
      });
    }

    if (!exploreMode) {
      const camApproach = new THREE.Vector3(0.45, 0.28, isCompact ? 5.9 : 5.05);
      const camFly = new THREE.Vector3(1.85, 1.48, isCompact ? 4.3 : 3.55);
      const camMap = new THREE.Vector3(-0.72, isCompact ? 4.35 : 3.35, isCompact ? 4.1 : 3.15);

      const tFly = smoothRange(p, 0.14, 0.56);
      const tMap = smoothRange(p, 0.56, 0.92);

      tmpPos.lerpVectors(camApproach, camFly, tFly);
      tmpPos.lerp(camMap, tMap);
      camera.position.lerp(tmpPos, delta * 4.2);

      const look1 = new THREE.Vector3(0.2, 0.05, 0);
      const look2 = new THREE.Vector3(-0.55, -0.05, -0.22);
      const look3 = new THREE.Vector3(-0.5, -0.08, -0.08);
      tmpLook.lerpVectors(look1, look2, tFly);
      tmpLook.lerp(look3, tMap);
      camera.lookAt(tmpLook);
    }
  });

  return (
    <>
      <color attach="background" args={['#04060b']} />
      <ambientLight intensity={0.08} color="#9db8d8" />
      <directionalLight position={SUN_DIR.clone().multiplyScalar(6).toArray()} intensity={2.7} color="#fff2e2" />

      <DeepSpaceEnvironment isCompact={isCompact} intensity={1.02} />

      {/* Real 2K Mars Globe with atmospheric limb scatter */}
      <group ref={globeGroupRef} rotation={[0.1, -1.85, 0.44]}>
        <mesh>
          <sphereGeometry args={[MARS_RADIUS, isCompact ? 48 : 72, isCompact ? 48 : 72]} />
          <meshStandardMaterial
            ref={globeMatRef}
            map={marsMap}
            roughness={0.96}
            metalness={0.0}
            transparent
            opacity={1}
          />
        </mesh>
        <mesh scale={1.028} material={atmoMat}>
          <sphereGeometry args={[MARS_RADIUS, 48, 48]} />
        </mesh>
      </group>

      {/* REAL NASA MGS MOLA 128ppd Jezero Crater 3D Elevation Mesh */}
      {molaBundle && (
        <group ref={terrainGroupRef} position={[0, -0.1, 0]}>
          <mesh geometry={molaBundle.geometry} material={terrainMat} />
          <primitive object={molaBundle.routeLine} />
          {molaBundle.pinStems.map((stem, i) => (
            <primitive key={JEZERO_TRAVERSE_TARGETS[i].id} object={stem} />
          ))}
          <group ref={pinGroupRef}>
            {molaBundle.targetPts.map((pt) => (
              <mesh key={pt.id} position={pt.tip}>
                <sphereGeometry args={[0.022, 12, 12]} />
                <meshBasicMaterial
                  color={pt.id === 'T1' || pt.id === 'T7' ? '#7dd3fc' : '#f1f5f9'}
                  transparent
                  opacity={0}
                />
              </mesh>
            ))}
          </group>
        </group>
      )}

      <ExploreControls active={exploreMode} target={[-0.35, 0, -0.1]} />
      <CinematicPostFX enabled={!isCompact} bloomStrength={0.18} bloomRadius={0.4} bloomThreshold={0.82} />
    </>
  );
}
