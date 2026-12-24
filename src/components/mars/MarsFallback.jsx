/**
 * High-craft static SVG fallback when WebGL is unavailable, context is lost,
 * or while the 3D scene initializes. Zero layout shift.
 */
export default function MarsFallback({ label = 'Static Mars projection' }) {
  return (
    <div className="mars-fallback" role="img" aria-label={label}>
      <svg
        viewBox="0 0 420 420"
        width="100%"
        height="100%"
        style={{ maxWidth: '100%', maxHeight: '100%' }}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="marsSphere" cx="35%" cy="32%" r="72%">
            <stop offset="0%" stopColor="#d69267" />
            <stop offset="32%" stopColor="#a95c3b" />
            <stop offset="68%" stopColor="#4f291d" />
            <stop offset="100%" stopColor="#090c12" />
          </radialGradient>
          <radialGradient id="marsAtmo" cx="50%" cy="50%" r="52%">
            <stop offset="76%" stopColor="#7dd3fc" stopOpacity="0" />
            <stop offset="93%" stopColor="#7dd3fc" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0" />
          </radialGradient>
          <clipPath id="marsClip">
            <circle cx="210" cy="210" r="118" />
          </clipPath>
        </defs>

        {/* Orbital rings */}
        <ellipse
          cx="210"
          cy="210"
          rx="168"
          ry="58"
          fill="none"
          stroke="rgba(125,211,252,0.28)"
          strokeWidth="1"
          transform="rotate(-18 210 210)"
        />
        <ellipse
          cx="210"
          cy="210"
          rx="186"
          ry="112"
          fill="none"
          stroke="rgba(203,213,225,0.11)"
          strokeWidth="0.9"
          strokeDasharray="3 5"
          transform="rotate(38 210 210)"
        />

        {/* Atmospheric halo */}
        <circle cx="210" cy="210" r="134" fill="url(#marsAtmo)" />

        {/* Mars body */}
        <circle cx="210" cy="210" r="118" fill="url(#marsSphere)" />

        {/* Subtle geological patches */}
        <g clipPath="url(#marsClip)" opacity="0.34">
          <ellipse cx="176" cy="186" rx="44" ry="26" fill="#47241a" transform="rotate(-14 176 186)" />
          <path
            d="M 118 228 Q 168 216 218 226 Q 238 231 258 228"
            fill="none"
            stroke="#2f1812"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <ellipse cx="222" cy="108" rx="44" ry="12" fill="#e5dfd7" opacity="0.55" />
          <circle cx="152" cy="158" r="14" fill="none" stroke="#cf9670" strokeWidth="1" opacity="0.45" />
          <circle cx="242" cy="252" r="19" fill="none" stroke="#5f3325" strokeWidth="1.2" opacity="0.45" />
        </g>

        {/* Fine rim stroke */}
        <circle cx="210" cy="210" r="118" fill="none" stroke="rgba(216,160,122,0.28)" strokeWidth="1" />

        {/* Technical marker on Jezero */}
        <g>
          <circle cx="246" cy="182" r="3" fill="#7dd3fc" />
          <line x1="246" y1="182" x2="274" y2="162" stroke="#7dd3fc" strokeWidth="0.9" strokeOpacity="0.65" />
          <text
            x="278"
            y="165"
            fill="#bae6fd"
            fontFamily="IBM Plex Mono, monospace"
            fontSize="8.5"
            letterSpacing="0.08em"
          >
            JEZERO
          </text>
        </g>

        {/* Orbital node beacon */}
        <circle cx="352" cy="156" r="3" fill="#bae6fd" />
      </svg>
    </div>
  );
}
