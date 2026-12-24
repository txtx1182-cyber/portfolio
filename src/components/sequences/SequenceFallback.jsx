/**
 * Graceful non-WebGL / reduced-motion visual fallback for each interactive sequence.
 */
export default function SequenceFallback({ type }) {
  if (type === 'martian') {
    return (
      <div className="sequence-canvas-layer" aria-hidden="true">
        <img
          src="/images/martian-delta.jpg"
          alt=""
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'contrast(1.05) saturate(0.85) brightness(0.68)',
          }}
        />
      </div>
    );
  }

  if (type === 'eodoss' || type === 'liss-sar') {
    return (
      <div className="sequence-canvas-layer" aria-hidden="true">
        <svg viewBox="0 0 1200 720" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id="fbEarth" cx="62%" cy="54%" r="48%">
              <stop offset="0%" stopColor="#1b4d74" />
              <stop offset="55%" stopColor="#081e33" />
              <stop offset="100%" stopColor="#05070a" />
            </radialGradient>
            <radialGradient id="fbCyclone" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#081523" stopOpacity="0.9" />
              <stop offset="22%" stopColor="#dbeafe" stopOpacity="0.82" />
              <stop offset="55%" stopColor="#7dd3fc" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#05070a" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1200" height="720" fill="#05070a" />
          <circle cx="760" cy="400" r="340" fill="url(#fbEarth)" />
          <circle cx="745" cy="360" r="160" fill="url(#fbCyclone)" />
          <ellipse
            cx="720"
            cy="370"
            rx="460"
            ry="130"
            fill="none"
            stroke="rgba(125,211,252,0.28)"
            strokeWidth="1"
            transform="rotate(-14 720 370)"
          />
        </svg>
      </div>
    );
  }

  // Kepler static fallback
  return (
    <div className="sequence-canvas-layer" aria-hidden="true">
      <svg viewBox="0 0 1200 720" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="fbStar" cx="60%" cy="48%" r="36%">
            <stop offset="0%" stopColor="#fff7e6" />
            <stop offset="22%" stopColor="#fbd38d" stopOpacity="0.92" />
            <stop offset="52%" stopColor="#c97a40" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#05070a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1200" height="720" fill="#05070a" />
        <circle cx="720" cy="345" r="320" fill="url(#fbStar)" />
        <circle cx="720" cy="345" r="96" fill="#ffefd6" />
        <ellipse cx="720" cy="345" rx="330" ry="38" fill="none" stroke="rgba(125,211,252,0.24)" strokeWidth="1" />
        <circle cx="742" cy="356" r="13" fill="#05070a" stroke="#7dd3fc" strokeWidth="1.2" />
      </svg>
    </div>
  );
}
