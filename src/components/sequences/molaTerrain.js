/**
 * Real NASA MGS MOLA 128ppd elevation decoder for Greater Jezero Crater
 * Source: PDS3 MGS-M-MOLA-5-MEGDR-L3-V1.0 (MEGT44N000HB.IMG), 18°–19°N, 77°–78°E.
 *
 * Converts base64-encoded big-endian signed 16-bit meter values into a
 * Three.js displaced terrain BufferGeometry and projects real planetocentric
 * coordinates onto the exact mesh surface.
 */
import * as THREE from 'three';

let cachedMolaPromise = null;

export const TERRAIN_SIZE = 5.4;
export const VERTICAL_SCALE = 0.00085; // ~1505m relief -> ~1.28 scene units (exaggerated for legibility)

function decodeBase64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export async function loadMolaJezeroData() {
  if (!cachedMolaPromise) {
    cachedMolaPromise = fetch('/data/molaJezero128ppd.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to fetch MOLA DEM: ${res.status}`);
        return res.json();
      })
      .then((json) => {
        const { rows, cols, boundsDeg, observedStats } = json.extraction;
        const bytes = decodeBase64ToBytes(json.topographyBase64);
        const view = new DataView(bytes.buffer);
        const elevations = new Int16Array(rows * cols);
        let minE = Infinity;
        let maxE = -Infinity;
        for (let i = 0; i < rows * cols; i += 1) {
          const val = view.getInt16(i * 2, false); // MSB_INTEGER (big-endian)
          elevations[i] = val;
          if (val < minE) minE = val;
          if (val > maxE) maxE = val;
        }
        return {
          rows,
          cols,
          boundsDeg,
          elevations,
          minElevationM: observedStats?.minElevationM ?? minE,
          maxElevationM: observedStats?.maxElevationM ?? maxE,
          productId: json.metadata?.topographyProductId ?? 'MEGT44N000HB.IMG',
        };
      });
  }
  return cachedMolaPromise;
}

export function buildMolaTerrainGeometry(mola) {
  const { rows, cols, elevations, minElevationM, maxElevationM } = mola;
  const meanE = (minElevationM + maxElevationM) * 0.5;

  // Build grid centered around (0, 0, 0); +X = East, +Z = South (standard top-down north-up)
  const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, cols - 1, rows - 1);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c;
      const elevM = elevations[idx];
      const y = (elevM - meanE) * VERTICAL_SCALE;
      posAttr.setY(idx, y);
    }
  }
  geo.computeVertexNormals();
  return { geometry: geo, meanElevationM: meanE };
}

export function sampleMolaElevationM(mola, latDeg, lonDeg) {
  const { rows, cols, boundsDeg, elevations } = mola;
  const u = (lonDeg - boundsDeg.minLon) / (boundsDeg.maxLon - boundsDeg.minLon);
  const v = (boundsDeg.maxLat - latDeg) / (boundsDeg.maxLat - boundsDeg.minLat);
  const cf = Math.max(0, Math.min(cols - 1.001, u * (cols - 1)));
  const rf = Math.max(0, Math.min(rows - 1.001, v * (rows - 1)));
  const c0 = Math.floor(cf);
  const r0 = Math.floor(rf);
  const tc = cf - c0;
  const tr = rf - r0;

  const h00 = elevations[r0 * cols + c0];
  const h10 = elevations[r0 * cols + c0 + 1];
  const h01 = elevations[(r0 + 1) * cols + c0];
  const h11 = elevations[(r0 + 1) * cols + c0 + 1];

  const top = h00 + (h10 - h00) * tc;
  const bot = h01 + (h11 - h01) * tc;
  return top + (bot - top) * tr;
}

export function projectLatLonToTerrain(mola, meanElevationM, latDeg, lonDeg, yOffset = 0.04) {
  const { boundsDeg } = mola;
  const u = (lonDeg - boundsDeg.minLon) / (boundsDeg.maxLon - boundsDeg.minLon);
  const v = (boundsDeg.maxLat - latDeg) / (boundsDeg.maxLat - boundsDeg.minLat);
  const x = (u - 0.5) * TERRAIN_SIZE;
  const z = (v - 0.5) * TERRAIN_SIZE;
  const elevM = sampleMolaElevationM(mola, latDeg, lonDeg);
  const y = (elevM - meanElevationM) * VERTICAL_SCALE + yOffset;
  return new THREE.Vector3(x, y, z);
}
