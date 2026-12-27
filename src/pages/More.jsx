import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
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

// What a person may choose to show from their NexoneZ records. Everything starts switched off.
const SHOW_OPTIONS = {
  student: [['courses', 'My courses and progress'], ['certificates', 'My certificates (with a verify link)'], ['quiz', 'My quiz average'], ['assignments', 'My assignment average'], ['attendance', 'My class attendance'], ['competitions', 'Competitions and awards']],
  teacher: [['courses', 'Courses I teach']],
  other: [['work', 'Tasks I completed at NexoneZ']],
};
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
function previewOf(k, f) {
  if (!f) return '';
  if (k === 'courses') return f.courses?.length ? plural(f.courses.length, 'course') + (f.courses.some((c) => c.percent !== null) ? `, ${f.courses.filter((c) => c.completed).length} completed` : '') : '';
  if (k === 'certificates') return f.certificates?.length ? plural(f.certificates.length, 'certificate') : '';
  if (k === 'quiz') return f.quiz ? `${f.quiz.percent}% over ${plural(f.quiz.count, 'quiz', 'quizzes')}` : '';
  if (k === 'assignments') return f.assignments ? `${f.assignments.percent}% over ${plural(f.assignments.count, 'graded assignment')}` : '';
  if (k === 'attendance') return f.attendance ? `${f.attendance.percent}% over ${plural(f.attendance.classes, 'class', 'classes')}` : '';
  if (k === 'competitions') return f.competitions?.length ? plural(f.competitions.length, 'competition') : '';
  if (k === 'work') return f.work ? `${plural(f.work.tasksDone, 'task')} across ${plural(f.work.projects, 'project')}` : '';
  return '';
}

function Portfolio() {
  const { user } = useAuth();
  const [p, setP] = useState(null);
  const [saved, setSaved] = useState(null); // what is stored on the server: slug, on, blocked
  const [facts, setFacts] = useState(null); // the person's own records, only used on this screen
  const [msg, setMsg] = useState('');
  const [warn, setWarn] = useState('');
  const [qr, setQr] = useState(false);
  const options = SHOW_OPTIONS[user.role] || SHOW_OPTIONS.other;
  if (!p) return <Box title="My public profile"><button className="btn" onClick={async () => { const r = (await api.get('/more/profile')).profile; setP({ on: false, headline: '', bio: '', show: {}, indexable: false, ...r, skills: (r?.skills || []).join(', '), links: (r?.links || []).join('\n') }); setSaved(r ? { slug: r.slug, on: !!r.on, blocked: !!r.blocked, reason: r.blockedReason || '' } : null); api.get('/more/profile/academics').then((a) => setFacts(a.facts), () => {}); }}>Edit my profile</button></Box>;
  const set = (k, v) => setP({ ...p, [k]: v });
  const ticked = options.map(([k]) => k).filter((k) => p.show?.[k]).join(',');
  const url = saved?.slug ? `${window.location.origin}/p/${saved.slug}` : '';
  const live = !!(saved?.on && !saved.blocked);
  // A first draft built only from the ticked parts of the person's own records. It works without AI.
  const fromRecords = async () => {
    const a = await api.get(`/more/profile/academics?use=${ticked}`);
    setFacts(a.facts);
    return a;
  };
  const fill = async () => {
    setMsg('Reading your records…'); setWarn('');
    try {
      const a = await fromRecords();
      if ((p.headline || p.bio) && !window.confirm('Replace the headline and about text you wrote with a draft from your records?')) { setMsg(''); return; }
      setP((x) => ({ ...x, headline: a.draft.headline, bio: a.draft.bio, skills: x.skills || a.draft.skills.join(', ') }));
      setMsg(ticked ? 'Draft built from the records you ticked. Edit it, then press Save.' : 'Tick the parts of your records you want to use (below), then press this again. For now this is a plain draft.');
    } catch (e) { setMsg(e.message); }
  };
  const draft = async () => {
    setMsg('Writing…'); setWarn('');
    try {
      const a = await fromRecords();
      const t = (await api.post('/smart/assist', { mode: 'portfolio', input: `Skills: ${p.skills}\nProjects: ${p.links}\nMy notes: ${p.bio || p.headline}${a.aiFacts ? `\nFacts from my NexoneZ records (true, use only these):\n${a.aiFacts}` : ''}` })).text;
      const h = /headline:\s*(.+)/i.exec(t)?.[1]?.replace(/\*/g, '').trim();
      const b = /bio:\s*([\s\S]+)/i.exec(t)?.[1]?.replace(/\*/g, '').trim();
      setP((x) => ({ ...x, headline: h || x.headline, bio: b || x.bio }));
      setMsg('Draft added above. Edit it, then press Save. Check every line is true.');
    } catch (e) {
      if (/not set up/i.test(e.message)) { // no AI key on this server: use the built-in draft instead
        try { const a = await fromRecords(); setP((x) => ({ ...x, headline: x.headline || a.draft.headline, bio: x.bio || a.draft.bio, skills: x.skills || a.draft.skills.join(', ') })); setMsg('AI is not switched on, so a draft was built from your records instead. Edit it, then press Save.'); } catch (e2) { setMsg(e2.message); }
      } else setMsg(e.message);
    }
  };
  const save = async () => {
    setWarn('');
    try {
      const r = await api.post('/more/profile', { ...p, skills: p.skills.split(','), links: p.links.split('\n') });
      setSaved({ slug: r.profile.slug, on: !!r.profile.on, blocked: !!r.profile.blocked, reason: r.profile.blockedReason || '' });
      if (r.ignored) setP((x) => ({ ...x, links: (r.profile.links || []).join('\n') }));
      setMsg(r.profile.blocked ? 'Saved, but an administrator has turned your public page off.' : r.profile.on ? 'Saved. Your page is public: the link is above.' : 'Saved (private).');
      if (r.ignored) setWarn(`${plural(r.ignored, 'link')} not saved. A link must start with https:// (up to 6 links).`);
    } catch (e) { setMsg(e.message); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(url); setMsg('Link copied.'); } catch { setMsg('Press and hold the link to copy it.'); } };
  return (
    <Box title="My public profile">
      {saved?.blocked && <div className="alert bad">An administrator turned your public page off{saved.reason ? `: ${saved.reason}` : '.'} Visitors cannot open it until it is switched back on.</div>}
      {url && !saved.blocked && (
        <div className="stack" style={{ gap: 8 }}>
          <div className="row wrap"><b>Your public page</b>{live ? <span className="chip ok">Public</span> : <span className="chip muted">Private</span>}</div>
          {live ? (
            <>
              <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Your public page link" />
              <div className="row wrap">
                <button className="btn sm" onClick={copy}>Copy link</button>
                <a className="btn sm" href={url} target="_blank" rel="noreferrer noopener">View my public page</a>
                <button className="btn sm" onClick={() => setQr((v) => !v)}>{qr ? 'Hide QR' : 'Show QR'}</button>
              </div>
              {qr && <div style={{ background: '#fff', padding: 12, borderRadius: 12, width: 'fit-content' }}><QRCodeSVG value={url} size={160} level="M" fgColor="#16143a" /></div>}
            </>
          ) : <div className="muted small">Switch on “Anyone with the link can see this page” below and press Save to share it. Your link stays the same: {url}</div>}
        </div>
      )}
      <input placeholder="Headline, e.g. React developer" value={p.headline} onChange={(e) => set('headline', e.target.value)} />
      <textarea rows={3} placeholder="About me" value={p.bio} onChange={(e) => set('bio', e.target.value)} />
      <input placeholder="Skills, comma separated" value={p.skills} onChange={(e) => set('skills', e.target.value)} />
      <textarea rows={3} placeholder="Project links (https://…), one per line" value={p.links} onChange={(e) => set('links', e.target.value)} />
      <div className="stack" style={{ gap: 6 }}>
        <b>Show from my NexoneZ records</b>
        <div className="muted small">Taken live from the institute’s system, so it is always up to date and genuine. Nothing is shown unless you tick it.</div>
        {options.map(([k, label]) => {
          const pv = previewOf(k, facts);
          return (
            <label className="row" key={k}>
              <input type="checkbox" style={{ width: 'auto' }} checked={!!p.show?.[k]} onChange={(e) => set('show', { ...p.show, [k]: e.target.checked })} />
              <span>{label} <span className="muted small">{facts ? (pv ? `(${pv})` : '(nothing to show yet)') : ''}</span></span>
            </label>
          );
        })}
      </div>
      <label className="row"><input type="checkbox" style={{ width: 'auto' }} checked={!!p.on} onChange={(e) => set('on', e.target.checked)} /> Anyone with the link can see this page</label>
      <label className="row"><input type="checkbox" style={{ width: 'auto' }} checked={!!p.indexable} onChange={(e) => set('indexable', e.target.checked)} /> Let Google and other search engines list this page</label>
      <div className="row wrap"><button className="btn" onClick={fill}>Fill from my records</button><button className="btn" onClick={draft}>✨ Write with AI</button><button className="btn primary" onClick={save}>Save</button></div>
      <div className="muted small">AI only uses what you typed and the records you ticked. You can ignore it and write everything yourself.</div>
      {warn && <div className="alert warn">{warn}</div>}
      {msg && <div className="muted small" style={{ wordBreak: 'break-all' }}>{msg}</div>}
    </Box>
  );
}

// Admin: every public profile, with a switch to turn one off (and back on).
function Profiles() {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const load = async () => { try { setRows((await api.get(`/more/profiles?q=${encodeURIComponent(q)}`)).rows); setMsg(''); } catch (e) { setMsg(e.message); } };
  const flip = async (r) => {
    const turnOff = !r.blocked;
    const reason = turnOff ? window.prompt(`Why is the page of ${r.user.name} being turned off? The person will see this.`, '') : '';
    if (turnOff && reason === null) return;
    try { await api.post(`/more/profiles/${r.user._id}/block`, { blocked: turnOff, reason: reason || '' }); await load(); } catch (e) { setMsg(e.message); }
  };
  return (
    <Box title="Public profiles">
      <div className="row wrap"><input placeholder="Search by name or ID" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} /><button className="btn" onClick={load}>{rows ? 'Search' : 'Show all'}</button></div>
      {msg && <div className="alert bad">{msg}</div>}
      {rows && !rows.length && <div className="muted small">Nobody has made a public profile yet.</div>}
      {rows?.map((r) => (
        <div key={r.user._id} className="row wrap" style={{ justifyContent: 'space-between' }}>
          <div>
            <b>{r.user.name}</b> <span className="muted small">{r.user.code} · {r.user.role}</span>
            <div className="muted small">{r.headline || 'No headline'}{r.blocked && r.blockedReason ? ` · Turned off: ${r.blockedReason}` : ''}</div>
          </div>
          <div className="row wrap">
            {r.blocked ? <span className="chip bad">Turned off by admin</span> : r.on ? <span className="chip ok">Public</span> : <span className="chip muted">Private</span>}
            {r.on && !r.blocked && <a className="btn sm" href={`/p/${r.slug}`} target="_blank" rel="noreferrer noopener">Open</a>}
            <button className="btn sm" onClick={() => flip(r)}>{r.blocked ? 'Turn back on' : 'Turn off'}</button>
          </div>
        </div>
      ))}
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
      {user.role === 'admin' && <><ParentLink /><Profiles /><Tool title="Client proposal writer" mode="proposal" hint="Client requirement (no private details)" rows={4} /></>}
      <Display />
      {user.role === 'admin' && <Backup />}
    </>
  );
}

// The admin's own page for these tools (the parent link, the backup, the knowledge base and the public profiles).
export function AdminTools() {
  return (
    <div className="stack">
      <div className="page-head"><h1>Tools</h1></div>
      <More />
    </div>
  );
}
