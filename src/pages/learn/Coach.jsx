import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useAsync } from '../../lib/useAsync.js';
import { Empty, Loading } from '../../components.jsx';

export default function Coach({ teach = false }) {
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const state = useAsync(() => api.get('/coach'), [tick]);
  const act = async (id, path) => {
    setBusy(id); setError('');
    try { await api.post(path); setTick((t) => t + 1); } catch (e) { setError(e.message); }
    setBusy('');
  };
  const show = (n) => (n === null ? 'No data' : `${n}%`);

  return (
    <div className="stack">
      <div className="page-head"><h1>Batch coach</h1></div>
      {error && <div className="alert bad" role="alert">{error}</div>}
      <Loading state={state}>
        {state.data && (state.data.batches.length === 0 ? <Empty title="No active batches">{teach ? 'No batch is linked to your courses yet.' : 'Add a batch first.'}</Empty> : state.data.batches.map((b) => (
          <section className="panel panel-pad stack" key={b._id}>
            <h2>{b.name}</h2>
            <div className="muted">{b.stats.students} students. Last 30 days: attendance {show(b.stats.attendance)}, quizzes {show(b.stats.quizzes)}</div>
            {b.plan && <p style={{ whiteSpace: 'pre-wrap' }}>{b.plan.plan}</p>}
            {b.plan?.report && <><h3>Weekly report (week of {b.plan.week})</h3><p style={{ whiteSpace: 'pre-wrap' }}>{b.plan.report}</p></>}
            {b.plan?.activities.map((a) => (
              <div className="row between wrap" key={a._id}>
                <div className="grow"><b>{a.title}</b><div className="small">{a.details}</div></div>
                {!teach && <button className="btn sm primary" disabled={a.announced || busy === a._id} onClick={() => window.confirm(`Send "${a.title}" to all students of ${b.name}?`) && act(a._id, `/coach/plans/${b.plan._id}/activities/${a._id}/announce`)}>{a.announced ? 'Announced' : 'Approve and announce'}</button>}
              </div>
            ))}
            {!teach && <button className="btn" disabled={busy === b._id} onClick={() => act(b._id, `/coach/${b._id}/generate`)}>{busy === b._id ? 'Working…' : b.plan ? 'Make a new plan' : 'Make this month’s plan'}</button>}
          </section>
        )))}
      </Loading>
    </div>
  );
}
