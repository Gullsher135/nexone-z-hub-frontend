import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useAsync } from '../../lib/useAsync.js';
import { Empty, Loading } from '../../components.jsx';

export default function Coach({ teach = false }) {
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const state = useAsync(() => api.get('/coach'), [tick]);
  const act = async (id, path, body) => {
    setBusy(id); setError('');
    try { await api.post(path, body); setTick((t) => t + 1); } catch (e) { setError(e.message); }
    setBusy('');
  };
  const show = (n) => (n === null ? 'No data' : `${n}%`);

  return (
    <div className="stack">
      <div className="page-head"><h1>Batch coach</h1></div>
      {error && <div className="alert bad" role="alert">{error}</div>}
      <Loading state={state}>
        {state.data?.lates.length > 0 && (
          <section className="panel panel-pad stack">
            <h2>Late reminders waiting for you</h2>
            {state.data.lates.map((l) => (
              <div className="row between wrap" key={l._id}>
                <div className="grow">{l.user?.name}: {l.count} late days</div>
                <button className="btn sm primary" disabled={busy === l._id} onClick={() => act(l._id, `/coach/lates/${l._id}/send`)}>Send polite reminder</button>
                <button className="btn sm" disabled={busy === l._id} onClick={() => act(l._id, `/coach/lates/${l._id}/dismiss`)}>Skip</button>
              </div>
            ))}
          </section>
        )}
        {state.data && (state.data.batches.length === 0 ? <Empty title="No active batches">{teach ? 'No batch is linked to your courses yet.' : 'Add a batch first.'}</Empty> : state.data.batches.map((b) => (
          <section className="panel panel-pad stack" key={b._id}>
            <h2>{b.name}</h2>
            <div className="muted">{b.stats.students} students. Last 30 days: attendance {show(b.stats.attendance)}, quizzes {show(b.stats.quizzes)}, assignments {show(b.stats.assignments)}</div>
            {b.help.length > 0 && <h3>Students who may need help</h3>}
            {b.help.map((s) => (
              <div className="row between wrap" key={s.id}>
                <div className="grow"><b>{s.name}</b><div className="small muted">Attendance {show(s.attendance)}, quizzes {show(s.quizzes)}, missing assignments {s.missing}</div></div>
                <button className="btn sm" disabled={busy === s.id} onClick={() => window.confirm(`Send an encouraging message to ${s.name}?`) && act(s.id, `/coach/${b._id}/nudge/${s.id}`)}>Encourage</button>
              </div>
            ))}
            {b.plan && <p style={{ whiteSpace: 'pre-wrap' }}>{b.plan.plan}</p>}
            {b.plan?.report && <><h3>Weekly report (week of {b.plan.week})</h3><p style={{ whiteSpace: 'pre-wrap' }}>{b.plan.report}</p></>}
            {b.plan?.activities.map((a) => (
              <div className="row between wrap" key={a._id}>
                <div className="grow"><b>{a.title}</b><div className="small">{a.details}</div></div>
                {!teach && <button className="btn sm primary" disabled={a.announced || busy === a._id} onClick={() => window.confirm(`Send "${a.title}" to all students of ${b.name}?`) && act(a._id, `/coach/plans/${b.plan._id}/activities/${a._id}/announce`)}>{a.announced ? 'Announced' : 'Approve and announce'}</button>}
              </div>
            ))}
            {b.plan && (
              <form className="stack" onSubmit={(e) => { e.preventDefault(); act(b.plan._id, `/coach/plans/${b.plan._id}/note`, { note: e.target.note.value }); }}>
                <label>Instructor feedback (used in the next plan, do not type student names)<textarea name="note" rows={2} maxLength={1000} defaultValue={b.plan.note} /></label>
                <button className="btn sm" disabled={busy === b.plan._id}>Save feedback</button>
              </form>
            )}
            {!teach && <button className="btn" disabled={busy === b._id} onClick={() => act(b._id, `/coach/${b._id}/generate`)}>{busy === b._id ? 'Working…' : b.plan ? 'Make a new plan' : 'Make this month’s plan'}</button>}
          </section>
        )))}
      </Loading>
    </div>
  );
}
