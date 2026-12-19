import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api.js';

export default function Public({ kind }) {
  const { token, slug } = useParams();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api.get(kind === 'parent' ? `/public/parent/${token}` : `/public/portfolio/${slug}`).then(setD, (e) => setErr(e.message)); }, [kind, token, slug]);
  const show = (v) => (v === null ? 'No data yet' : `${v}%`);
  return (
    <main style={{ maxWidth: 560, margin: '0 auto', padding: 24, display: 'grid', gap: 12 }}>
      <h1>NexoneZ</h1>
      {err && <div className="alert bad">{err}</div>}
      {!d && !err && <div className="muted">Loading…</div>}
      {d && kind === 'parent' && (
        <section className="panel panel-pad stack">
          <h2>{d.name}</h2>
          <div>Attendance (30 days): <b>{show(d.attendance)}</b></div>
          <div>Quiz average (30 days): <b>{show(d.quiz)}</b></div>
          <div>Recent absences: {d.absences.length ? d.absences.join(', ') : 'None'}</div>
          <div className="muted small">Private link, valid for 30 days. Please do not share it.</div>
        </section>
      )}
      {d && kind === 'portfolio' && (
        <section className="panel panel-pad stack">
          <h2>{d.name} ✓</h2>
          <div className="muted">{d.headline}</div>
          <p style={{ whiteSpace: 'pre-wrap' }}>{d.bio}</p>
          <div>{d.skills.join(' · ')}</div>
          {d.links.map((l) => <a key={l} href={l} target="_blank" rel="noopener noreferrer nofollow">{l}</a>)}
          <div className="muted small">Verified member of NexoneZ Software House. The profile text is written by the member.</div>
        </section>
      )}
    </main>
  );
}
