import { Suspense, lazy, useState } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { PROFILE } from '../data/portfolioData';
import MarsFallback from './mars/MarsFallback';

const MarsScene = lazy(() => import('./mars/MarsScene'));

const OBSERVATORY_WORLDS = [
  { id: 'mars', label: 'Mars' },
  { id: 'earth', label: 'Earth' },
  { id: 'jupiter', label: 'Jupiter' },
  { id: 'saturn', label: 'Saturn' },
];

export default function Hero() {
  const [activePlanet, setActivePlanet] = useState('mars');

  return (
    <section id="top" className="hero" aria-label="Introduction">
      {/* Full-bleed deep-space Milky Way & planetary backdrop */}
      <div className="hero-backdrop">
        <div className="hero-backdrop-inner">
          <Suspense fallback={<MarsFallback label="Loading interactive 3D planet" />}>
            <MarsScene activePlanet={activePlanet} />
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

      <div className="hero-planet-switcher" role="tablist" aria-label="Inspect planetary world">
        {OBSERVATORY_WORLDS.map((w) => (
          <button
            key={w.id}
            type="button"
            role="tab"
            aria-selected={activePlanet === w.id}
            className={`planet-tab${activePlanet === w.id ? ' is-active' : ''}`}
            onClick={() => setActivePlanet(w.id)}
          >
            {w.label}
          </button>
        ))}
      </div>

      <span className="hero-scroll-cue" aria-hidden="true">
        Scroll to begin sequence ↓
      </span>
    </section>
  );
}
