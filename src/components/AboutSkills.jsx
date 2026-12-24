import { ArrowUpRight, Github, Mail } from 'lucide-react';
import { PROFILE, SKILL_GROUPS } from '../data/portfolioData';

export default function AboutSkills() {
  return (
    <section id="about" className="section-band" aria-labelledby="about-heading">
      <div className="container">
        <div className="section-label">04 · About &amp; Stack</div>
        <h2 id="about-heading" className="section-heading">
          Background &amp; toolkit
        </h2>

        <div className="about-layout">
          <div className="about-copy">
            {PROFILE.aboutParagraphs.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}

            <div className="affiliation-line">
              <div className="affiliation-kicker">{PROFILE.name} · {PROFILE.yearLabel}</div>
              <div className="affiliation-title">{PROFILE.institution}</div>
              <div className="affiliation-sub">{PROFILE.institutionNote}</div>

              <div className="contact-links" aria-label="Contact links">
                <a href={PROFILE.emailUrl} className="contact-link">
                  <Mail size={15} aria-hidden="true" />
                  <span>{PROFILE.email}</span>
                </a>
                <a
                  href={PROFILE.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="contact-link"
                >
                  <Github size={15} aria-hidden="true" />
                  <span>github.com/{PROFILE.githubHandle}</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          <div className="stack-groups" aria-label="Technical skills">
            {SKILL_GROUPS.map((group) => (
              <div key={group.category} className="stack-group">
                <div className="stack-category">{group.category}</div>
                <ul className="stack-items">
                  {group.items.map((skill) => (
                    <li key={skill}>{skill}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
