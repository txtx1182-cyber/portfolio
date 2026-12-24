import { lazy } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { FEATURED_SEQUENCES } from '../data/portfolioData';
import SequenceStage from './sequences/SequenceStage';
import KeplerFluxOverlay from './sequences/KeplerFluxOverlay';
import OpticalSarCompare from './OpticalSarCompare';

// Lazy-load heavy 3D sequence chunks so homepage only loads the Hero Mars globe initially
const EodossSequence = lazy(() => import('./sequences/EodossSequence'));
const LissSarSequence = lazy(() => import('./sequences/LissSarSequence'));
const MartianSequence = lazy(() => import('./sequences/MartianSequence'));
const KeplerSequence = lazy(() => import('./sequences/KeplerSequence'));

function renderSequenceScene(type, props) {
  switch (type) {
    case 'eodoss':
      return <EodossSequence {...props} />;
    case 'liss-sar':
      return <LissSarSequence {...props} />;
    case 'martian':
      return <MartianSequence {...props} />;
    case 'kepler':
      return <KeplerSequence {...props} />;
    default:
      return null;
  }
}

export default function FeaturedSequences() {
  return (
    <section id="sequences" aria-labelledby="sequences-heading">
      <div className="section-intro">
        <div className="container">
          <div className="section-label">01 · Interactive Sequences</div>
          <h2 id="sequences-heading" className="section-heading">
            Four engineering narratives, told from orbit to interface.
          </h2>
          <p className="section-lead">
            Scroll through each interactive 3D chapter or use the chapter tabs to jump straight to
            the destination case study and live links.
          </p>
        </div>
      </div>

      {FEATURED_SEQUENCES.map((seq) => {
        const caseStudyId = `case-${seq.id}`;
        const { caseStudy } = seq;

        return (
          <div key={seq.id} id={seq.id} className="sequence-block">
            <SequenceStage
              sequence={seq}
              caseStudyId={caseStudyId}
              renderScene={(props) => renderSequenceScene(seq.sequenceType, props)}
              renderOverlayExtra={
                seq.sequenceType === 'kepler'
                  ? ({ progressRef }) => <KeplerFluxOverlay progressRef={progressRef} />
                  : undefined
              }
            />

            {/* Editorial case-study destination */}
            <article id={caseStudyId} className="case-study" aria-labelledby={`${caseStudyId}-title`}>
              <div className="container case-grid">
                <div>
                  <div className="case-kicker">
                    {seq.indexLabel} · {seq.status}
                  </div>
                  <h3 id={`${caseStudyId}-title`} className="case-title">
                    {seq.title}
                  </h3>
                  <p className="case-summary">{caseStudy.summary}</p>

                  <div className="case-actions">
                    {caseStudy.demoUrl && (
                      <a
                        href={caseStudy.demoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="action-primary"
                      >
                        <span>Live demo</span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                    )}
                    {caseStudy.repoUrl && (
                      <a
                        href={caseStudy.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="action-secondary"
                      >
                        <span>Repository</span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                    )}
                    {caseStudy.nextEarthLink && (
                      <a href={caseStudy.nextEarthLink.href} className="action-secondary">
                        <span>{caseStudy.nextEarthLink.label}</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="case-details">
                  {caseStudy.image && (
                    <figure className="case-plate">
                      <img src={caseStudy.image} alt={caseStudy.imageAlt} loading="lazy" />
                      <figcaption>{caseStudy.imageCaption}</figcaption>
                    </figure>
                  )}

                  <ul className="case-list">
                    {caseStudy.highlights.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>

                  <div className="case-stack">{caseStudy.stack.join(' · ')}</div>
                  <p className="case-note">{caseStudy.note}</p>
                </div>
              </div>

              {caseStudy.showOpticalSarCompare && (
                <div className="container" style={{ marginTop: 48 }}>
                  <OpticalSarCompare />
                </div>
              )}
            </article>
          </div>
        );
      })}
    </section>
  );
}
