import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/useAsync.js';
import { useAuth } from '../lib/auth.jsx';
import { Loading } from '../components.jsx';

function useList(path) {
  const [tick, setTick] = useState(0);
  const [error, setError] = useState('');
  const state = useAsync(() => api.get(path), [tick]);
  const act = async (fn) => {
    setError('');
    try { await fn(); setTick((t) => t + 1); return true; } catch (e) { setError(e.message); return false; }
  };
  return { state, act, alert: error && <div className="alert bad" role="alert">{error}</div> };
}
const Box = ({ title, children }) => <section className="panel panel-pad stack"><h2>{title}</h2>{children}</section>;

// One calendar event per unfinished session, on the chosen days. The phone then reminds by itself.
export function Calendar({ plan }) {
  if (!plan.time || !plan.days?.length) return null;
  const download = () => {
    const stamp = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
    const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' });
    const todo = plan.steps.filter((s) => !s.done);
    const events = [];
    for (let i = 0; i < 500 && events.length < todo.length; i += 1) {
      const key = fmt.format(new Date(Date.now() + i * 864e5));
      const start = new Date(`${key}T${plan.time}:00+05:00`);
      if (start < new Date() || !plan.days.includes(new Date(`${key}T12:00:00Z`).getUTCDay())) continue;
      const s = todo[events.length];
      const title = s.text.slice(0, 60).replace(/[\\;,]/g, ' ');
      events.push(['BEGIN:VEVENT', `UID:${s._id}@nexonez`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(+start + plan.minutes * 60000))}`, `SUMMARY:${title}`, 'BEGIN:VALARM', 'TRIGGER:-PT5M', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'END:VALARM', 'END:VEVENT'].join('\r\n'));
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NexoneZ//Plan//EN', ...events, 'END:VCALENDAR'].join('\r\n')], { type: 'text/calendar' }));
    a.download = 'my-plan.ics';
    a.click();
  };
  return <button className="btn sm" onClick={download}>Add to phone calendar</button>;
}

export function Doubts() {
  const { state, act, alert } = useList('/smart/doubts');
  const [text, setText] = useState('');
  const [reply, setReply] = useState({});
  return (
    <Box title="Doubt box">
      <div className="muted small">Everyone signed in can see these.</div>
      {alert}
      <textarea rows={2} placeholder="Ask your question" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn" disabled={!text.trim()} onClick={async () => { if (await act(() => api.post('/smart/doubts', { text }))) setText(''); }}>Post</button>
      <Loading state={state}>
        {state.data?.doubts.map((d) => (
          <details key={d._id}>
            <summary>{d.text} <span className="muted small">({d.by?.name}, {d.answers.length} answers)</span></summary>
            {d.answers.map((x) => <p key={x._id} style={{ whiteSpace: 'pre-wrap' }}><b>{x.ai ? '🤖 AI hint (may be wrong)' : x.by?.name}:</b> {x.text}</p>)}
            <div className="row">
              <input className="grow" placeholder="Your answer" value={reply[d._id] || ''} onChange={(e) => setReply({ ...reply, [d._id]: e.target.value })} />
              <button className="btn sm" onClick={async () => { if (await act(() => api.post(`/smart/doubts/${d._id}`, { text: reply[d._id] }))) setReply({ ...reply, [d._id]: '' }); }}>Reply</button>
              {d.canDelete && <button className="btn sm" onClick={() => window.confirm('Delete this question?') && act(() => api.del(`/smart/doubts/${d._id}`))}>Delete</button>}
            </div>
          </details>
        ))}
      </Loading>
    </Box>
  );
}

export function Daily() {
  const { user } = useAuth();
  const [f, setF] = useState({ done: '', blocked: '' });
  const [msg, setMsg] = useState('');
  if (!['employee', 'intern'].includes(user.role)) return null;
  return (
    <Box title="Daily update">
      <input placeholder="What did you do today?" value={f.done} onChange={(e) => setF({ ...f, done: e.target.value })} />
      <input placeholder="Where are you stuck? (optional)" value={f.blocked} onChange={(e) => setF({ ...f, blocked: e.target.value })} />
      <button className="btn" disabled={!f.done.trim()} onClick={async () => { try { await api.post('/smart/daily', f); setMsg('Sent to admin.'); } catch (e) { setMsg(e.message); } }}>Send</button>
      {msg && <div className="muted small">{msg}</div>}
    </Box>
  );
}

export function Watch() {
  const { state } = useList('/smart/watch');
  const show = (v, unit) => (v === null ? '-' : `${v}${unit}`);
  return (
    <Box title="Student weekly summary">
      <Loading state={state}>
        {state.data?.rows.map((r) => <div className="row between wrap" key={r._id}><span>{r.risk ? '⚠️ ' : ''}{r.name}</span><span className="small">Attendance {show(r.attendance, '%')} · Quiz {show(r.quiz, '%')} · Practice this week {show(r.practice, '')}</span></div>)}
      </Loading>
    </Box>
  );
}

export function Templates() {
  const { state, act, alert } = useList('/smart/templates');
  const [text, setText] = useState('');
  const items = state.data?.items || [];
  const save = (next) => act(() => api.post('/smart/templates', { items: next }));
  return (
    <Box title="Feedback templates">
      {alert}
      {items.map((t, i) => <div className="row" key={`${i}-${t}`}><span className="grow">{t}</span><button className="btn sm" onClick={() => navigator.clipboard.writeText(t)}>Copy</button><button className="btn sm" onClick={() => save(items.filter((_, j) => j !== i))}>Remove</button></div>)}
      <input placeholder="New comment you often write" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn" disabled={!text.trim() || !state.data} onClick={async () => { if (await save([...items, text])) setText(''); }}>Add</button>
    </Box>
  );
}

export function Team() {
  const { state, act, alert } = useList('/smart/team');
  const [goal, setGoal] = useState({});
  return (
    <Box title="Team: daily updates and skill plans">
      {alert}
      <Loading state={state}>
        {state.data?.staff.map((s) => (
          <details key={s._id}>
            <summary>{s.name} <span className="muted small">{s.update ? '· update sent' : '· no update'}</span></summary>
            {s.update && <p>{s.update.date}: {s.update.done}{s.update.blocked && <><br /><b>Stuck:</b> {s.update.blocked}</>}</p>}
            <p className="small">{s.plan ? `${s.plan.goal} (${s.plan.done}/${s.plan.total})` : 'No plan yet'}</p>
            <div className="row">
              <input className="grow" placeholder="Suggest a skill goal" value={goal[s._id] || ''} onChange={(e) => setGoal({ ...goal, [s._id]: e.target.value })} />
              <button className="btn sm" onClick={async () => { if (await act(() => api.post('/smart/suggest', { user: s._id, goal: goal[s._id] }))) setGoal({ ...goal, [s._id]: '' }); }}>Send</button>
            </div>
          </details>
        ))}
      </Loading>
    </Box>
  );
}

function useAi() {
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const ask = async (path, body) => {
    setBusy(true);
    try { const r = await api.post(path, body); setText(r.text || ''); return r; } catch (e) { setText(e.message); return null; } finally { setBusy(false); }
  };
  return { busy, text, ask };
}
const wrap = { whiteSpace: 'pre-wrap' };

export function MarkHint({ attempt, question, onUse }) {
  const a = useAi();
  return (
    <div>
      <button type="button" className="btn sm" disabled={a.busy} onClick={async () => { const r = await a.ask(`/smart/mark/${attempt}/${question}`); if (r) onUse({ marks: String(r.marks), feedback: r.feedback }); }}>{a.busy ? 'Checking…' : '✨ Suggest marks'}</button>
      <div className="muted small">{a.text || 'AI only fills the boxes. Check, edit, then save.'}</div>
    </div>
  );
}

export function Why({ attempt, question }) {
  const a = useAi();
  return (
    <div>
      <button type="button" className="btn sm" disabled={a.busy} onClick={() => a.ask(`/smart/why/${attempt}/${question}`)}>{a.busy ? 'Writing…' : '✨ Why is my answer wrong?'}</button>
      {a.text && <div style={wrap}>{a.text}</div>}
    </div>
  );
}

export function Assist() {
  const { user } = useAuth();
  const a = useAi();
  const [topic, setTopic] = useState('');
  const [reply, setReply] = useState('');
  const [task, setTask] = useState('');
  const [steps, setSteps] = useState('');
  const [msg, setMsg] = useState('');
  const b = useAi();
  return (
    <>
      <Box title="Interview practice">
        <input placeholder="Role or topic, e.g. junior React developer" value={topic} onChange={(e) => setTopic(e.target.value)} />
        <button className="btn" disabled={a.busy || !topic.trim()} onClick={() => a.ask('/smart/assist', { mode: 'interview', input: topic })}>Ask me a question</button>
        {a.text && <div style={wrap}>{a.text}</div>}
        {a.text && <textarea rows={3} placeholder="Your answer" value={reply} onChange={(e) => setReply(e.target.value)} />}
        {a.text && <button className="btn" disabled={a.busy || !reply.trim()} onClick={async () => { if (await a.ask('/smart/assist', { mode: 'interview', input: topic, previous: a.text, answer: reply })) setReply(''); }}>Get feedback</button>}
      </Box>
      {user.role !== 'student' && (
        <Box title="Project helper">
          <textarea rows={3} placeholder="Describe the big task (no client names)" value={task} onChange={(e) => setTask(e.target.value)} />
          <button className="btn" disabled={b.busy || !task.trim()} onClick={async () => { const r = await b.ask('/smart/assist', { mode: 'breakdown', input: task }); if (r) setSteps(r.text); }}>Break into steps</button>
          {b.text && <div style={wrap}>{b.text}</div>}
          {steps && <button className="btn sm" onClick={async () => { try { await api.post('/smart/plan/add', { steps }); setSteps(''); setMsg('Added. Reload the page to see them in your plan.'); } catch (e) { setMsg(e.message); } }}>Add to my plan</button>}
          {msg && <div className="muted small">{msg}</div>}
        </Box>
      )}
    </>
  );
}
