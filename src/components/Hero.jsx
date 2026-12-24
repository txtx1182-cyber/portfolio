import { Suspense, lazy } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { PROFILE } from '../data/portfolioData';
import MarsFallback from './mars/MarsFallback';

const MarsScene = lazy(() => import('./mars/MarsScene'));

export default function Hero() {
  return (
    <section id="top" className="hero" aria-label="Introduction">
      {/* Full-bleed 3D Mars backdrop melting naturally into the dark canvas */}
      <div className="hero-backdrop">
        <div className="hero-backdrop-inner">
          <Suspense fallback={<MarsFallback label="Loading interactive Mars globe" />}>
            <MarsScene />
          </Suspense>
        </div>
      </div>

      <div className="hero-vignette" aria-hidden="true" />

      <div className="container">
        <div className="hero-content">
          <div className="hero-eyebrow">
            <span>{PROFILE.name}</span>
            <span className="hero-eyebrow-sep" aria-hidden="true">·</span>
            <span className="hero-eyebrow-muted">{PROFILE.roleLine}</span>
          </div>

          <h1 className="hero-title">{PROFILE.headline}</h1>

          <p className="hero-desc">{PROFILE.description}</p>

          <div className="hero-actions">
            <a href="#sequences" className="action-primary">
              <span>Explore sequences</span>
              <ArrowDownRight size={14} aria-hidden="true" />
            </a>
            <a
              href={PROFILE.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="action-secondary"
            >
              <span>GitHub</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      <span className="hero-scroll-cue" aria-hidden="true">
        Scroll to begin sequence ↓
      </span>
    </section>
  );
}
