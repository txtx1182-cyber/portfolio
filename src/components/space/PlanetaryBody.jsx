import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';

const DEFAULT_SUN = new THREE.Vector3(5.6, 2.1, 3.4).normalize();

// ==========================================================================
// Shared Fresnel Atmospheric Limb Shaders
// ==========================================================================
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
  uniform vec3 uDayCol;
  uniform vec3 uDuskCol;
  uniform float uPower;
  uniform float uStrength;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    float ndv = clamp(dot(vNormalWorld, vViewDir), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, uPower);
    float ndl = dot(vNormalWorld, normalize(uSunDir));
    float day = smoothstep(-0.28, 0.72, ndl);
    float dusk = exp(-pow((ndl + 0.04) / 0.22, 2.0));
    vec3 col = mix(uDayCol, uDuskCol, dusk * 0.48);
    float alpha = fresnel * (0.06 + uStrength * day + 0.16 * dusk);
    gl_FragColor = vec4(col, alpha);
  }
`;

const haloFrag = `
  uniform vec3 uSunDir;
  uniform vec3 uCol;
  uniform float uStrength;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    float ndv = clamp(dot(-vNormalWorld, vViewDir), 0.0, 1.0);
    float glow = pow(ndv, 6.0);
    float sun = smoothstep(-0.3, 0.85, dot(vNormalWorld, normalize(uSunDir)));
    gl_FragColor = vec4(uCol, glow * uStrength * (0.18 + 0.82 * sun));
  }
`;

// ==========================================================================
// 1. EARTH — Real 2K Day + Ocean Specular + Cloud Shadow + Real 2K Night Lights
// ==========================================================================
const earthVert = `
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const earthFrag = `
  uniform sampler2D uDayMap;
  uniform sampler2D uCloudMap;
  uniform sampler2D uNightMap;
  uniform vec3 uSunDir;
  uniform float uCloudOffset;
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 l = normalize(uSunDir);
    vec3 v = normalize(vViewDir);
    float ndl = dot(n, l);

    vec3 dayTex = texture2D(uDayMap, vUv).rgb;
    vec3 nightTex = texture2D(uNightMap, vUv).rgb;

    // Derive physical ocean mask from blue channel dominance on real NASA albedo
    float isOcean = smoothstep(0.02, 0.14, dayTex.b - max(dayTex.r, dayTex.g * 0.94));

    // Soft natural cloud shadow projected onto ocean & land
    vec2 shadowUv = vec2(vUv.x + uCloudOffset - 0.004, vUv.y - 0.002);
    float cloudShadow = texture2D(uCloudMap, shadowUv).r;
    float shadowFactor = 1.0 - cloudShadow * 0.34 * smoothstep(-0.1, 0.4, ndl);

    // Physically plausible diffuse terminator with subtle warm twilight scatter
    float diff = smoothstep(-0.08, 0.85, ndl);
    float twilight = exp(-pow((ndl + 0.02) / 0.18, 2.0));
    vec3 sunCol = mix(vec3(1.0, 0.96, 0.90), vec3(1.0, 0.68, 0.44), twilight * 0.38);
    vec3 lit = dayTex * sunCol * (diff * 1.18 + 0.025) * shadowFactor;

    // Subtle ocean-only specular sun glint (land stays 100% matte!)
    vec3 h = normalize(l + v);
    float spec = pow(max(dot(n, h), 0.0), 42.0) * isOcean * smoothstep(0.0, 0.3, ndl) * (1.0 - cloudShadow * 0.85);
    lit += vec3(0.88, 0.94, 1.0) * spec * 0.42;

    // Crisp Rayleigh atmospheric veil near horizon edge on day side
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.2);
    lit += vec3(0.28, 0.56, 0.94) * rim * smoothstep(-0.2, 0.6, ndl) * 0.24;

    // Real 2K night-side city lights strictly masked on dark hemisphere & dimmed under clouds
    float nightMask = smoothstep(0.08, -0.22, ndl);
    vec3 city = nightTex * vec3(1.0, 0.86, 0.62) * nightMask * (1.0 - cloudShadow * 0.6) * 0.95;

    gl_FragColor = vec4(lit + city, 1.0);
  }
`;

export function PhotorealisticEarth({
  radius = 1.65,
  sunDir = DEFAULT_SUN,
  segments = 72,
  rotateSpeed = 0.032,
  showClouds = true,
  children,
}) {
  const earthRef = useRef(null);
  const cloudRef = useRef(null);
  const cloudOffsetRef = useRef(0);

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

  const earthMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uDayMap: { value: dayMap },
          uCloudMap: { value: cloudMap },
          uNightMap: { value: nightMap },
          uSunDir: { value: sunDir.clone() },
          uCloudOffset: { value: 0 },
        },
        vertexShader: earthVert,
        fragmentShader: earthFrag,
      }),
    [dayMap, cloudMap, nightMap, sunDir]
  );

  const atmoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: sunDir.clone() },
          uDayCol: { value: new THREE.Color('#4ca6ff') },
          uDuskCol: { value: new THREE.Color('#ee945a') },
          uPower: { value: 3.1 },
          uStrength: { value: 0.68 },
        },
        vertexShader: atmoVert,
        fragmentShader: atmoFrag,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [sunDir]
  );

  const haloMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: sunDir.clone() },
          uCol: { value: new THREE.Color('#57a6f7') },
          uStrength: { value: 0.3 },
        },
        vertexShader: atmoVert,
        fragmentShader: haloFrag,
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [sunDir]
  );

  useEffect(() => {
    return () => {
      earthMat.dispose();
      atmoMat.dispose();
      haloMat.dispose();
    };
  }, [earthMat, atmoMat, haloMat]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (earthRef.current && rotateSpeed !== 0) {
      earthRef.current.rotation.y += delta * rotateSpeed;
    }
    if (cloudRef.current) {
      const dr = delta * 0.0085;
      cloudRef.current.rotation.y += dr;
      cloudOffsetRef.current = (cloudOffsetRef.current + dr / (Math.PI * 2)) % 1;
      earthMat.uniforms.uCloudOffset.value = cloudOffsetRef.current;
    }
  });

  return (
    <group rotation={[0.08, -1.7, (23.4 * Math.PI) / 180]}>
      <group ref={earthRef}>
        <mesh material={earthMat}>
          <sphereGeometry args={[radius, segments, segments]} />
        </mesh>

        {showClouds && (
          <mesh ref={cloudRef} scale={1.011}>
            <sphereGeometry args={[radius, Math.max(40, segments - 12), Math.max(40, segments - 12)]} />
            <meshStandardMaterial
              map={cloudMap}
              alphaMap={cloudMap}
              transparent
              opacity={0.82}
              roughness={0.94}
              metalness={0.0}
              depthWrite={false}
            />
          </mesh>
        )}
        {children}
      </group>

      <mesh scale={1.028} material={atmoMat}>
        <sphereGeometry args={[radius, 48, 48]} />
      </mesh>
      <mesh scale={1.13} material={haloMat}>
        <sphereGeometry args={[radius, 40, 40]} />
      </mesh>
    </group>
  );
}

// ==========================================================================
// 2. MARS — Real 2K Viking/MGS Texture + Ultra-Matte Dusty Regolith + Haze
// ==========================================================================
const marsFrag = `
  uniform sampler2D uMap;
  uniform vec3 uSunDir;
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 l = normalize(uSunDir);
    vec3 v = normalize(vViewDir);
    float ndl = dot(n, l);

    vec3 tex = texture2D(uMap, vUv).rgb;
    // Oren-Nayar-inspired dusty matte response (zero glossy plastic highlight!)
    float diff = smoothstep(-0.08, 0.92, ndl);
    diff = pow(diff, 0.88);
    float twilight = exp(-pow((ndl + 0.03) / 0.2, 2.0));
    vec3 sunCol = mix(vec3(1.0, 0.93, 0.85), vec3(0.95, 0.62, 0.42), twilight * 0.35);

    vec3 col = tex * sunCol * (diff * 1.12 + 0.02);

    // Subtle dusty CO2 atmospheric veil near sunlit limb
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.4);
    col += vec3(0.84, 0.56, 0.4) * rim * smoothstep(-0.22, 0.65, ndl) * 0.28;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function PhotorealisticMars({
  radius = 1.48,
  sunDir = DEFAULT_SUN,
  segments = 72,
  rotateSpeed = 0.04,
  opacity = 1,
  children,
}) {
  const marsRef = useRef(null);
  const marsMap = useLoader(THREE.TextureLoader, '/textures/2k_mars.jpg');

  useMemo(() => {
    marsMap.colorSpace = THREE.SRGBColorSpace;
    marsMap.wrapS = THREE.RepeatWrapping;
    marsMap.anisotropy = 4;
  }, [marsMap]);

  const marsMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: marsMap },
          uSunDir: { value: sunDir.clone() },
        },
        vertexShader: earthVert,
        fragmentShader: marsFrag,
        transparent: opacity < 1,
      }),
    [marsMap, sunDir, opacity]
  );

  const atmoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: sunDir.clone() },
          uDayCol: { value: new THREE.Color('#d99164') },
          uDuskCol: { value: new THREE.Color('#6caad1') },
          uPower: { value: 3.5 },
          uStrength: { value: 0.48 },
        },
        vertexShader: atmoVert,
        fragmentShader: atmoFrag,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [sunDir]
  );

  const haloMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: sunDir.clone() },
          uCol: { value: new THREE.Color('#c9855c') },
          uStrength: { value: 0.2 },
        },
        vertexShader: atmoVert,
        fragmentShader: haloFrag,
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [sunDir]
  );

  useEffect(() => {
    return () => {
      marsMat.dispose();
      atmoMat.dispose();
      haloMat.dispose();
    };
  }, [marsMat, atmoMat, haloMat]);

  useFrame((_, rawDelta) => {
    if (marsRef.current && rotateSpeed !== 0) {
      marsRef.current.rotation.y += Math.min(rawDelta, 0.05) * rotateSpeed;
    }
  });

  return (
    <group rotation={[0.08, -1.9, (25.19 * Math.PI) / 180]}>
      <group ref={marsRef}>
        <mesh material={marsMat}>
          <sphereGeometry args={[radius, segments, segments]} />
        </mesh>
        {children}
      </group>
      <mesh scale={1.022} material={atmoMat}>
        <sphereGeometry args={[radius, 48, 48]} />
      </mesh>
      <mesh scale={1.11} material={haloMat}>
        <sphereGeometry args={[radius, 40, 40]} />
      </mesh>
    </group>
  );
}

// ==========================================================================
// 3. JUPITER — Real 2K Bands & Great Red Spot + Oblate Bulge + Matte Gas Limb
// ==========================================================================
const gasFrag = `
  uniform sampler2D uMap;
  uniform vec3 uSunDir;
  uniform vec3 uHazeCol;
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 l = normalize(uSunDir);
    vec3 v = normalize(vViewDir);
    float ndl = dot(n, l);
    float ndv = max(dot(n, v), 0.0);

    vec3 tex = texture2D(uMap, vUv).rgb;
    float diff = smoothstep(-0.08, 0.88, ndl);
    // Gas giant atmospheric limb darkening (real Juno/Cassini look — ZERO glossy finish!)
    float limbDark = pow(ndv, 0.28);
    vec3 col = tex * (diff * 1.12 + 0.025) * (0.48 + 0.52 * limbDark);

    // Subtle soft atmospheric band rim
    float rim = pow(1.0 - ndv, 4.0) * smoothstep(-0.15, 0.6, ndl);
    col += uHazeCol * rim * 0.2;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function PhotorealisticJupiter({
  radius = 1.56,
  sunDir = DEFAULT_SUN,
  segments = 72,
  rotateSpeed = 0.055,
}) {
  const ref = useRef(null);
  const jupMap = useLoader(THREE.TextureLoader, '/textures/2k_jupiter.jpg');

  useMemo(() => {
    jupMap.colorSpace = THREE.SRGBColorSpace;
    jupMap.wrapS = THREE.RepeatWrapping;
    jupMap.anisotropy = 4;
  }, [jupMap]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: jupMap },
          uSunDir: { value: sunDir.clone() },
          uHazeCol: { value: new THREE.Color('#dfc6a2') },
        },
        vertexShader: earthVert,
        fragmentShader: gasFrag,
      }),
    [jupMap, sunDir]
  );

  useEffect(() => () => mat.dispose(), [mat]);

  useFrame((_, rawDelta) => {
    if (ref.current) ref.current.rotation.y += Math.min(rawDelta, 0.05) * rotateSpeed;
  });

  return (
    <group rotation={[0.06, -0.45, (3.13 * Math.PI) / 180]} scale={[1, 0.935, 1]}>
      <mesh ref={ref} material={mat}>
        <sphereGeometry args={[radius, segments, segments]} />
      </mesh>
    </group>
  );
}

// ==========================================================================
// 4. SATURN — Real 2K Texture + Radial Transparent Rings + Planet Shadow!
// ==========================================================================
const ringVert = `
  varying vec3 vWorldPos;
  varying float vRadialU;
  uniform float uInnerR;
  uniform float uOuterR;
  void main() {
    float r = length(position.xy);
    vRadialU = clamp((r - uInnerR) / (uOuterR - uInnerR), 0.0, 1.0);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const ringFrag = `
  uniform sampler2D uRingMap;
  uniform vec3 uSunDir;
  uniform vec3 uPlanetCenter;
  uniform float uPlanetR;
  varying vec3 vWorldPos;
  varying float vRadialU;

  void main() {
    vec4 tex = texture2D(uRingMap, vec2(vRadialU, 0.5));
    if (tex.a < 0.02) discard;

    // Analytic ray-sphere intersection: Saturn casts a crisp softly feathered shadow across its rings!
    vec3 oc = vWorldPos - uPlanetCenter;
    vec3 l = normalize(uSunDir);
    float proj = dot(oc, l);
    float shadow = 1.0;
    if (proj < 0.0) {
      vec3 perp = oc - l * proj;
      float d = length(perp);
      shadow = smoothstep(uPlanetR * 0.94, uPlanetR * 1.05, d);
    }

    vec3 col = tex.rgb * vec3(1.04, 0.97, 0.86) * (0.08 + 0.92 * shadow);
    gl_FragColor = vec4(col, tex.a * 0.92);
  }
`;

export function PhotorealisticSaturn({
  radius = 1.08,
  sunDir = DEFAULT_SUN,
  segments = 64,
  rotateSpeed = 0.04,
}) {
  const ref = useRef(null);
  const [satMap, ringMap] = useLoader(THREE.TextureLoader, [
    '/textures/2k_saturn.jpg',
    '/textures/2k_saturn_ring_alpha.png',
  ]);

  useMemo(() => {
    satMap.colorSpace = THREE.SRGBColorSpace;
    satMap.wrapS = THREE.RepeatWrapping;
    satMap.anisotropy = 4;
    ringMap.colorSpace = THREE.SRGBColorSpace;
    ringMap.anisotropy = 4;
  }, [satMap, ringMap]);

  const innerR = radius * 1.24;
  const outerR = radius * 2.38;

  const satMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: satMap },
          uSunDir: { value: sunDir.clone() },
          uHazeCol: { value: new THREE.Color('#e6d3ad') },
        },
        vertexShader: earthVert,
        fragmentShader: gasFrag,
      }),
    [satMap, sunDir]
  );

  const ringMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uRingMap: { value: ringMap },
          uSunDir: { value: sunDir.clone() },
          uPlanetCenter: { value: new THREE.Vector3(0, 0, 0) },
          uPlanetR: { value: radius * 0.98 },
          uInnerR: { value: innerR },
          uOuterR: { value: outerR },
        },
        vertexShader: ringVert,
        fragmentShader: ringFrag,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [ringMap, sunDir, radius, innerR, outerR]
  );

  useEffect(() => {
    return () => {
      satMat.dispose();
      ringMat.dispose();
    };
  }, [satMat, ringMat]);

  useFrame((_, rawDelta) => {
    if (ref.current) ref.current.rotation.y += Math.min(rawDelta, 0.05) * rotateSpeed;
  });

  return (
    <group rotation={[0.24, 0.35, (26.7 * Math.PI) / 180]}>
      <mesh ref={ref} scale={[1, 0.902, 1]} material={satMat}>
        <sphereGeometry args={[radius, segments, segments]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ringMat}>
        <ringGeometry args={[innerR, outerR, 128, 1]} />
      </mesh>
    </group>
  );
}
