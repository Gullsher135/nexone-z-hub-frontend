import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useAsync } from '../../lib/useAsync.js';
import { useToast } from '../../lib/toast.jsx';
import { Field, Loading, Modal } from '../../components.jsx';
import { ROLE_LABEL, fmtDate, rs } from '../../lib/format.js';

function SalaryForm({ person, onClose, onSaved }) {
  const toast = useToast();
  const [base, setBase] = useState(person.profile?.base ?? '');
  const [allow, setAllow] = useState(person.profile?.allowances?.map((a) => ({ ...a })) || []);
  const [salaryFrom, setSalaryFrom] = useState(person.profile?.salaryFrom || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { await api.put(`/pay/salaries/${person._id}`, { base: Number(base), salaryFrom: salaryFrom || undefined, allowances: allow.map((a) => ({ ...a, amount: Number(a.amount) })) }); toast('Salary saved'); onSaved(); } catch (err) { setError(err.message); setBusy(false); }
  }
  return (
    <Modal title={`Salary: ${person.name}`} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" form="sal-form" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button></>}>
      <form id="sal-form" className="stack" onSubmit={save}>
        {error && <div className="alert bad" role="alert">{error}</div>}
        <Field label="Monthly salary (Rs)"><input type="number" min="1" value={base} onChange={(e) => setBase(e.target.value)} required autoFocus /></Field>
        <Field label="Salary starts on (optional)" hint={`Leave empty to pay from the joining date${person.joiningDate ? ` (${fmtDate(person.joiningDate)})` : ''}. Set a later date if salary should start after a probation or trial.`}>
          <input type="date" value={salaryFrom} onChange={(e) => setSalaryFrom(e.target.value)} />
        </Field>
        <div><b>Allowances</b> <span className="muted small">(fixed amounts added every month)</span></div>
        {allow.map((a, n) => (
          <div className="ins-row two" key={n}>
            <input type="text" placeholder="e.g. Transport" value={a.label} onChange={(e) => setAllow(allow.map((x, k) => (k === n ? { ...x, label: e.target.value } : x)))} aria-label="Allowance name" />
            <input type="number" min="1" placeholder="Rs" value={a.amount} onChange={(e) => setAllow(allow.map((x, k) => (k === n ? { ...x, amount: e.target.value } : x)))} aria-label="Allowance amount" />
            <button type="button" className="btn sm ghost" onClick={() => setAllow(allow.filter((_, k) => k !== n))}>Remove</button>
          </div>
        ))}
        <div><button type="button" className="btn sm" onClick={() => setAllow([...allow, { label: '', amount: '' }])}>Add allowance</button></div>
        <p className="muted small">Absent days (no attendance and no approved leave) are deducted automatically at payroll: salary divided by the period's working days, per absent day. For someone who joined in the middle of a period, the days before they joined are handled by the payroll rules on this page.</p>
      </form>
    </Modal>
  );
}

const FIRST = {
  prorate: 'Pay only for the working days since joining (recommended)',
  full: 'Pay the full month, even if they joined in the middle',
  skip: 'Pay nothing for the part-month; salary starts with the next period',
};

// How salary periods work. Set once, at the start (it cannot change after payslips exist).
function Rules({ rules, onSaved }) {
  const toast = useToast();
  const [cycleDay, setCycleDay] = useState(rules.cycleDay);
  const [firstPeriod, setFirstPeriod] = useState(rules.firstPeriod);
  const [busy, setBusy] = useState(false);
  const dirty = cycleDay !== rules.cycleDay || firstPeriod !== rules.firstPeriod;
  async function save() {
    setBusy(true);
    try { await api.put('/pay/payroll-rules', { cycleDay: Number(cycleDay), firstPeriod }); toast('Payroll rules saved'); onSaved(); } catch (e) { toast(e.message, 'bad'); } finally { setBusy(false); }
  }
  return (
    <div className="panel panel-pad stack" style={{ marginBottom: 16 }}>
      <h2 style={{ margin: 0 }}>Payroll rules</h2>
      <div className="form-grid">
        <Field label="Salary period" hint={Number(cycleDay) === 1 ? 'Every payslip covers the 1st to the last day of the month.' : `Every payslip covers the ${cycleDay}th of one month to the ${cycleDay - 1}th of the next.`}>
          <select value={cycleDay} onChange={(e) => setCycleDay(Number(e.target.value))}>
            <option value={1}>Calendar month (1st to last day)</option>
            {Array.from({ length: 27 }, (_, i) => i + 2).map((d) => <option key={d} value={d}>Starts on day {d}</option>)}
          </select>
        </Field>
        <Field label="Someone who joins in the middle of a period" full>
          <select value={firstPeriod} onChange={(e) => setFirstPeriod(e.target.value)}>
            {Object.entries(FIRST).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
      </div>
      <p className="muted small" style={{ margin: 0 }}>Example: someone joins on 14 Nov. With the first option their November payslip pays only the working days from 14 Nov, and from December every payslip is a full month (1st to last day).</p>
      <div><button className="btn primary" onClick={save} disabled={!dirty || busy}>{busy ? 'Saving...' : 'Save rules'}</button></div>
    </div>
  );
}

export default function Salaries() {
  const state = useAsync(() => api.get('/pay/salaries'), []);
  const [edit, setEdit] = useState(null);
  return (
    <>
      <div className="page-head"><div><h1>Salaries</h1><p className="sub">Set each person's monthly salary and allowances once. Payroll uses them every month.</p></div></div>
      <Loading state={state}>
        {state.data && <Rules key={`${state.data.rules.cycleDay}-${state.data.rules.firstPeriod}`} rules={state.data.rules} onSaved={state.reload} />}
        {state.data && (
          <div className="panel table-wrap">
            <table className="table cards">
              <thead><tr><th>Person</th><th>Role</th><th>Joined</th><th className="r">Monthly salary</th><th className="r">Allowances</th><th className="r"> </th></tr></thead>
              <tbody>{state.data.items.map((p) => (
                <tr key={p._id}>
                  <td className="full"><div className="title" style={{ fontWeight: 600 }}>{p.name}</div><div className="muted small">{p.code}</div></td>
                  <td>{p.designation || ROLE_LABEL[p.role]}</td>
                  <td>{p.joiningDate ? fmtDate(p.joiningDate) : '-'}{p.profile?.salaryFrom && <div className="muted small">pay from {fmtDate(p.profile.salaryFrom)}</div>}</td>
                  <td className="r num">{p.profile ? rs(p.profile.base) : <span className="chip warn">Not set</span>}</td>
                  <td className="r num">{p.profile ? rs(p.profile.allowances.reduce((s, a) => s + a.amount, 0)) : '-'}</td>
                  <td className="r"><button className="btn sm" onClick={() => setEdit(p)}>{p.profile ? 'Edit' : 'Set salary'}</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Loading>
      {edit && <SalaryForm person={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); state.reload(); }} />}
    </>
  );
}
