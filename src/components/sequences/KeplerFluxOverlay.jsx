import { useEffect, useMemo, useRef } from 'react';
import { computeTransitFromProgress } from './transitMath';

/**
 * Synchronized DOM photometric light-curve readout paired with KeplerSequence.
 * Reads `progressRef` via rAF without triggering React re-renders.
 * Separated from Three.js scene so KeplerSequence remains cleanly lazy-loaded.
 */
export default function KeplerFluxOverlay({ progressRef }) {
  const dotRef = useRef(null);
  const fluxTextRef = useRef(null);

  const curvePath = useMemo(() => {
    const samples = 64;
    const pts = [];
    for (let i = 0; i <= samples; i += 1) {
      const p = i / samples;
      const { flux } = computeTransitFromProgress(p);
      const sx = p * 300;
      const sy = 10 + ((1.002 - flux) / 0.022) * 40;
      pts.push(`${i === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = progressRef.current;
      const { flux } = computeTransitFromProgress(p);
      const sx = p * 300;
      const sy = 10 + ((1.002 - flux) / 0.022) * 40;
      if (dotRef.current) {
        dotRef.current.setAttribute('cx', sx.toFixed(1));
        dotRef.current.setAttribute('cy', sy.toFixed(1));
      }
      if (fluxTextRef.current) {
        fluxTextRef.current.textContent = `${flux.toFixed(4)} rel.`;
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [progressRef]);

  return (
    <div className="kepler-flux-overlay" aria-hidden="true">
      <div className="kepler-flux-label">
        <span>Synced Transit Flux</span>
        <strong ref={fluxTextRef}>1.0000 rel.</strong>
      </div>
      <svg viewBox="0 0 300 58" width="100%" height="58" xmlns="http://www.w3.org/2000/svg">
        <line x1="0" y1="14" x2="300" y2="14" stroke="rgba(210,226,240,0.14)" strokeDasharray="2 4" />
        <path d={curvePath} fill="none" stroke="rgba(125,211,252,0.85)" strokeWidth="1.5" />
        <circle ref={dotRef} cx="0" cy="14" r="3.6" fill="#eef3f8" stroke="#7dd3fc" strokeWidth="1.4" />
      </svg>
    </div>
  );
}
