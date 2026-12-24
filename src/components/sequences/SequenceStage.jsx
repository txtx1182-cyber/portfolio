import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { ArrowDown, Move3d, Play } from 'lucide-react';
import WebGLErrorBoundary from '../mars/WebGLErrorBoundary';
import SequenceFallback from './SequenceFallback';

function checkWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Reusable scroll-driven + chapter-controlled cinematic 3D sequence stage.
 * - Lazy-mounts WebGL only when scrolled within 420px of the viewport.
 * - Pauses rendering (`frameloop="never"`) whenever scrolled offscreen or tab hidden.
 * - Updates camera choreography via mutable `progressRef` (zero 60fps React re-renders).
 * - Always provides keyboard-accessible chapter tabs and a direct Skip to Case Study link.
 */
export default function SequenceStage({
  sequence,
  renderScene,
  renderOverlayExtra,
  caseStudyId,
}) {
  const trackRef = useRef(null);
  const progressRef = useRef(0);
  const fillRef = useRef(null);

  const [webglReady, setWebglReady] = useState(false);
  const [shouldMount, setShouldMount] = useState(false);
  const [inView, setInView] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [isCompact, setIsCompact] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);
  const [exploreMode, setExploreMode] = useState(false);

  useEffect(() => {
    const mqMobile = window.matchMedia('(max-width: 767px)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    setIsCompact(mqMobile.matches);
    setReducedMotion(mqMotion.matches);
    setWebglReady(checkWebGL());

    const onMobile = (e) => setIsCompact(e.matches);
    const onMotion = (e) => setReducedMotion(e.matches);
    const onVis = () => setTabVisible(!document.hidden);

    mqMobile.addEventListener('change', onMobile);
    mqMotion.addEventListener('change', onMotion);
    document.addEventListener('visibilitychange', onVis);

    return () => {
      mqMobile.removeEventListener('change', onMobile);
      mqMotion.removeEventListener('change', onMotion);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Lazy mount WebGL near viewport + pause rendering offscreen
  useEffect(() => {
    const el = trackRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;

    const mountObs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldMount(true);
        }
      },
      { rootMargin: '420px 0px' }
    );

    const viewObs = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.01 }
    );

    mountObs.observe(el);
    viewObs.observe(el);

    return () => {
      mountObs.disconnect();
      viewObs.disconnect();
    };
  }, []);

  // Scroll-progress tracker driving smooth camera choreography
  useEffect(() => {
    const el = trackRef.current;
    if (!el || reducedMotion || !webglReady) return undefined;

    let rafId = 0;
    const count = sequence.chapters.length;

    const update = () => {
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = -rect.top / scrollable;
      const p = Math.max(0, Math.min(1, raw));
      progressRef.current = p;

      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${Math.max(0.04, p)})`;
      }

      const chapterIdx = Math.min(count - 1, Math.floor(p * count));
      setActiveChapter((prev) => (prev === chapterIdx ? prev : chapterIdx));
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          update();
        });
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion, webglReady, sequence.chapters.length]);

  const jumpToChapter = (idx) => {
    const count = sequence.chapters.length;
    const targetP = count > 1 ? idx / (count - 0.65) : 0;
    const clampedP = Math.max(0, Math.min(1, targetP));
    progressRef.current = clampedP;
    setActiveChapter(idx);
    if (fillRef.current) {
      fillRef.current.style.transform = `scaleX(${Math.max(0.04, clampedP)})`;
    }

    const el = trackRef.current;
    if (!el || reducedMotion || !webglReady) return;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetTop = el.getBoundingClientRect().top + window.scrollY + clampedP * scrollable;
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  const chapter = sequence.chapters[activeChapter] ?? sequence.chapters[0];
  const isStatic = !webglReady || reducedMotion;
  const shouldRenderFrame = webglReady && !reducedMotion && shouldMount && inView && tabVisible;
  const trackHeight = sequence.chapters.length >= 4 ? (isCompact ? '220vh' : '310vh') : undefined;

  return (
    <div
      ref={trackRef}
      className={`sequence-track${isStatic ? ' is-static' : ''}`}
      style={isStatic ? undefined : { height: trackHeight }}
      aria-label={`${sequence.title} interactive sequence`}
    >
      <div className="sequence-viewport">
        {webglReady && shouldMount && !reducedMotion ? (
          <WebGLErrorBoundary>
            <div className="sequence-canvas-layer" style={exploreMode ? { cursor: 'grab' } : undefined}>
              <Suspense fallback={<SequenceFallback type={sequence.sequenceType} />}>
                <Canvas
                  camera={{ position: [0, 0.3, 6.2], fov: 38, near: 0.1, far: 80 }}
                  dpr={isCompact ? [1, 1.25] : [1, 1.65]}
                  frameloop={shouldRenderFrame ? 'always' : 'never'}
                  gl={{
                    antialias: !isCompact,
                    alpha: false,
                    powerPreference: 'high-performance',
                    toneMapping: THREE.ACESFilmicToneMapping,
                    toneMappingExposure: 1.08,
                  }}
                  onCreated={({ gl }) => {
                    gl.domElement.addEventListener(
                      'webglcontextlost',
                      (e) => {
                        e.preventDefault();
                        setWebglReady(false);
                      },
                      false
                    );
                  }}
                  style={{ width: '100%', height: '100%', touchAction: 'pan-y' }}
                >
                  {renderScene({ progressRef, isCompact, activeChapter, exploreMode })}
                </Canvas>
              </Suspense>
            </div>
          </WebGLErrorBoundary>
        ) : (
          <SequenceFallback type={sequence.sequenceType} />
        )}

        <div className="film-grain" aria-hidden="true" />
        <div className="sequence-fade" aria-hidden="true" />

        <div className="container sequence-hud">
          <div className="sequence-top-bar">
            <div className="sequence-id-line">
              <span className="sequence-index">{sequence.indexLabel}</span>
              <span className="sequence-domain">{sequence.code}</span>
            </div>

            <a href={`#${caseStudyId}`} className="skip-sequence-link">
              <span>Skip to case study</span>
              <ArrowDown size={12} aria-hidden="true" />
            </a>
          </div>

          <div className="sequence-bottom">
            <div>
              <p className="sequence-chapter-sub">
                {sequence.title} — {chapter.label}
              </p>
              <h3 className="sequence-chapter-title">{chapter.title}</h3>
              <p className="sequence-chapter-caption">{chapter.caption}</p>
              {renderOverlayExtra ? renderOverlayExtra({ progressRef, activeChapter }) : null}
            </div>

            <div className="sequence-controls">
              <div className="chapter-tabs" role="tablist" aria-label={`${sequence.title} chapters`}>
                {sequence.chapters.map((ch, idx) => (
                  <button
                    key={ch.id}
                    type="button"
                    role="tab"
                    aria-selected={activeChapter === idx}
                    className={`chapter-btn${activeChapter === idx ? ' is-active' : ''}`}
                    onClick={() => {
                      setExploreMode(false);
                      jumpToChapter(idx);
                    }}
                  >
                    <span className="chapter-num">0{idx + 1}</span>
                    <span>{ch.label}</span>
                  </button>
                ))}
                {!isStatic && (
                  <button
                    type="button"
                    className={`explore-toggle${exploreMode ? ' is-active' : ''}`}
                    aria-pressed={exploreMode}
                    onClick={() => setExploreMode((prev) => !prev)}
                    title={exploreMode ? 'Resume scroll camera choreography' : 'Pause choreography and drag to inspect'}
                  >
                    {exploreMode ? <Play size={11} aria-hidden="true" /> : <Move3d size={12} aria-hidden="true" />}
                    <span>{exploreMode ? 'Resume' : 'Explore'}</span>
                  </button>
                )}
              </div>

              {!isStatic && (
                <div className="sequence-progress-line" aria-hidden="true">
                  <div
                    ref={fillRef}
                    className="sequence-progress-fill"
                    style={{ width: '100%', transform: 'scaleX(0.04)' }}
                  />
                </div>
              )}

              <div className="sequence-disclosure">{sequence.disclosure}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
