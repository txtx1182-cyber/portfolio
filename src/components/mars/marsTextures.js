/**
 * Procedural equirectangular Mars texture generator (albedo, bump, roughness).
 * Uses 3D spherical coordinates (x, y, z) on the unit sphere so there is zero
 * seam at the antimeridian (±180°) and zero pinching at the poles.
 *
 * Cached by resolution so remounts stay instantaneous.
 */
import * as THREE from 'three';

const textureCache = new Map();

// Deterministic fast 3D hash -> [0, 1]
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

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function valueNoise3D(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);

  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);

  const x00 = lerp(c000, c100, fx);
  const x10 = lerp(c010, c110, fx);
  const x01 = lerp(c001, c101, fx);
  const x11 = lerp(c011, c111, fx);

  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz);
}

function fbm3D(x, y, z, octaves = 5) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    value += amp * valueNoise3D(x * freq, y * freq, z * freq);
    norm += amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return value / norm;
}

function latLonToUnit(latDeg, lonDeg) {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const c = Math.cos(lat);
  return [c * Math.cos(lon), Math.sin(lat), c * Math.sin(lon)];
}

function angDistSq(x, y, z, cx, cy, cz) {
  const dx = x - cx;
  const dy = y - cy;
  const dz = z - cz;
  return dx * dx + dy * dy + dz * dz;
}

// Curated Mars albedo / elevation provinces (approximate planetocentric positions)
const DARK_REGIONS = [
  { p: latLonToUnit(8, 67), r: 0.34, str: 0.72 }, // Syrtis Major Planum
  { p: latLonToUnit(47, -25), r: 0.42, str: 0.62 }, // Acidalia Planitia
  { p: latLonToUnit(-24, -35), r: 0.45, str: 0.56 }, // Mare Erythraeum
  { p: latLonToUnit(-15, 22), r: 0.36, str: 0.5 }, // Sabaeus / Meridiani
  { p: latLonToUnit(-26, -90), r: 0.32, str: 0.45 }, // Solis Planum
  { p: latLonToUnit(-48, 120), r: 0.48, str: 0.44 }, // Mare Sirenum / Cimmerium
  { p: latLonToUnit(-25, 148), r: 0.38, str: 0.42 }, // Terra Cimmeria
  { p: latLonToUnit(60, 145), r: 0.42, str: 0.38 }, // Vastitas Borealis
];

const BRIGHT_REGIONS = [
  { p: latLonToUnit(18, -120), r: 0.46, str: 0.52 }, // Tharsis / Olympus dust plain
  { p: latLonToUnit(24, 24), r: 0.42, str: 0.45 }, // Arabia Terra
  { p: latLonToUnit(-42, 70), r: 0.3, str: 0.65 }, // Hellas Basin dust floor
  { p: latLonToUnit(25, 146), r: 0.34, str: 0.4 }, // Elysium Planitia
  { p: latLonToUnit(8, -162), r: 0.38, str: 0.35 }, // Amazonis Planitia
];

// Deterministic crater catalog for subtle topographic realism
function buildCraters(count = 110) {
  const craters = [];
  for (let i = 0; i < count; i += 1) {
    const u = hash3(i * 7 + 3, 19, 41) * 2 - 1;
    const phi = hash3(i * 13 + 5, 29, 83) * Math.PI * 2;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    const sizeSeed = hash3(i * 17 + 11, 53, 97);
    const radius = 0.025 + Math.pow(sizeSeed, 2.7) * 0.11;
    craters.push({
      x: s * Math.cos(phi),
      y: u,
      z: s * Math.sin(phi),
      r: radius,
      depth: 0.32 + hash3(i, 71, 31) * 0.5,
    });
  }
  return craters;
}

const CRATERS = buildCraters(105);

// Helper for Valles Marineris canyon trace (~ -5° to -15° lat, -95° to -32° lon)
function canyonFactor(latDeg, lonDeg, warp) {
  const lon = lonDeg + warp * 4.5;
  if (lon < -102 || lon > -28) return 0;
  const centerLat = -11.5 - (lon + 65) * 0.09 + Math.sin(lon * 0.14) * 1.9 + warp * 2.2;
  const along = smoothstep(-102, -88, lon) * (1 - smoothstep(-40, -28, lon));
  const distLat = Math.abs(latDeg - centerLat);
  const width = 2.4 + Math.sin((lon + 95) * 0.11) * 1.1;
  const trough = 1 - smoothstep(0.4, width, distLat);
  return trough * along;
}

// Shield volcano domes (Olympus Mons & Tharsis Montes)
const VOLCANOES = [
  { p: latLonToUnit(18.6, -133.8), r: 0.1, h: 0.55 }, // Olympus Mons
  { p: latLonToUnit(1.5, -112.9), r: 0.07, h: 0.35 }, // Pavonis Mons
  { p: latLonToUnit(11.6, -104.5), r: 0.075, h: 0.36 }, // Ascraeus Mons
  { p: latLonToUnit(-8.3, -120.1), r: 0.07, h: 0.34 }, // Arsia Mons
  { p: latLonToUnit(25.0, 147.2), r: 0.065, h: 0.28 }, // Elysium Mons
];

export function getMarsTextures(width = 1024, height = 512) {
  const key = `${width}x${height}`;
  if (textureCache.has(key)) {
    return textureCache.get(key);
  }

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const aCtx = albedoCanvas.getContext('2d');
  const aImg = aCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d');
  const bImg = bCtx.createImageData(width, height);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(width, height);

  const aData = aImg.data;
  const bData = bImg.data;
  const rData = rImg.data;

  // Color palette anchored to realistic Mariner/Viking/MGS Mars hues (restrained, not neon orange)
  const colBasalt = [68, 39, 29];
  const colMid = [148, 82, 52];
  const colDust = [194, 122, 82];
  const colBrightDust = [212, 152, 108];
  const colCanyon = [52, 28, 21];
  const colIce = [224, 218, 210];

  for (let py = 0; py < height; py += 1) {
    const v = (py + 0.5) / height;
    const lat = Math.PI / 2 - v * Math.PI;
    const latDeg = (lat * 180) / Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);

    for (let px = 0; px < width; px += 1) {
      const u = (px + 0.5) / width;
      // Match Three.js SphereGeometry UV longitude convention
      const lon = u * Math.PI * 2 - Math.PI;
      const lonDeg = (lon * 180) / Math.PI;

      const x = cosLat * Math.cos(lon);
      const y = sinLat;
      const z = cosLat * Math.sin(lon);

      // Multi-scale domain-warped noise
      const warpX = fbm3D(x * 2.2 + 3.1, y * 2.2, z * 2.2, 3) - 0.5;
      const warpY = fbm3D(x * 2.2, y * 2.2 + 5.7, z * 2.2, 3) - 0.5;
      const nMacro = fbm3D((x + warpX * 0.25) * 2.4, (y + warpY * 0.25) * 2.4, z * 2.4, 5);
      const nDetail = fbm3D(x * 13.5, y * 13.5, z * 13.5, 4);
      const nFine = valueNoise3D(x * 42, y * 42, z * 42);

      // Subtle hemispheric dichotomy (northern lowlands smoother/slightly darker)
      const dichotomy = smoothstep(-0.08, 0.35, y + (nMacro - 0.5) * 0.35);

      let albedoMix = 0.52 + (nMacro - 0.5) * 0.58 + (nDetail - 0.5) * 0.22 - dichotomy * 0.08;
      let heightVal = 0.52 + (nMacro - 0.5) * 0.44 + (nDetail - 0.5) * 0.2 + (nFine - 0.5) * 0.06 - dichotomy * 0.14;

      // Apply dark basaltic provinces
      for (let i = 0; i < DARK_REGIONS.length; i += 1) {
        const reg = DARK_REGIONS[i];
        const d2 = angDistSq(x, y, z, reg.p[0], reg.p[1], reg.p[2]);
        const r2 = reg.r * reg.r;
        if (d2 < r2) {
          const w = 1 - d2 / r2;
          const m = w * w * (0.72 + nMacro * 0.56) * reg.str;
          albedoMix -= m * 0.58;
        }
      }

      // Apply bright dusty plains
      for (let i = 0; i < BRIGHT_REGIONS.length; i += 1) {
        const reg = BRIGHT_REGIONS[i];
        const d2 = angDistSq(x, y, z, reg.p[0], reg.p[1], reg.p[2]);
        const r2 = reg.r * reg.r;
        if (d2 < r2) {
          const w = 1 - d2 / r2;
          const m = w * w * (0.75 + nDetail * 0.5) * reg.str;
          albedoMix += m * 0.42;
        }
      }

      // Volcano domes
      for (let i = 0; i < VOLCANOES.length; i += 1) {
        const vol = VOLCANOES[i];
        const d2 = angDistSq(x, y, z, vol.p[0], vol.p[1], vol.p[2]);
        const r2 = vol.r * vol.r;
        if (d2 < r2) {
          const d = Math.sqrt(d2) / vol.r;
          const cone = Math.pow(1 - d, 1.8) * vol.h;
          const caldera = d < 0.16 ? -0.1 * (1 - d / 0.16) : 0;
          heightVal += cone + caldera;
          albedoMix += cone * 0.25;
        }
      }

      // Valles Marineris rift canyon
      const canyon = canyonFactor(latDeg, lonDeg, warpX);
      if (canyon > 0.001) {
        heightVal -= canyon * 0.36;
        albedoMix -= canyon * 0.32;
      }

      // Impact craters (southern highlands denser, softened organic rims)
      const craterBias = lerp(1.0, 0.32, dichotomy);
      let craterRimTint = 0;
      for (let i = 0; i < CRATERS.length; i += 1) {
        const c = CRATERS[i];
        const d2 = angDistSq(x, y, z, c.x, c.y, c.z);
        const outerR = c.r * 1.24;
        if (d2 < outerR * outerR) {
          const d = Math.sqrt(d2) / c.r;
          const rimNoise = 0.65 + nDetail * 0.7;
          if (d < 1.0) {
            const bowl = Math.pow(d, 2.4) - 1;
            heightVal += bowl * 0.1 * c.depth * craterBias * rimNoise;
            albedoMix -= (1 - d) * 0.045 * c.depth * craterBias * rimNoise;
          } else {
            const rim = Math.sin(((d - 1.0) / 0.24) * Math.PI);
            heightVal += rim * 0.032 * c.depth * craterBias * rimNoise;
            craterRimTint += rim * 0.028 * craterBias * rimNoise;
          }
        }
      }

      // Subtle aeolian streak variation
      const streak = (fbm3D(x * 7.5 + y * 1.8, y * 14, z * 7.5 - y * 1.8, 2) - 0.5) * 0.06;
      albedoMix = clamp(albedoMix + craterRimTint + streak);

      // Blend Mars albedo ramps
      let r;
      let g;
      let b;
      if (albedoMix < 0.38) {
        const t = albedoMix / 0.38;
        r = lerp(colBasalt[0], colMid[0], t);
        g = lerp(colBasalt[1], colMid[1], t);
        b = lerp(colBasalt[2], colMid[2], t);
      } else if (albedoMix < 0.72) {
        const t = (albedoMix - 0.38) / 0.34;
        r = lerp(colMid[0], colDust[0], t);
        g = lerp(colMid[1], colDust[1], t);
        b = lerp(colMid[2], colDust[2], t);
      } else {
        const t = (albedoMix - 0.72) / 0.28;
        r = lerp(colDust[0], colBrightDust[0], t);
        g = lerp(colDust[1], colBrightDust[1], t);
        b = lerp(colDust[2], colBrightDust[2], t);
      }

      // Deepen canyon floor
      if (canyon > 0.25) {
        const ct = smoothstep(0.25, 0.9, canyon);
        r = lerp(r, colCanyon[0], ct * 0.65);
        g = lerp(g, colCanyon[1], ct * 0.65);
        b = lerp(b, colCanyon[2], ct * 0.65);
      }

      // Polar ice caps with irregular spiral-like noise edge
      const absLat = Math.abs(y);
      const capNoise = (fbm3D(x * 9.5, y * 9.5, z * 9.5, 3) - 0.5) * 0.085;
      const capThreshold = y > 0 ? 0.905 : 0.925;
      const iceMask = smoothstep(capThreshold - 0.035, capThreshold + 0.03, absLat + capNoise);
      if (iceMask > 0.001) {
        r = lerp(r, colIce[0], iceMask * 0.88);
        g = lerp(g, colIce[1], iceMask * 0.88);
        b = lerp(b, colIce[2], iceMask * 0.88);
        heightVal = lerp(heightVal, 0.68 + nDetail * 0.08, iceMask * 0.45);
      }

      // Fine mineral speckle
      const grain = (nFine - 0.5) * 9;
      const idx = (py * width + px) * 4;
      aData[idx] = clamp(r + grain, 0, 255);
      aData[idx + 1] = clamp(g + grain * 0.72, 0, 255);
      aData[idx + 2] = clamp(b + grain * 0.55, 0, 255);
      aData[idx + 3] = 255;

      const hByte = Math.round(clamp(heightVal) * 255);
      bData[idx] = hByte;
      bData[idx + 1] = hByte;
      bData[idx + 2] = hByte;
      bData[idx + 3] = 255;

      // Roughness: dusty regolith very matte (~0.92), basalt slightly lower (~0.78), polar ice ~0.62
      let rough = lerp(0.79, 0.95, albedoMix);
      rough = lerp(rough, 0.64, iceMask);
      const rByte = Math.round(clamp(rough) * 255);
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = 4;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 2;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 2;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  const result = { albedoMap, bumpMap, roughnessMap };
  textureCache.set(key, result);
  return result;
}
