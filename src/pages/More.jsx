import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getToken } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';

const wrap = { whiteSpace: 'pre-wrap' };
const Box = ({ title, children }) => <section className="panel panel-pad stack"><h2>{title}</h2>{children}</section>;

function Tool({ title, mode, hint, rows = 4, optional = false }) {
  const [input, setInput] = useState('');
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); try { setOut((await api.post('/smart/assist', { mode, input })).text); } catch (e) { setOut(e.message); } setBusy(false); };
  return (
    <Box title={title}>
      <textarea rows={rows} placeholder={hint} value={input} onChange={(e) => setInput(e.target.value)} />
      <button className="btn" disabled={busy || (!optional && !input.trim())} onClick={run}>{busy ? 'Writing…' : 'Go'}</button>
      {out && <div style={wrap}>{out}</div>}
    </Box>
  );
}

function Library({ student }) {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState(null);
  const base = student ? '/learn/course/' : '/teach/course/';
  return (
    <Box title="Lesson library search">
      <div className="row"><input className="grow" placeholder="Search all lessons" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn" disabled={q.trim().length < 2} onClick={async () => setRows((await api.get(`/more/library?q=${encodeURIComponent(q)}`)).rows)}>Search</button></div>
      {rows?.length === 0 && <div className="muted">Nothing found.</div>}
      {rows?.map((r, i) => <div key={i}>{student ? <Link to={`${base}${r.course}`}>{r.title}</Link> : r.title} <span className="muted small">{r.courseTitle} · {r.section}</span></div>)}
    </Box>
  );
}

function Kb({ admin }) {
  const [q, setQ] = useState('');
  const [ans, setAns] = useState(null);
  const [list, setList] = useState(null);
  const [f, setF] = useState({ title: '', body: '' });
  const [err, setErr] = useState('');
  const load = async () => setList((await api.get('/more/kb')).rows);
  const guard = async (fn) => { setErr(''); try { await fn(); } catch (e) { setErr(e.message); } };
  return (
    <Box title="Guides and HR help">
      <div className="row"><input className="grow" placeholder="Ask: how do I apply for leave?" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn" disabled={!q.trim()} onClick={() => guard(async () => setAns(await api.post('/more/kb/ask', { question: q })))}>Ask</button></div>
      {err && <div className="alert bad">{err}</div>}
      {ans && <div style={wrap}>{ans.text}{ans.sources.length > 0 && <div className="muted small">From: {ans.sources.join(', ')}</div>}</div>}
      {admin && (
        <details onToggle={(e) => e.target.open && load()}>
          <summary>Manage guides</summary>
          <input placeholder="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          <textarea rows={4} placeholder="Steps or policy text" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
          <button className="btn sm" onClick={() => guard(async () => { await api.post('/more/kb', f); setF({ title: '', body: '' }); await load(); })}>Add guide</button>
          {list?.map((a) => <div className="row" key={a._id}><span className="grow">{a.title}</span><button className="btn sm" onClick={() => window.confirm('Delete this guide?') && guard(async () => { await api.del(`/more/kb/${a._id}`); await load(); })}>Delete</button></div>)}
        </details>
      )}
    </Box>
  );
}

function ParentLink() {
  const [list, setList] = useState(null);
  const [id, setId] = useState('');
  const [link, setLink] = useState(null);
  const [err, setErr] = useState('');
  const make = async () => { setErr(''); try { const r = await api.post('/more/parent-link', { student: id }); setLink({ name: r.name, url: `${window.location.origin}/parent/${r.token}` }); } catch (e) { setErr(e.message); } };
  return (
    <Box title="Parent link (no login)">
      <select value={id} onFocus={async () => !list && setList((await api.get('/more/students')).rows)} onChange={(e) => setId(e.target.value)}><option value="">Choose student</option>{list?.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</select>
      <button className="btn" disabled={!id} onClick={make}>Make 30-day link</button>
      {err && <div className="alert bad">{err}</div>}
      {link && <div className="stack"><input readOnly value={link.url} onFocus={(e) => e.target.select()} /><a className="btn sm" href={`https://wa.me/?text=${encodeURIComponent(`${link.name} ki progress dekhne ke liye: ${link.url}`)}`} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a><div className="muted small">The link is shown once. Make a new one if lost.</div></div>}
    </Box>
  );
}

function Portfolio() {
  const [p, setP] = useState(null);
  const [msg, setMsg] = useState('');
  if (!p) return <Box title="My public profile"><button className="btn" onClick={async () => { const r = (await api.get('/more/profile')).profile; setP({ on: false, headline: '', bio: '', ...r, skills: (r?.skills || []).join(', '), links: (r?.links || []).join('\n') }); }}>Edit my profile</button></Box>;
  const set = (k, v) => setP({ ...p, [k]: v });
  const draft = async () => {
    setMsg('Writing…');
    try {
      const t = (await api.post('/smart/assist', { mode: 'portfolio', input: `Skills: ${p.skills}\nProjects: ${p.links}\nMy notes: ${p.bio || p.headline}` })).text;
      const h = /headline:\s*(.+)/i.exec(t)?.[1]?.replace(/\*/g, '').trim();
      const b = /bio:\s*([\s\S]+)/i.exec(t)?.[1]?.replace(/\*/g, '').trim();
      setP((x) => ({ ...x, headline: h || x.headline, bio: b || x.bio }));
      setMsg('Draft added above. Edit it, then press Save. Check every line is true.');
    } catch (e) { setMsg(e.message); }
  };
  const save = async () => { try { const r = (await api.post('/more/profile', { ...p, skills: p.skills.split(','), links: p.links.split('\n') })).profile; setMsg(r.on ? `Public: ${window.location.origin}/p/${r.slug}` : 'Saved (private).'); } catch (e) { setMsg(e.message); } };
  return (
    <Box title="My public profile">
      <input placeholder="Headline, e.g. React developer" value={p.headline} onChange={(e) => set('headline', e.target.value)} />
      <textarea rows={3} placeholder="About me" value={p.bio} onChange={(e) => set('bio', e.target.value)} />
      <input placeholder="Skills, comma separated" value={p.skills} onChange={(e) => set('skills', e.target.value)} />
      <textarea rows={3} placeholder="Project links (https://…), one per line" value={p.links} onChange={(e) => set('links', e.target.value)} />
      <label className="row"><input type="checkbox" style={{ width: 'auto' }} checked={!!p.on} onChange={(e) => set('on', e.target.checked)} /> Anyone with the link can see this page</label>
      <div className="row wrap"><button className="btn" onClick={draft}>✨ Write with AI</button><button className="btn primary" onClick={save}>Save</button></div>
      <div className="muted small">AI only uses what you typed. You can ignore it and write everything yourself.</div>
      {msg && <div className="muted small" style={{ wordBreak: 'break-all' }}>{msg}</div>}
    </Box>
  );
}

function Similar() {
  const [rows, setRows] = useState(null);
  const [res, setRes] = useState(null);
  return (
    <Box title="Copy-paste check">
      <select onFocus={async () => !rows && setRows((await api.get('/more/similar')).rows)} onChange={async (e) => e.target.value && setRes(await api.get(`/more/similar/${e.target.value}`))}><option value="">Choose assignment</option>{rows?.map((a) => <option key={a._id} value={a._id}>{a.title}</option>)}</select>
      {res && <div className="muted small">Checked {res.checked} hand-in notes (long ones only). This is a hint, not proof.</div>}
      {res?.pairs.map((p, i) => <div key={i}>{p.a} and {p.b}: <b>{p.score}%</b> alike</div>)}
    </Box>
  );
}

function Voice() {
  const [q, setQ] = useState('');
  const [a, setA] = useState('');
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const listen = () => { const r = new Rec(); r.lang = 'ur-PK'; r.onresult = (e) => setQ(e.results[0][0].transcript); r.start(); };
  const ask = async () => { try { const t = (await api.post('/smart/help', { question: q })).text; setA(t); const u = new SpeechSynthesisUtterance(t.slice(0, 600)); u.lang = 'ur-PK'; window.speechSynthesis?.speak(u); } catch (e) { setA(e.message); } };
  return (
    <Box title="Ask by voice">
      <textarea rows={2} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="row">{Rec && <button className="btn" onClick={listen}>🎤 Speak</button>}<button className="btn" disabled={!q.trim()} onClick={ask}>Ask and listen</button></div>
      {a && <div style={wrap}>{a}</div>}
      {!Rec && <div className="muted small">Voice typing is not supported in this browser. Typing works.</div>}
    </Box>
  );
}

function Display() {
  const [lang, setLang] = useState(localStorage.getItem('nz_lang') || 'auto');
  const [zoom, setZoom] = useState(localStorage.getItem('nz_zoom') || '1');
  const apply = (z) => { document.body.style.zoom = z; localStorage.setItem('nz_zoom', z); setZoom(z); };
  return (
    <Box title="Language and text size">
      <label>AI reply language<select value={lang} onChange={(e) => { localStorage.setItem('nz_lang', e.target.value); setLang(e.target.value); }}><option value="auto">Same as my question</option><option value="roman">Roman Urdu</option><option value="urdu">اردو</option></select></label>
      <label>Text size<select value={zoom} onChange={(e) => apply(e.target.value)}><option value="1">Normal</option><option value="1.15">Large</option><option value="1.3">Extra large</option></select></label>
    </Box>
  );
}

export function Backup() {
  const [msg, setMsg] = useState('');
  const get = async () => {
    setMsg('Preparing…');
    try {
      const base = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
      const r = await fetch(`${base}/api/more/backup`, { headers: { Authorization: `Bearer ${getToken()}` } });
      if (!r.ok) throw new Error('Backup failed');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(await r.blob());
      a.download = `nexonez-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setMsg('Downloaded. Keep the file private: it holds everyone’s data.');
    } catch (e) { setMsg(e.message); }
  };
  return <Box title="Backup"><button className="btn" onClick={get}>Download backup (JSON)</button>{msg && <div className="muted small">{msg}</div>}</Box>;
}

export default function More() {
  const { user } = useAuth();
  const student = user.role === 'student';
  return (
    <>
      <Library student={student} />
      <Kb admin={user.role === 'admin'} />
      {student && <Tool title="Exam revision (mock test on my weak quizzes)" mode="revision" optional hint="Optional: anything to focus on" rows={2} />}
      <Tool title="CV improver" mode="cv" hint="Paste your CV text (no phone number or address)" rows={5} />
      {!student && <Tool title="Meeting notes to action items" mode="actions" hint="Paste meeting notes (no client names)" rows={5} />}
      <Voice />
      <Portfolio />
      {!student && <Similar />}
      {!student && <Tool title="Lecture transcript to notes and quiz" mode="notes" hint="Paste the lecture transcript" rows={5} />}
      {user.role === 'admin' && <><ParentLink /><Tool title="Client proposal writer" mode="proposal" hint="Client requirement (no private details)" rows={4} /></>}
      <Display />
      {user.role === 'admin' && <Backup />}
    </>
  );
}
