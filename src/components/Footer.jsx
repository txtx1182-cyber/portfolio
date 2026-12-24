import { ArrowUp, ArrowUpRight, Github, Mail } from 'lucide-react';
import { ASSET_ATTRIBUTIONS, PROFILE } from '../data/portfolioData';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-identity">
            {PROFILE.name} · {PROFILE.institution}
          </div>
          <div className="footer-links">
            <a href={PROFILE.emailUrl} className="footer-link">
              <Mail size={13} aria-hidden="true" />
              <span>{PROFILE.email}</span>
            </a>
            <a
              href={PROFILE.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-link"
            >
              <Github size={13} aria-hidden="true" />
              <span>GitHub</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
            <a href="#top" className="footer-link">
              <span>Top</span>
              <ArrowUp size={13} aria-hidden="true" />
            </a>
          </div>
        </div>

        <dl className="attribution-list" aria-label="Asset and data sources">
          {ASSET_ATTRIBUTIONS.map((item) => (
            <div key={item.asset} className="attribution-item">
              <dt>{item.asset}</dt>
              <dd>{item.source}</dd>
            </div>
          ))}
        </dl>
      </div>
    </footer>
  );
}
