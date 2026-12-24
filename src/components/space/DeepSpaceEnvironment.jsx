import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';

// Deterministic PRNG for reproducible astronomical star distribution
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Realistic blackbody-inspired stellar spectral classes (O/B, A/F, G/K, M)
function pickStarColor(r) {
  if (r < 0.16) return [0.72, 0.84, 1.0]; // O/B blue-white
  if (r < 0.56) return [0.95, 0.97, 1.0]; // A/F crisp white
  if (r < 0.86) return [1.0, 0.92, 0.78]; // G/K warm cream-gold
  return [0.98, 0.74, 0.58]; // M pale reddish-amber
}

// Soft Milky Way sky dome shader (keeps deep space rich, dark & natural — never wallpaper-bright)
const milkyVert = `
  varying vec2 vUv;
  varying vec3 vDir;
  void main() {
    vUv = uv;
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const milkyFrag = `
  uniform sampler2D uMap;
  uniform float uIntensity;
  varying vec2 vUv;
  varying vec3 vDir;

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
      mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  void main() {
    vec3 tex = texture2D(uMap, vUv).rgb;
    // Slight contrast curve so dark dust rifts stay crisp while galactic band breathes
    vec3 milky = pow(max(tex, vec3(0.0)), vec3(1.12)) * uIntensity;

    // Subtle deep-space interstellar nebula haze (cool slate-blue & whisper-warm dust)
    float band = exp(-pow(vDir.y * 2.8, 2.0));
    float wisp = noise(vDir * 4.5 + vec3(1.2, 0.4, -0.8)) * 0.65 + noise(vDir * 9.0) * 0.35;
    float dustMask = band * smoothstep(0.36, 0.82, wisp);
    vec3 haze = mix(vec3(0.022, 0.04, 0.072), vec3(0.056, 0.042, 0.036), noise(vDir * 3.0)) * dustMask * 0.9;

    // Deep astronomical background floor (never flat pure #000)
    vec3 base = vec3(0.008, 0.012, 0.024);
    gl_FragColor = vec4(base + milky + haze, 1.0);
  }
`;

// Custom Airy-disk star shader with size attenuation, magnitude brightness, and gentle twinkle
const starVert = `
  attribute float aSize;
  attribute float aPhase;
  attribute float aBright;
  varying vec3 vColor;
  varying float vBright;
  varying float vPhase;
  uniform float uPixelRatio;
  uniform float uTime;

  void main() {
    vColor = color;
    vPhase = aPhase;
    float twinkle = 0.88 + 0.12 * sin(uTime * (0.7 + fract(aPhase) * 1.1) + aPhase * 6.2831);
    vBright = aBright * twinkle;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float atten = 180.0 / max(1.0, -mvPos.z);
    gl_PointSize = clamp(aSize * atten * uPixelRatio, 1.0, 7.5);
  }
`;

const starFrag = `
  varying vec3 vColor;
  varying float vBright;

  void main() {
    vec2 d = gl_PointCoord - vec2(0.5);
    float dist = length(d) * 2.0;
    if (dist > 1.0) discard;
    // Crisp hot pinpoint core + soft optical Airy falloff
    float core = exp(-dist * dist * 6.5);
    float halo = exp(-dist * dist * 2.2) * 0.28;
    float alpha = (core + halo) * vBright;
    gl_FragColor = vec4(vColor * (1.0 + core * 0.35), alpha);
  }
`;

function buildStarLayer(count, minR, maxR, baseSize, maxBright, seed, galacticBias = 0.35) {
  const rng = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const brights = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    const u = rng();
    const theta = u * Math.PI * 2;
    // Concentrate a realistic subset gently along the galactic band (y near 0)
    let y;
    if (rng() < galacticBias) {
      y = (rng() + rng() - 1.0) * 0.34;
    } else {
      y = rng() * 2 - 1;
    }
    const s = Math.sqrt(Math.max(0, 1 - y * y));
    const r = minR + rng() * (maxR - minR);

    positions[i * 3] = r * s * Math.cos(theta);
    positions[i * 3 + 1] = r * y;
    positions[i * 3 + 2] = r * s * Math.sin(theta);

    const [cr, cg, cb] = pickStarColor(rng());
    colors[i * 3] = cr;
    colors[i * 3 + 1] = cg;
    colors[i * 3 + 2] = cb;

    // Power-law magnitude distribution: many faint pinpoints, rare bright giants
    const mag = Math.pow(rng(), 2.8);
    sizes[i] = baseSize * (0.45 + mag * 1.9);
    brights[i] = (0.28 + mag * 0.72) * maxBright;
    phases[i] = rng() * 10.0;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aBright', new THREE.BufferAttribute(brights, 1));
  return geo;
}

/**
 * Shared deep-space environment:
 * - Tilted Milky Way sky sphere (CC BY 4.0 Solar System Scope 2K map)
 * - Subtle interstellar nebula dust haze
 * - Two-layer parallax temperature-varied starfield (thousands of stars on desktop,
 *   scaled gracefully on mobile) with natural magnitude distribution & soft twinkle.
 */
export default function DeepSpaceEnvironment({
  isCompact = false,
  intensity = 1.05,
  rotationOffset = [0.48, -0.35, -0.36],
  drift = true,
}) {
  const groupRef = useRef(null);
  const milkyTex = useLoader(THREE.TextureLoader, '/textures/2k_stars_milky_way.jpg');

  useMemo(() => {
    milkyTex.colorSpace = THREE.SRGBColorSpace;
    milkyTex.anisotropy = 2;
  }, [milkyTex]);

  const milkyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: milkyTex },
          uIntensity: { value: intensity },
        },
        vertexShader: milkyVert,
        fragmentShader: milkyFrag,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [milkyTex, intensity]
  );

  const farStarsGeo = useMemo(
    () => buildStarLayer(isCompact ? 950 : 2400, 32, 46, 0.28, 0.96, 104729, 0.44),
    [isCompact]
  );

  const nearStarsGeo = useMemo(
    () => buildStarLayer(isCompact ? 340 : 820, 18, 31, 0.42, 1.25, 224737, 0.28),
    [isCompact]
  );

  const farStarsMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, isCompact ? 1.25 : 1.75) },
        },
        vertexShader: starVert,
        fragmentShader: starFrag,
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [isCompact]
  );

  const nearStarsMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, isCompact ? 1.25 : 1.75) },
        },
        vertexShader: starVert,
        fragmentShader: starFrag,
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [isCompact]
  );

  useEffect(() => {
    return () => {
      milkyMat.dispose();
      farStarsGeo.dispose();
      nearStarsGeo.dispose();
      farStarsMat.dispose();
      nearStarsMat.dispose();
    };
  }, [milkyMat, farStarsGeo, nearStarsGeo, farStarsMat, nearStarsMat]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    farStarsMat.uniforms.uTime.value += delta;
    nearStarsMat.uniforms.uTime.value += delta;
    if (groupRef.current && drift) {
      groupRef.current.rotation.y += delta * 0.0022;
    }
  });

  return (
    <group ref={groupRef} rotation={rotationOffset}>
      {/* Distant Milky Way galactic band + interstellar dust haze */}
      <mesh material={milkyMat}>
        <sphereGeometry args={[52, 48, 32]} />
      </mesh>

      {/* Far background star layer */}
      <points geometry={farStarsGeo} material={farStarsMat} frustumCulled={false} />

      {/* Closer brighter parallax star layer */}
      <points geometry={nearStarsGeo} material={nearStarsMat} frustumCulled={false} />
    </group>
  );
}
