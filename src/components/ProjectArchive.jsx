import { ArrowUpRight } from 'lucide-react';
import { PROJECT_ARCHIVE } from '../data/portfolioData';

export default function ProjectArchive() {
  return (
    <section id="archive" className="section-band" aria-labelledby="archive-heading">
      <div className="container">
        <div className="section-label">02 · Archive</div>
        <h2 id="archive-heading" className="section-heading">
          Selected studies &amp; earlier builds
        </h2>
        <p className="section-lead">
          Scientific coursework, remote-sensing explorations, and earlier software work kept in a
          lighter ledger separately from the R&amp;D log.
        </p>

        <div className="ledger-list">
          {PROJECT_ARCHIVE.map((item) => (
            <article key={item.id} className="ledger-row">
              <div>
                <h3 className="ledger-title">{item.title}</h3>
                <div className="ledger-meta">{item.domain}</div>
              </div>

              <div>
                <p className="ledger-summary">{item.summary}</p>
                {item.sectionHref ? (
                  <a href={item.sectionHref} className="action-secondary" style={{ marginTop: 10 }}>
                    <span>View sequence</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                ) : (
                  item.repoUrl && (
                    <a
                      href={item.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="action-secondary"
                      style={{ marginTop: 10 }}
                    >
                      <span>Repository</span>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  )
                )}
              </div>

              <div className="ledger-status">{item.status}</div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
