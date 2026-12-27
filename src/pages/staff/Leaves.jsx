import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useAsync } from '../../lib/useAsync.js';
import { useToast } from '../../lib/toast.jsx';
import { Empty, Field, Loading } from '../../components.jsx';
import { leaveSpan, todayKey } from '../../lib/format.js';

const TONE = { pending: 'warn', approved: 'ok', rejected: 'bad' };
const LABEL = { pending: 'Waiting for approval', approved: 'Approved', rejected: 'Rejected' };

export default function MyLeaves() {
  const toast = useToast();
  const list = useAsync(() => api.get('/leaves/me'), []);
  const blank = () => ({ type: 'casual', part: 'full', half: 'first', startTime: '', endTime: '', fromDate: todayKey(), toDate: todayKey(), reason: '' });
  const team = useAsync(() => api.get('/leaves/team'), []);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.post('/leaves', form.part === 'full' ? form : { ...form, toDate: form.fromDate });
      toast('Leave request sent');
      setForm(blank());
      list.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id) {
    try {
      await api.del(`/leaves/${id}`);
      toast('Request cancelled');
      list.reload();
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  async function answer(l, status) {
    const note = window.prompt(status === 'approved' ? 'Note (optional)' : 'Why are you rejecting it? (optional)', '');
    if (note === null) return;
    try {
      await api.patch(`/leaves/${l._id}/manager`, { status, note });
      toast(status === 'approved' ? 'Sent to the admin' : 'Leave rejected');
      team.reload();
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  return (
    <div className="stack">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>Leave</h1>
          <p className="sub">Ask for time off. If you have a leave manager, they answer first, then the admin.</p>
        </div>
      </div>

      <form className="panel panel-pad stack" onSubmit={submit}>
        <h2>New request</h2>
        {error && <div className="alert bad" role="alert">{error}</div>}
        <div className="form-grid">
          <Field label="Type">
            <select value={form.type} onChange={set('type')}>
              <option value="casual">Casual</option>
              <option value="sick">Sick</option>
              <option value="other">Other</option>
            </select>
          </Field>
          <Field label="Duration">
            <select value={form.part} onChange={set('part')}>
              <option value="full">Full day(s)</option>
              <option value="half">Half day</option>
              <option value="hours">Some hours</option>
            </select>
          </Field>
          <Field label={form.part === 'full' ? 'From' : 'Date'}><input type="date" value={form.fromDate} onChange={set('fromDate')} required /></Field>
          {form.part === 'full' && <Field label="To"><input type="date" value={form.toDate} min={form.fromDate} onChange={set('toDate')} required /></Field>}
          {form.part === 'half' && <Field label="Which half"><select value={form.half} onChange={set('half')}><option value="first">First half</option><option value="second">Second half</option></select></Field>}
          {form.part === 'hours' && <><Field label="From time"><input type="time" value={form.startTime} onChange={set('startTime')} required /></Field><Field label="To time"><input type="time" value={form.endTime} onChange={set('endTime')} required /></Field></>}
          <Field label="Reason" full>
            <textarea value={form.reason} onChange={set('reason')} required placeholder="Tell the admin why you need leave" />
          </Field>
        </div>
        <div><button className="btn primary" disabled={busy}>{busy ? 'Sending...' : 'Send request'}</button></div>
      </form>

      {team.data?.items.length > 0 && (
        <div className="panel">
          <div className="panel-head"><h2>Requests from my team</h2></div>
          {team.data.items.map((l) => {
            const waiting = l.status === 'pending' && l.managerStatus === 'pending';
            return (
              <div className="list-row" key={l._id}>
                <div className="grow">
                  <div style={{ fontWeight: 600 }}>{l.user?.name}<span className="muted small"> · {leaveSpan(l)} · {l.type}</span></div>
                  <div className="muted small">{l.reason}</div>
                </div>
                {waiting ? (
                  <div className="row">
                    <button className="btn sm primary" onClick={() => answer(l, 'approved')}>Approve</button>
                    <button className="btn sm danger" onClick={() => answer(l, 'rejected')}>Reject</button>
                  </div>
                ) : <span className={`chip ${TONE[l.status]}`}>{l.status === 'pending' ? 'With admin' : LABEL[l.status]}</span>}
              </div>
            );
          })}
        </div>
      )}

      <div className="panel">
        <div className="panel-head"><h2>My requests</h2></div>
        <Loading state={list}>
          {list.data && (list.data.items.length === 0 ? (
            <Empty title="No leave requests yet">Your requests will show up here.</Empty>
          ) : (
            list.data.items.map((l) => (
              <div className="list-row" key={l._id}>
                <div className="grow">
                  <div style={{ fontWeight: 600 }}>
                    {leaveSpan(l)}
                    <span className="muted small"> · {l.type}</span>
                  </div>
                  <div className="muted small">{l.reason}</div>
                  {l.reviewNote && <div className="small">Admin note: {l.reviewNote}</div>}
                </div>
                <span className={`chip ${TONE[l.status]}`}>{l.status === 'pending' && l.managerStatus === 'pending' ? 'Waiting for manager' : LABEL[l.status]}</span>
                {l.status === 'pending' && <button className="btn sm" onClick={() => cancel(l._id)}>Cancel</button>}
              </div>
            ))
          ))}
        </Loading>
      </div>
    </div>
  );
}
