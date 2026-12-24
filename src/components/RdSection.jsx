import { RD_LAB } from '../data/portfolioData';

export default function RdSection() {
  return (
    <section id="rnd" className="section-band" aria-labelledby="rnd-heading">
      <div className="container">
        <div className="section-label">03 · R&amp;D Log</div>
        <h2 id="rnd-heading" className="section-heading">
          Experiments, prototypes &amp; long-horizon plans
        </h2>
        <p className="section-lead">
          Unfinished lab explorations, local AI prototypes, and future hardware or aerospace study
          tracks.
        </p>
        <p className="rnd-disclaimer">
          Active experiments &amp; plans — clearly separate from completed deployments.
        </p>

        <div className="ledger-list">
          {RD_LAB.map((entry) => (
            <article key={entry.id} className="ledger-row">
              <div>
                <h3 className="ledger-title">{entry.title}</h3>
                <div className="ledger-meta">{entry.horizon}</div>
              </div>

              <p className="ledger-summary">{entry.summary}</p>

              <div
                className={`ledger-status${
                  entry.stage === 'Experiment' || entry.stage === 'Prototype' ? ' is-accent' : ''
                }`}
              >
                {entry.stage}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
