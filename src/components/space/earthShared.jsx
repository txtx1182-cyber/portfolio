import * as THREE from 'three';

/**
 * Shared Earth constants, coordinate math, shaders, and satellite component
 * reused by BOTH EodossSequence and LissSarSequence so scale, lighting,
 * orientation, and GPU texture caches stay strictly unified.
 */
export const SHARED_EARTH_RADIUS = 1.92;
export const SHARED_SUN_DIR = new THREE.Vector3(5.6, 2.2, 3.4).normalize();

// Exact Three.js SphereGeometry equirectangular UV mapping (u = (lon + 180) / 360)
export function uvLatLonToSphere(latDeg, lonDeg, radius = SHARED_EARTH_RADIUS) {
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

// Compute North-Up yaw + slight pitch to center a lat/lon cleanly facing the camera
export function createNorthUpOrientation(latDeg, lonDeg, pitch = 0.22, yawBias = 0.14) {
  const local = uvLatLonToSphere(latDeg, lonDeg, 1).normalize();
  const yaw = -Math.atan2(local.x, local.z) + yawBias;
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'XYZ'));
}

export const sharedEarthVert = `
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

export const sharedEarthFrag = `
  uniform sampler2D uDayMap;
  uniform sampler2D uCloudMap;
  uniform sampler2D uNightMap;
  uniform vec3 uSunDir;
  uniform float uCloudShift;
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

    float isOcean = smoothstep(0.02, 0.14, dayTex.b - max(dayTex.r, dayTex.g * 0.94));
    vec2 sUv = vec2(vUv.x + uCloudShift - 0.004, vUv.y - 0.002);
    float cloudShadow = texture2D(uCloudMap, sUv).r;
    float shadowFactor = 1.0 - cloudShadow * 0.34 * smoothstep(-0.1, 0.4, ndl);

    float diff = smoothstep(-0.08, 0.85, ndl);
    float twilight = exp(-pow((ndl + 0.02) / 0.18, 2.0));
    vec3 sunCol = mix(vec3(1.0, 0.96, 0.90), vec3(1.0, 0.68, 0.44), twilight * 0.38);
    vec3 lit = dayTex * sunCol * (diff * 1.18 + 0.025) * shadowFactor;

    vec3 h = normalize(l + v);
    float spec = pow(max(dot(n, h), 0.0), 42.0) * isOcean * smoothstep(0.0, 0.3, ndl) * (1.0 - cloudShadow * 0.85);
    lit += vec3(0.88, 0.94, 1.0) * spec * 0.4;

    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.2);
    lit += vec3(0.28, 0.56, 0.94) * rim * smoothstep(-0.2, 0.6, ndl) * 0.24;

    float nightMask = smoothstep(0.08, -0.22, ndl);
    vec3 city = nightTex * vec3(1.0, 0.86, 0.62) * nightMask * (1.0 - cloudShadow * 0.62) * 1.0;

    gl_FragColor = vec4(lit + city, 1.0);
  }
`;

export const sharedAtmoVert = `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const sharedAtmoFrag = `
  uniform vec3 uSunDir;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    float ndv = clamp(dot(vNormalWorld, vViewDir), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 3.1);
    float ndl = dot(vNormalWorld, normalize(uSunDir));
    float day = smoothstep(-0.28, 0.72, ndl);
    float dusk = exp(-pow((ndl + 0.04) / 0.24, 2.0));
    vec3 col = mix(vec3(0.3, 0.65, 1.0), vec3(0.92, 0.58, 0.36), dusk * 0.45);
    gl_FragColor = vec4(col, fresnel * (0.06 + 0.68 * day + 0.16 * dusk));
  }
`;

export const sharedHaloFrag = `
  uniform vec3 uSunDir;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  void main() {
    float ndv = clamp(dot(-vNormalWorld, vViewDir), 0.0, 1.0);
    float glow = pow(ndv, 5.8);
    float sun = smoothstep(-0.25, 0.85, dot(vNormalWorld, normalize(uSunDir)));
    gl_FragColor = vec4(vec3(0.34, 0.68, 0.98), glow * (0.06 + 0.28 * sun));
  }
`;

/**
 * Detailed Earth-observation spacecraft shared across EODOSS & LISS-IV + SAR.
 */
export function SharedObservationSatellite({ satRef, solarTex, scale = 0.148 }) {
  return (
    <group ref={satRef} scale={scale}>
      <mesh>
        <cylinderGeometry args={[0.37, 0.41, 0.96, 8]} />
        <meshStandardMaterial color="#c49a50" metalness={0.86} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.52, 0]}>
        <cylinderGeometry args={[0.31, 0.36, 0.16, 8]} />
        <meshStandardMaterial color="#27303d" metalness={0.78} roughness={0.38} />
      </mesh>
      <mesh position={[0, 0.04, 0.42]}>
        <boxGeometry args={[0.42, 0.52, 0.05]} />
        <meshStandardMaterial color="#dce4ee" metalness={0.42} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.04, -0.42]}>
        <boxGeometry args={[0.38, 0.44, 0.05]} />
        <meshStandardMaterial color="#dce4ee" metalness={0.42} roughness={0.32} />
      </mesh>
      <mesh position={[-0.24, 0.64, -0.14]} rotation={[-0.45, 0, 0.3]}>
        <cylinderGeometry args={[0.055, 0.042, 0.18, 12]} />
        <meshStandardMaterial color="#1a222d" metalness={0.7} roughness={0.45} />
      </mesh>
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
      <mesh position={[-0.28, 0.62, 0.2]}>
        <sphereGeometry args={[0.038, 10, 10]} />
        <meshBasicMaterial color="#bae6fd" />
      </mesh>
    </group>
  );
}
