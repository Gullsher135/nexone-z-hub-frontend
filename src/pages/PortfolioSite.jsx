import { useEffect, useRef, useState } from 'react';
import { safeHref } from '../lib/format.js';
import './portfolio.css';

// The public portfolio as a small website. The words at the top are written by the member; the "records" part is read from
// NexoneZ's own system when the page opens and only shows what the member chose to show.

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const pad = (i) => String(i + 1).padStart(2, '0');
const hostOf = (l) => l.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
const monthYear = (x) => { const d = new Date(x); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }); };
const ROLE = { student: 'Student', intern: 'Intern', employee: 'Team member', teacher: 'Instructor', admin: 'Team member' };
const CAPTION = { student: ['STUDYING AT NEXONEZ', 'SOFTWARE HOUSE.'], teacher: ['TEACHING AT NEXONEZ', 'SOFTWARE HOUSE.'], intern: ['BUILDING AT NEXONEZ', 'SOFTWARE HOUSE.'], employee: ['BUILDING AT NEXONEZ', 'SOFTWARE HOUSE.'] };

export default function PortfolioSite({ d }) {
  const root = useRef(null);
  const [menu, setMenu] = useState(false);
  const a = d.academics || {};
  const skills = d.skills || [];
  const links = d.links || [];
  const role = ROLE[d.role] || 'Member';
  const parts = String(d.name || '').trim().split(/\s+/);
  const first = parts[0] || 'Member';
  const rest = parts.slice(1).join(' ');

  // The member decides whether search engines may list the page.
  useEffect(() => {
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = d.indexable ? 'index,follow' : 'noindex,nofollow';
    document.head.appendChild(m);
    const old = document.title;
    document.title = `${d.name} · Portfolio · NexoneZ`;
    return () => { m.remove(); document.title = old; };
  }, [d.indexable, d.name]);

  // Content fades in as it scrolls into view. Without JavaScript (or with reduced motion) everything is simply visible.
  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    el.classList.add('pf-js');
    const items = el.querySelectorAll('.pf-reveal');
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { items.forEach((n) => n.classList.add('pf-in')); return undefined; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('pf-in'); io.unobserve(e.target); } }), { threshold: 0.12 });
    items.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [d]);

  const tiles = [
    a.quiz && { v: `${a.quiz.percent}%`, bar: a.quiz.percent, l: 'QUIZ AVERAGE', s: plural(a.quiz.count, 'quiz', 'quizzes') },
    a.assignments && { v: `${a.assignments.percent}%`, bar: a.assignments.percent, l: 'ASSIGNMENT AVERAGE', s: plural(a.assignments.count, 'graded assignment') },
    a.attendance && { v: `${a.attendance.percent}%`, bar: a.attendance.percent, l: 'CLASS ATTENDANCE', s: plural(a.attendance.classes, 'class', 'classes') },
    a.work && { v: a.work.tasksDone, bar: null, l: 'TASKS COMPLETED', s: plural(a.work.projects, 'project') },
  ].filter(Boolean);
  const courses = a.courses || [];
  const certs = a.certificates || [];
  const comps = a.competitions || [];
  const hasRecords = tiles.length + courses.length + certs.length + comps.length > 0;
  const taught = courses.some((c) => c.percent === null);
  const journey = [
    ...certs.filter((c) => c.issuedAt).map((c) => ({ when: c.issuedAt, title: c.title, kind: c.kind === 'competition' ? 'Competition certificate' : 'Certificate earned' })),
    ...comps.filter((c) => c.date).map((c) => ({ when: c.date, title: c.title, kind: c.award || (c.rank ? `Rank ${c.rank}` : 'Took part') })),
  ].sort((x, y) => new Date(y.when) - new Date(x.when)).slice(0, 8);
  const ticker = [...new Set([...skills, ...courses.map((c) => c.category).filter(Boolean), ...courses.map((c) => c.title)])].slice(0, 10);
  const meta = [role, courses[0]?.category, certs.length ? plural(certs.length, 'certificate') : a.quiz ? `Quiz average ${a.quiz.percent}%` : links.length ? plural(links.length, 'project link') : ''].filter(Boolean).slice(0, 3);
  const chips = [...skills, courses[0]?.category, 'NexoneZ'].filter(Boolean).slice(0, 3);
  const caption = CAPTION[d.role] || CAPTION.employee;
  const nav = [['about', 'About', d.bio || skills.length], ['records', 'Records', hasRecords], ['work', 'Work', links.length], ['journey', 'Journey', journey.length > 1]].filter((n) => n[2]);
  const firstCert = certs[0];
  const cta = firstCert ? { href: `/verify/${encodeURIComponent(firstCert.code)}`, text: 'Verify certificate', ext: true } : links.length ? { href: '#work', text: 'See my work' } : null;
  const go = () => setMenu(false);

  return (
    <div className="pf" ref={root}>
      <div className="pf-glow" aria-hidden="true" />
      <header className="pf-top">
        <a className="pf-brand" href="#top" aria-label={`${d.name} home`}><span className="pf-mark">{first[0].toUpperCase()}<i>.</i></span><span className="pf-brandname">{d.name.toUpperCase()}</span></a>
        <nav className={`pf-nav${menu ? ' open' : ''}`} aria-label="Sections">{nav.map(([id, label]) => <a key={id} href={`#${id}`} onClick={go}>{label}</a>)}</nav>
        {cta && <a className="pf-cta" href={cta.href} {...(cta.ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{cta.text} <span>↗</span></a>}
        <button type="button" className="pf-menu" aria-label="Toggle menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>{menu ? '✕' : '☰'}</button>
      </header>

      <main id="top">
        <section className="pf-wrap pf-hero">
          <div className="pf-hero-copy pf-reveal">
            <div className="pf-eyebrow"><span className="pf-pulse" /> VERIFIED MEMBER <span className="pf-eline" /> NEXONEZ SOFTWARE HOUSE</div>
            <h1>{first}{rest ? <><br /><span className="pf-outline">{rest}</span></> : null}<span className="pf-dot">.</span></h1>
            <p className="pf-lead"><strong>{d.headline || `${role} at NexoneZ Software House`}</strong>{hasRecords ? <> with <em>records verified by NexoneZ.</em></> : null}</p>
            <div className="pf-actions">
              <a className="pf-btn" href={hasRecords ? '#records' : '#about'}>{hasRecords ? 'See my records' : 'About me'} <span>↘</span></a>
              {links.length > 0 && <a className="pf-textlink" href="#work">My work <span>↗</span></a>}
            </div>
            <div className="pf-meta">{meta.map((m, i) => <span key={m}><b>{pad(i)}</b> / {m.toUpperCase()}</span>)}</div>
          </div>
          <div className="pf-art pf-reveal" aria-hidden="true">
            <div className="pf-orbit pf-o1" /><div className="pf-orbit pf-o2" />
            <div className="pf-orb"><div className="pf-core" /><div className="pf-shine" /><span className="pf-orb-label">NEXONEZ<br />VERIFIED</span></div>
            {chips.map((c, i) => <div key={c} className={`pf-chip pf-chip${i + 1}`}><span className="pf-cdot" />{String(c).toUpperCase().slice(0, 18)}</div>)}
            <div className="pf-caption">{caption[0]}<br /><span>{caption[1]}</span></div>
            <div className="pf-cross">✳</div>
          </div>
        </section>

        {ticker.length > 2 && (
          <section className="pf-ticker" aria-hidden="true"><div className="pf-track">{[0, 1].map((k) => ticker.map((t) => <span key={`${k}-${t}`}>{t.toUpperCase()}<i>✳</i></span>))}</div></section>
        )}

        {(d.bio || skills.length > 0) && (
          <section className="pf-wrap pf-section" id="about">
            <div className="pf-heading pf-reveal"><div><div className="pf-eyebrow">ABOUT / ME</div><h2>A little<br /><span className="pf-faint">about me.</span></h2></div></div>
            <div className="pf-about pf-reveal">
              <div className="pf-bio">{String(d.bio || '').split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}</div>
              {skills.length > 0 && <div className="pf-skills" aria-label="Skills">{skills.map((s) => <span key={s}>{s}</span>)}</div>}
            </div>
          </section>
        )}

        {hasRecords && (
          <section className="pf-wrap pf-section" id="records">
            <div className="pf-heading pf-reveal">
              <div><div className="pf-eyebrow">RECORDS / LIVE FROM NEXONEZ</div><h2>Proof,<br /><span className="pf-faint">not just words.</span></h2></div>
              <p>Read from NexoneZ’s own system when you open this page. The member chose what to show.</p>
            </div>
            {tiles.length > 0 && (
              <div className="pf-stats">
                {tiles.map((t, i) => (
                  <div key={t.l} className={`pf-stat pf-c${i % 4} pf-reveal`}>
                    <small>{t.l}</small><b>{t.v}</b><span>{t.s}</span>
                    {t.bar !== null && <div className="pf-bar"><i style={{ width: `${Math.min(100, t.bar)}%` }} /></div>}
                  </div>
                ))}
              </div>
            )}
            {(courses.length > 0 || certs.length > 0 || comps.length > 0) && (
              <div className="pf-grid">
                {courses.map((c, i) => (
                  <article key={c.title} className="pf-card pf-reveal">
                    <div className="pf-top-row"><span className="pf-idx">{pad(i)} / {taught ? 'COURSE I TEACH' : 'COURSE'}</span>{c.completed && <span className="pf-tag pf-ok">COMPLETED</span>}</div>
                    <h3>{c.title}</h3>
                    <div className="pf-tags">{c.level && <span>{c.level}</span>}{c.category && <span>{c.category}</span>}</div>
                    {c.percent !== null && !c.completed && <div className="pf-prog"><div className="pf-bar"><i style={{ width: `${c.percent}%` }} /></div><small>{c.percent}% complete</small></div>}
                  </article>
                ))}
                {certs.map((c, i) => (
                  <a key={c.code} className="pf-card pf-link pf-reveal" href={`/verify/${encodeURIComponent(c.code)}`} target="_blank" rel="noopener noreferrer">
                    <div className="pf-top-row"><span className="pf-idx">{pad(i)} / {c.kind === 'competition' ? 'COMPETITION CERTIFICATE' : 'CERTIFICATE'}</span><span className="pf-arrow">↗</span></div>
                    <h3>{c.title}</h3>
                    <div className="pf-tags"><span>{monthYear(c.issuedAt) || 'Issued by NexoneZ'}</span><span>Verify ↗</span></div>
                  </a>
                ))}
                {comps.map((c, i) => (
                  <article key={c.title} className="pf-card pf-reveal">
                    <div className="pf-top-row"><span className="pf-idx">{pad(i)} / COMPETITION</span>{c.award ? <span className="pf-tag pf-ok">{c.award.toUpperCase()}</span> : c.rank ? <span className="pf-tag pf-ok">RANK {c.rank}</span> : <span className="pf-tag">TOOK PART</span>}</div>
                    <h3>{c.title}</h3>
                    {c.date && <div className="pf-tags"><span>{monthYear(c.date)}</span></div>}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {links.length > 0 && (
          <section className="pf-wrap pf-section" id="work">
            <div className="pf-heading pf-reveal"><div><div className="pf-eyebrow">SELECTED WORK / LINKS</div><h2>Things I<br /><span className="pf-faint">have built.</span></h2></div><p>Projects and profiles shared by the member.</p></div>
            <div className="pf-grid">
              {links.map((l, i) => (
                <a key={l} className="pf-card pf-link pf-reveal" href={safeHref(l)} target="_blank" rel="noopener noreferrer nofollow">
                  <div className="pf-top-row"><span className="pf-idx">{pad(i)} / LINK</span><span className="pf-arrow">↗</span></div>
                  <h3 className="pf-host">{hostOf(l)}</h3>
                </a>
              ))}
            </div>
          </section>
        )}

        {journey.length > 1 && (
          <section className="pf-wrap pf-section" id="journey">
            <div className="pf-heading pf-reveal"><div><div className="pf-eyebrow">JOURNEY / SO FAR</div><h2>Milestones<br /><span className="pf-faint">on the way.</span></h2></div></div>
            <ol className="pf-timeline">
              {journey.map((j, i) => <li key={`${j.title}-${i}`} className="pf-reveal"><span className="pf-date">{monthYear(j.when).toUpperCase()}</span><div><h3>{j.title}</h3><p>{j.kind}</p></div></li>)}
            </ol>
          </section>
        )}

        <section className="pf-wrap pf-contact pf-reveal">
          <div className="pf-eyebrow">VERIFIED BY NEXONEZ</div>
          <h2>Learning,<br /><span className="pf-grad">building, growing.</span></h2>
          <p>The introduction on this page is written by {first}. Everything under “Records” comes from NexoneZ Software House’s own system.</p>
          {firstCert && <a className="pf-btn" href={`/verify/${encodeURIComponent(firstCert.code)}`} target="_blank" rel="noopener noreferrer">Verify a certificate <span>↗</span></a>}
          <div className="pf-foot"><span>{d.name.toUpperCase()} © {new Date().getFullYear()}</span><span>A NEXONEZ SOFTWARE HOUSE MEMBER PAGE</span></div>
        </section>
      </main>
    </div>
  );
}
