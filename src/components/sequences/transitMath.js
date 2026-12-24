const STAR_RADIUS = 1.25;
const ORBIT_R = 2.85;

function smooth01(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Shared physical transit model driving BOTH the 3D planet position AND
 * the synchronized photometric light-curve readout in lockstep.
 */
export function computeTransitFromProgress(p) {
  const u = (p - 0.1) / 0.8;
  const clamped = Math.max(0, Math.min(1, u));
  const angle = (clamped - 0.5) * 1.65;
  const x = Math.sin(angle) * ORBIT_R;
  const z = Math.cos(angle) * ORBIT_R;

  const sep = Math.abs(x) / STAR_RADIUS;
  let flux = 1.0;
  if (z > 0 && sep < 1.12) {
    const ingress = 1 - smooth01((sep - 0.78) / 0.34);
    const limbDark = 1 - 0.18 * Math.min(1, sep * sep);
    flux = 1.0 - 0.016 * ingress * limbDark;
  }
  return { x, z, flux, normalizedPos: clamped };
}

export { STAR_RADIUS, ORBIT_R, smooth01 };
