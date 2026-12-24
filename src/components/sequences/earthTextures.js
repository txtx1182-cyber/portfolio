/**
 * High-craft procedural equirectangular Earth textures (albedo, roughness, cloud+cyclone layer)
 * plus a crisp solar-panel cell texture for the orbiting observation satellite.
 *
 * Uses domain-warped 3D spherical fBM noise for natural jagged coastlines,
 * subtle continental relief, broad ocean glint, and turbulent swirling cyclone arms.
 * Treated strictly as an illustrative Earth visualization.
 */
import * as THREE from 'three';

const earthCache = new Map();
let solarTexCache = null;

function hash3(ix, iy, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function fade(t) {
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min = 0, max = 1) {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function noise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);

  const x00 = lerp(hash3(ix, iy, iz), hash3(ix + 1, iy, iz), fx);
  const x10 = lerp(hash3(ix, iy + 1, iz), hash3(ix + 1, iy + 1, iz), fx);
  const x01 = lerp(hash3(ix, iy, iz + 1), hash3(ix + 1, iy, iz + 1), fx);
  const x11 = lerp(hash3(ix, iy + 1, iz + 1), hash3(ix + 1, iy + 1, iz + 1), fx);
  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz);
}

function fbm3(x, y, z, octaves = 5) {
  let v = 0;
  let a = 0.5;
  let f = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    v += a * noise3(x * f, y * f, z * f);
    norm += a;
    f *= 2.08;
    a *= 0.5;
  }
  return v / norm;
}

function latLonToUnit(latDeg, lonDeg) {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const c = Math.cos(lat);
  return [c * Math.cos(lon), Math.sin(lat), c * Math.sin(lon)];
}

// Broad continental masses sculpted around the Indian Ocean basin
const LAND_BLOBS = [
  { lat: 52, lon: 62, rx: 56, ry: 24, w: 0.92 },
  { lat: 46, lon: 112, rx: 42, ry: 20, w: 0.88 },
  { lat: 38, lon: 88, rx: 32, ry: 18, w: 0.92 },
  { lat: 30, lon: 78, rx: 14, ry: 12, w: 0.9 },
  { lat: 18, lon: 77, rx: 7.5, ry: 11, w: 0.95 },
  { lat: 12, lon: 77.5, rx: 4.5, ry: 5.5, w: 0.86 },
  { lat: 24, lon: 48, rx: 15, ry: 11, w: 0.9 },
  { lat: 36, lon: 34, rx: 16, ry: 11, w: 0.82 },
  { lat: 20, lon: 100, rx: 11, ry: 12, w: 0.82 },
  { lat: 10, lon: 104, rx: 5, ry: 7, w: 0.72 },
  { lat: -2, lon: 114, rx: 11, ry: 5, w: 0.68 },
  { lat: 13, lon: 122, rx: 4.5, ry: 6.5, w: 0.65 },
  { lat: 12, lon: 22, rx: 28, ry: 20, w: 0.92 },
  { lat: -10, lon: 28, rx: 16, ry: 18, w: 0.88 },
  { lat: -25, lon: 24, rx: 10, ry: 10, w: 0.84 },
  { lat: -19, lon: 47, rx: 3.5, ry: 7.5, w: 0.74 },
  { lat: -25, lon: 134, rx: 20, ry: 13, w: 0.92 },
  { lat: 52, lon: 12, rx: 22, ry: 12, w: 0.86 },
  { lat: 46, lon: -102, rx: 34, ry: 22, w: 0.88 },
  { lat: -14, lon: -58, rx: 20, ry: 24, w: 0.88 },
];

export const CYCLONE_CENTER = { lat: 15.5, lon: 88.5 };

export function getEarthTextures(width = 1024, height = 512) {
  const key = `${width}x${height}`;
  if (earthCache.has(key)) return earthCache.get(key);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const aCtx = albedoCanvas.getContext('2d');
  const aImg = aCtx.createImageData(width, height);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(width, height);

  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = width;
  cloudCanvas.height = height;
  const cCtx = cloudCanvas.getContext('2d');
  const cImg = cCtx.createImageData(width, height);

  const cityCanvas = document.createElement('canvas');
  cityCanvas.width = width;
  cityCanvas.height = height;
  const ctCtx = cityCanvas.getContext('2d');
  const ctImg = ctCtx.createImageData(width, height);

  const aData = aImg.data;
  const rData = rImg.data;
  const cData = cImg.data;
  const ctData = ctImg.data;

  const cycLat = CYCLONE_CENTER.lat;
  const cycLon = CYCLONE_CENTER.lon;

  for (let py = 0; py < height; py += 1) {
    const v = (py + 0.5) / height;
    const lat = Math.PI / 2 - v * Math.PI;
    const latDeg = (lat * 180) / Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);

    for (let px = 0; px < width; px += 1) {
      const u = (px + 0.5) / width;
      const lon = u * Math.PI * 2 - Math.PI;
      const lonDeg = (lon * 180) / Math.PI;

      const x = cosLat * Math.cos(lon);
      const y = sinLat;
      const z = cosLat * Math.sin(lon);

      // Strong domain warping so coastlines break up into organic bays, deltas & peninsulas
      const wx = (fbm3(x * 4.5 + 1.1, y * 4.5, z * 4.5, 4) - 0.5) * 0.24;
      const wy = (fbm3(x * 4.5, y * 4.5 + 3.7, z * 4.5, 4) - 0.5) * 0.24;
      const wz = (fbm3(x * 4.5, y * 4.5, z * 4.5 + 7.2, 4) - 0.5) * 0.24;

      const warpedLon = lonDeg + wx * 38;
      const warpedLat = latDeg + wy * 28;

      const nMacro = fbm3((x + wx) * 3.8, (y + wy) * 3.8, (z + wz) * 3.8, 5);
      const nDetail = fbm3((x + wx * 0.4) * 16.0, (y + wy * 0.4) * 16.0, (z + wz * 0.4) * 16.0, 5);
      const nMicro = noise3(x * 48, y * 48, z * 48);

      let landScore = 0;
      for (let i = 0; i < LAND_BLOBS.length; i += 1) {
        const b = LAND_BLOBS[i];
        let dLon = warpedLon - b.lon;
        if (dLon > 180) dLon -= 360;
        if (dLon < -180) dLon += 360;
        const dLat = warpedLat - b.lat;
        const q = (dLon * dLon) / (b.rx * b.rx) + (dLat * dLat) / (b.ry * b.ry);
        if (q < 1.9) {
          const val = Math.exp(-q * 1.72) * b.w;
          if (val > landScore) landScore = val;
        }
      }

      // Open Bay of Bengal basin
      const bobD =
        ((warpedLon - 89) * (warpedLon - 89)) / (8.8 * 8.8) +
        ((warpedLat - 14.5) * (warpedLat - 14.5)) / (8.2 * 8.2);
      if (bobD < 1.5) {
        landScore -= Math.exp(-bobD * 1.85) * 0.65;
      }

      const coastDetail = (nMacro - 0.5) * 0.42 + (nDetail - 0.5) * 0.24 + (nMicro - 0.5) * 0.08;
      const elevation = landScore + coastDetail;
      const isLand = smoothstep(0.475, 0.495, elevation);
      const isShelf = smoothstep(0.32, 0.48, elevation) * (1 - isLand);

      // Rich realistic oceanic bathymetry
      const oceanNoise = (nDetail - 0.5) * 10;
      const deepR = lerp(4, 10, nMacro) + oceanNoise * 0.2;
      const deepG = lerp(17, 36, nMacro) + oceanNoise * 0.4;
      const deepB = lerp(40, 72, nMacro) + oceanNoise * 0.8;

      const oceanR = lerp(deepR, 14, isShelf * 0.6);
      const oceanG = lerp(deepG, 62, isShelf * 0.6);
      const oceanB = lerp(deepB, 92, isShelf * 0.6);

      // Earth-tone biome variation with fine terrain texture
      const absLat = Math.abs(y);
      const arid = smoothstep(0.22, 0.56, absLat) * (1 - smoothstep(0.56, 0.78, absLat)) * (0.45 + nMacro * 0.7);
      const snow = smoothstep(0.84, 0.94, absLat + (nMacro - 0.5) * 0.14);
      const mountain = smoothstep(0.76, 1.02, elevation + nDetail * 0.26);

      let landR = lerp(28, 106, arid);
      let landG = lerp(52, 91, arid);
      let landB = lerp(31, 61, arid);

      // Ridge relief & fine mineral grain
      landR = lerp(landR, 128, mountain * 0.42) + (nDetail - 0.5) * 32 + (nMicro - 0.5) * 14;
      landG = lerp(landG, 118, mountain * 0.42) + (nDetail - 0.5) * 26 + (nMicro - 0.5) * 12;
      landB = lerp(landB, 106, mountain * 0.42) + (nDetail - 0.5) * 20 + (nMicro - 0.5) * 10;

      // Subtle coastal darkening transition
      const coastEdge = smoothstep(0.47, 0.52, elevation) * (1 - smoothstep(0.52, 0.58, elevation));
      landR *= 1 - coastEdge * 0.18;
      landG *= 1 - coastEdge * 0.14;
      landB *= 1 - coastEdge * 0.12;

      // Polar ice
      landR = lerp(landR, 214, snow);
      landG = lerp(landG, 220, snow);
      landB = lerp(landB, 226, snow);

      const r = lerp(oceanR, landR, isLand);
      const g = lerp(oceanG, landG, isLand);
      const b = lerp(oceanB, landB, isLand);

      const idx = (py * width + px) * 4;
      aData[idx] = clamp(r, 0, 255);
      aData[idx + 1] = clamp(g, 0, 255);
      aData[idx + 2] = clamp(b, 0, 255);
      aData[idx + 3] = 255;

      // Broader, subtler ocean specular sheen (0.56) so no harsh bright ping-pong dot appears
      const rough = Math.round(lerp(0.56, 0.92, isLand) * 255);
      rData[idx] = rough;
      rData[idx + 1] = rough;
      rData[idx + 2] = rough;
      rData[idx + 3] = 255;

      // ---- Turbulent filamentous cloud cover & realistic cyclone ----
      const baseCloud = fbm3((x + wx * 0.6) * 5.2, (y + wy * 0.5) * 5.8, (z + wz * 0.6) * 5.2, 5);
      const wispCloud = fbm3(x * 16.5 - 1.3, y * 13.5, z * 16.5 + 2.4, 4);
      let cloud = smoothstep(0.55, 0.86, baseCloud * 0.68 + wispCloud * 0.32) * 0.55;

      // Tropical ITCZ wisps
      const itcz = Math.exp(-Math.pow((latDeg - 6) / 14, 2)) * 0.24;
      cloud = clamp(cloud + itcz * smoothstep(0.42, 0.8, baseCloud));

      // Turbulent swirling cyclone over open Bay of Bengal
      let dLonC = lonDeg - cycLon;
      if (dLonC > 180) dLonC -= 360;
      if (dLonC < -180) dLonC += 360;
      const dx = dLonC * Math.cos((cycLat * Math.PI) / 180);
      const dy = latDeg - cycLat;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 19.0) {
        const theta = Math.atan2(dy, dx);
        const normR = dist / 19.0;
        // Twist coordinates along logarithmic spiral to stretch real fBM turbulence into feathery cloud arms!
        const swirlAngle = theta + 5.2 * Math.log(normR + 0.11);
        const sx = Math.cos(swirlAngle) * (1.2 + normR * 3.8);
        const sy = Math.sin(swirlAngle) * (1.2 + normR * 3.8);
        const spiralTurb = fbm3(sx * 1.45 + 2.1, sy * 1.45 - 1.4, normR * 4.5, 5);
        const fineStreaks = fbm3(sx * 4.2, sy * 4.2, normR * 9.0 + 3.0, 4);

        // Ragged realistic feeder bands & asymmetrical outer outflow
        const armWave = 0.5 + 0.5 * Math.sin(swirlAngle * 2.0 + spiralTurb * 3.8 - 0.6);
        const secondaryWave = 0.5 + 0.5 * Math.sin(swirlAngle * 3.0 - fineStreaks * 2.6 + 1.2);
        const bands = Math.pow(armWave, 1.45) * 0.65 + Math.pow(secondaryWave, 1.7) * 0.45;

        // Clear ragged dark eye inside ~1.1°, towering asymmetric bright eyewall 1.6°–4.2°
        const eyeJitter = (spiralTurb - 0.5) * 0.7;
        const eyeCarve = smoothstep(0.65, 1.65, dist + eyeJitter);
        const eyewall = Math.exp(-Math.pow((dist - 2.15 + eyeJitter * 0.5) / 2.35, 2)) * (0.78 + fineStreaks * 0.36);
        const outerFade = Math.pow(1 - smoothstep(0.18, 1.0, normR), 1.35);
        const plume = outerFade * (bands * 0.85 + fineStreaks * 0.35 + spiralTurb * 0.25);

        const cycAlpha = clamp((eyewall + plume * 0.92) * eyeCarve, 0, 0.94);
        cloud = clamp(Math.max(cloud, cycAlpha));
      }

      // Subtle cool-white cloud luminance with delicate convective texture
      const lum = Math.round(lerp(196, 246, clamp(cloud * 0.95 + (wispCloud - 0.5) * 0.18)));
      cData[idx] = lum;
      cData[idx + 1] = Math.min(255, lum + 3);
      cData[idx + 2] = Math.min(255, lum + 8);
      cData[idx + 3] = Math.round(cloud * 234);

      // Night-side coastal city light clusters (subtle warm golden filaments)
      const coastalBelt = smoothstep(0.49, 0.54, elevation) * (1 - smoothstep(0.58, 0.72, elevation));
      const urbanMask =
        isLand *
        (1 - snow) *
        (0.32 + coastalBelt * 0.9) *
        smoothstep(-0.15, 0.45, nMacro) *
        (1 - smoothstep(0.55, 0.85, absLat));
      const citySpark = Math.pow(Math.max(0, noise3(x * 84 + 4.1, y * 84, z * 84 - 2.7)), 6.0);
      const cityCluster = Math.pow(Math.max(0, noise3(x * 26 - 1.2, y * 26, z * 26 + 3.1)), 2.2);
      const cityIntensity = clamp(urbanMask * (citySpark * 1.65 + cityCluster * 0.28) * (1 - cloud * 0.55));
      ctData[idx] = Math.round(cityIntensity * 255);
      ctData[idx + 1] = Math.round(cityIntensity * 204);
      ctData[idx + 2] = Math.round(cityIntensity * 128);
      ctData[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  cCtx.putImageData(cImg, 0, 0);
  ctCtx.putImageData(ctImg, 0, 0);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = 4;
  albedoMap.wrapS = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 2;
  roughnessMap.wrapS = THREE.RepeatWrapping;

  const cloudMap = new THREE.CanvasTexture(cloudCanvas);
  cloudMap.colorSpace = THREE.SRGBColorSpace;
  cloudMap.anisotropy = 4;
  cloudMap.wrapS = THREE.RepeatWrapping;

  const cityMap = new THREE.CanvasTexture(cityCanvas);
  cityMap.colorSpace = THREE.SRGBColorSpace;
  cityMap.anisotropy = 2;
  cityMap.wrapS = THREE.RepeatWrapping;

  const result = { albedoMap, roughnessMap, cloudMap, cityMap };
  earthCache.set(key, result);
  return result;
}

export function getSolarPanelTexture() {
  if (solarTexCache) return solarTexCache;
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#091830';
  ctx.fillRect(0, 0, w, h);

  const cols = 8;
  const rows = 4;
  const cw = w / cols;
  const ch = h / rows;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#0d264d' : '#0a2040';
      ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
      ctx.fillStyle = 'rgba(186, 224, 250, 0.28)';
      ctx.fillRect(c * cw + 2, r * ch + ch * 0.5, cw - 4, 1);
    }
  }

  ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
  ctx.lineWidth = 2;
  for (let c = 1; c < cols; c += 1) {
    ctx.beginPath();
    ctx.moveTo(c * cw, 0);
    ctx.lineTo(c * cw, h);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r += 1) {
    ctx.beginPath();
    ctx.moveTo(0, r * ch);
    ctx.lineTo(w, r * ch);
    ctx.stroke();
  }

  solarTexCache = new THREE.CanvasTexture(canvas);
  solarTexCache.colorSpace = THREE.SRGBColorSpace;
  solarTexCache.anisotropy = 4;
  return solarTexCache;
}

export { latLonToUnit };
