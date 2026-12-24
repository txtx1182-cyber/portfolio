import { useState } from 'react';

/**
 * Interactive Optical (LISS-IV) vs. SAR (Radar) comparison panel.
 *
 * IMPORTANT DATA INTEGRITY DISCLOSURE:
 * No real LISS-IV or SAR raster datasets were found in this workspace.
 * The SVG plates below are clearly labeled illustrative sensing diagrams
 * showing the conceptual difference (sunlit cloud-affected optical reflection
 * vs. cloud-penetrating monochrome radar backscatter geometry). Replace with
 * real exported PNG/WebP captures from the project whenever available.
 */

function OpticalDiagram() {
  return (
    <svg viewBox="0 0 640 380" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Illustrative optical LISS-IV concept diagram with daylight surface features partially obscured by cloud cover">
      <defs>
        <linearGradient id="optLand" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2c4932" />
          <stop offset="55%" stopColor="#3c5c38" />
          <stop offset="100%" stopColor="#5c533c" />
        </linearGradient>
        <linearGradient id="optWater" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#143a52" />
          <stop offset="100%" stopColor="#0d2538" />
        </linearGradient>
        <radialGradient id="cloudA" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e8eef4" stopOpacity="0.95" />
          <stop offset="65%" stopColor="#cbd5e1" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="640" height="380" fill="url(#optLand)" />
      {/* Meandering river channel */}
      <path d="M -20 260 C 120 230 160 155 290 175 C 400 192 480 130 660 140 L 660 205 C 480 196 400 250 280 232 C 165 215 110 285 -20 315 Z" fill="url(#optWater)" />
      {/* Agricultural / vegetated parcels */}
      <g opacity="0.45">
        <rect x="64" y="54" width="90" height="58" fill="#4f7443" />
        <rect x="164" y="54" width="66" height="58" fill="#6b6442" />
        <rect x="360" y="255" width="110" height="72" fill="#476c3d" />
        <rect x="480" y="268" width="82" height="58" fill="#706647" />
      </g>
      {/* Subtle built-up cluster */}
      <g fill="#a49784" opacity="0.58">
        <rect x="275" y="74" width="14" height="12" />
        <rect x="294" y="78" width="18" height="10" />
        <rect x="282" y="92" width="22" height="11" />
        <rect x="310" y="90" width="12" height="14" />
        <rect x="262" y="94" width="14" height="10" />
      </g>
      {/* Daytime cloud obstruction over optical view */}
      <ellipse cx="448" cy="146" rx="138" ry="74" fill="url(#cloudA)" />
      <ellipse cx="508" cy="186" rx="92" ry="52" fill="url(#cloudA)" />
      <ellipse cx="212" cy="198" rx="86" ry="44" fill="url(#cloudA)" opacity="0.82" />
    </svg>
  );
}

function SarDiagram() {
  return (
    <svg viewBox="0 0 640 380" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Illustrative SAR radar backscatter concept diagram showing cloud penetration, dark smooth water, and bright urban structures">
      <defs>
        <pattern id="sarSpeckle" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="#2d3238" />
          <circle cx="3" cy="5" r="0.9" fill="#525a64" />
          <circle cx="11" cy="2" r="0.7" fill="#1d2126" />
          <circle cx="7" cy="11" r="1.0" fill="#636c77" />
          <circle cx="14" cy="13" r="0.8" fill="#1f2429" />
          <circle cx="2" cy="14" r="0.6" fill="#464d56" />
        </pattern>
      </defs>
      {/* Rough land produces medium grey diffuse radar backscatter */}
      <rect width="640" height="380" fill="url(#sarSpeckle)" />
      {/* Smooth water acts like a mirror away from sensor -> very dark return */}
      <path d="M -20 260 C 120 230 160 155 290 175 C 400 192 480 130 660 140 L 660 205 C 480 196 400 250 280 232 C 165 215 110 285 -20 315 Z" fill="#090c10" stroke="#7d8896" strokeWidth="1" strokeOpacity="0.45" />
      {/* Subtle field roughness contrast (no cloud obstruction!) */}
      <g opacity="0.55">
        <rect x="64" y="54" width="90" height="58" fill="#464e57" />
        <rect x="164" y="54" width="66" height="58" fill="#24292f" />
        <rect x="360" y="255" width="110" height="72" fill="#3f4750" />
        <rect x="480" y="268" width="82" height="58" fill="#262b32" />
      </g>
      {/* Urban / dihedral structures produce bright double-bounce SAR backscatter */}
      <g fill="#f1f5f9" opacity="0.92">
        <rect x="275" y="74" width="14" height="12" />
        <rect x="294" y="78" width="18" height="10" />
        <rect x="282" y="92" width="22" height="11" />
        <rect x="310" y="90" width="12" height="14" />
        <rect x="262" y="94" width="14" height="10" />
      </g>
      {/* Bridge/edge line clearly visible underneath where cloud obscured optical */}
      <line x1="446" y1="122" x2="462" y2="218" stroke="#e2e8f0" strokeWidth="2.2" opacity="0.82" />
    </svg>
  );
}

export default function OpticalSarCompare() {
  const [mode, setMode] = useState('swipe'); // 'swipe' | 'split' | 'optical' | 'sar'
  const [splitPct, setSplitPct] = useState(50);

  return (
    <div className="sensor-compare">
      <div className="compare-header">
        <div className="compare-modes" role="tablist" aria-label="Comparison view mode">
          {[
            { id: 'swipe', label: 'Swipe Compare' },
            { id: 'split', label: 'Side by Side' },
            { id: 'optical', label: 'Optical Only' },
            { id: 'sar', label: 'SAR Only' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              className={`chapter-btn${mode === m.id ? ' is-active' : ''}`}
              onClick={() => setMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        <span className="compare-disclosure">
          Illustrative concept plates · Real rasters not yet bundled
        </span>
      </div>

      {mode === 'split' ? (
        <div className="compare-split-grid">
          <figure className="compare-plate">
            <div className="compare-frame">
              <OpticalDiagram />
              <span className="compare-tag">LISS-IV · Optical (Illustrative)</span>
            </div>
            <figcaption>
              Passive sunlight reflectance — reveals vegetation, color, and surface tone, but
              requires daylight and is blocked by thick clouds.
            </figcaption>
          </figure>

          <figure className="compare-plate">
            <div className="compare-frame">
              <SarDiagram />
              <span className="compare-tag is-amber">SAR · Radar (Illustrative)</span>
            </div>
            <figcaption>
              Active microwave backscatter — operates day or night and through many cloud decks;
              smooth water appears dark while built structures return bright echoes.
            </figcaption>
          </figure>
        </div>
      ) : mode === 'optical' ? (
        <figure className="compare-plate">
          <div className="compare-frame is-wide">
            <OpticalDiagram />
            <span className="compare-tag">LISS-IV · Optical (Illustrative)</span>
          </div>
          <figcaption>
            Passive multispectral optical observation relies on reflected solar illumination and is
            sensitive to atmospheric haze and cloud obstruction.
          </figcaption>
        </figure>
      ) : mode === 'sar' ? (
        <figure className="compare-plate">
          <div className="compare-frame is-wide">
            <SarDiagram />
            <span className="compare-tag is-amber">SAR · Radar (Illustrative)</span>
          </div>
          <figcaption>
            Synthetic Aperture Radar transmits microwave pulses and measures surface roughness,
            moisture, and double-bounce structure echoes regardless of daylight or most clouds.
          </figcaption>
        </figure>
      ) : (
        <div className="compare-swipe-wrap">
          <div className="compare-frame is-wide">
            <div className="compare-layer-base">
              <SarDiagram />
              <span className="compare-tag is-amber compare-tag-right">SAR · Radar (Illustrative)</span>
            </div>

            <div
              className="compare-layer-top"
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            >
              <OpticalDiagram />
              <span className="compare-tag">LISS-IV · Optical (Illustrative)</span>
            </div>

            <div
              className="compare-divider"
              style={{ left: `${splitPct}%` }}
              aria-hidden="true"
            />

            <input
              type="range"
              min="8"
              max="92"
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              className="compare-slider"
              aria-label="Adjust optical versus SAR comparison split"
            />
          </div>

          <p className="compare-swipe-note">
            Drag slider or use arrow keys to compare <strong>optical reflection</strong> (left)
            with <strong>radar backscatter</strong> (right). This illustrates sensor differences,
            not temporal before/after change detection.
          </p>
        </div>
      )}
    </div>
  );
}
