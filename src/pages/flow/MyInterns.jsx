import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { useAsync } from '../../lib/useAsync.js';
import { useToast } from '../../lib/toast.jsx';
import { Empty, Field, Loading, Modal } from '../../components.jsx';
import { fmtDate } from '../../lib/format.js';
import { KindChip, PRIORITIES } from './shared.jsx';
import { ProjectForm } from './Projects.jsx';
import FlowSearch from './FlowSearch.jsx';

const STATUS = { todo: 'To do', doing: 'In progress', review: 'In review' };

// Give one intern a card in one of the manager's projects. If the intern is not in the project yet they are added.
function GiveWork({ intern, projects, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ project: projects[0]?._id || '', title: '', dueDate: '', priority: 'medium' });
  const [busy, setBusy] = useState(false);
  const proj = projects.find((p) => p._id === f.project);
  const member = proj ? proj.members.includes(String(intern._id)) : true;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save(e) {
    e.preventDefault();
    if (!proj) return;
    setBusy(true);
    try {
      if (!member) await api.patch(`/flow/projects/${proj._id}`, { members: [...proj.members, String(intern._id)] });
      await api.post(`/flow/projects/${proj._id}/items`, { title: f.title, assignee: intern._id, dueDate: f.dueDate || undefined, priority: f.priority, type: 'task' });
      toast(`Card given to ${intern.name}`);
      onDone();
    } catch (err) { toast(err.message, 'bad'); setBusy(false); }
  }
  return (
    <Modal title={`Give work to ${intern.name}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" form="gw-form" disabled={busy || !proj}>{busy ? 'Saving...' : 'Give card'}</button></>}>
      <form id="gw-form" className="stack" onSubmit={save}>
        <Field label="Project"><select value={f.project} onChange={set('project')} required>{projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field>
        {!member && <div className="kind-help">{intern.name} is not in this project yet. They will be added, and told.</div>}
        <Field label="What should they do?"><input type="text" value={f.title} onChange={set('title')} required maxLength={160} autoFocus placeholder="Build the login page" /></Field>
        <div className="grid2">
          <Field label="Due date"><input type="date" value={f.dueDate} onChange={set('dueDate')} /></Field>
          <Field label="Priority"><select value={f.priority} onChange={set('priority')}>{Object.entries(PRIORITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        </div>
      </form>
    </Modal>
  );
}

// Interns and their work, for the admin and for an employee who is the intern manager.
export default function MyInterns() {
  const { user } = useAuth();
  const admin = user.role === 'admin';
  const base = admin ? '/admin/flow' : '/flow';
  const state = useAsync(() => api.get('/flow/interns'), []);
  const [q, setQ] = useState('');
  const [giving, setGiving] = useState(null);
  const [creating, setCreating] = useState(false);
  const d = state.data;
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (d?.interns || []).filter((i) => !t || `${i.name} ${i.code}`.toLowerCase().includes(t));
  }, [d, q]);
  const total = (d?.interns || []).reduce((s, i) => ({ open: s.open + i.open, overdue: s.overdue + i.overdue, done: s.done + i.doneThisWeek }), { open: 0, overdue: 0, done: 0 });
  return (
    <>
      <div className="page-head"><div><h1>{admin ? 'Interns' : 'My interns'}</h1><p className="sub">See what each intern is working on and give them new work.</p></div><button className="btn primary" onClick={() => setCreating(true)}>New project for interns</button></div>
      <div style={{ marginBottom: 12 }}><FlowSearch base={base} /></div>
      <Loading state={state}>
        {d && (
          <div className="stack">
            <div className="panel kpis">
              <div className="kpi"><div className="v">{d.interns.length}</div><div className="l">Interns</div></div>
              <div className="kpi"><div className="v">{total.open}</div><div className="l">Open cards</div></div>
              <div className="kpi"><div className="v" style={total.overdue ? { color: 'var(--bad)' } : undefined}>{total.overdue}</div><div className="l">Overdue</div></div>
              <div className="kpi"><div className="v">{total.done}</div><div className="l">Done this week</div></div>
            </div>
            <input type="search" placeholder="Search interns" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search interns" style={{ maxWidth: 280 }} />
            {shown.length === 0 ? <div className="panel"><Empty title="No interns">Add interns from People first.</Empty></div> : (
              <div className="proj-grid">
                {shown.map((i) => (
                  <div className="panel panel-pad stack" key={i._id} style={{ gap: 10 }}>
                    <div className="row" style={{ gap: 8 }}>
                      <div className="grow"><b>{i.name}</b><div className="muted small">{i.code}{i.designation ? ` · ${i.designation}` : ''}{i.internship.endDate ? ` · until ${fmtDate(i.internship.endDate, true)}` : ''}</div></div>
                      <button className="btn sm primary" onClick={() => setGiving(i)} disabled={d.projects.length === 0} title={d.projects.length === 0 ? 'Make a project first' : ''}>Give work</button>
                    </div>
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <span className="chip muted">{i.open} open</span>
                      {i.overdue > 0 && <span className="chip bad">{i.overdue} overdue</span>}
                      <span className="chip ok">{i.doneThisWeek} done this week</span>
                    </div>
                    {i.projects.length > 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{i.projects.map((p) => <Link key={p._id} className="chip info" to={`${base}/projects/${p._id}`}>{p.name}</Link>)}</div>}
                    {i.cards.length === 0 ? <div className="muted small">{i.open > 0 ? 'Their open cards are in projects you do not lead.' : 'Nothing open right now.'}</div> : (
                      <div className="stack" style={{ gap: 4 }}>
                        {i.cards.map((c) => (
                          <Link key={c._id} to={`${base}/projects/${c.project._id}?item=${c._id}`} className="row small" style={{ gap: 8, color: 'inherit', textDecoration: 'none' }}>
                            <span className="grow">{c.title}<span className="muted"> · {c.project.name}</span></span>
                            <span className={`chip ${c.overdue ? 'bad' : 'muted'}`}>{c.dueDate ? fmtDate(c.dueDate, true) : STATUS[c.status] || c.status}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            {d.projects.length === 0 && <div className="kind-help">You do not have a project for interns yet. Press New project for interns, choose the interns, then give them work.</div>}
          </div>
        )}
      </Loading>
      {giving && d && <GiveWork intern={giving} projects={d.projects} onClose={() => setGiving(null)} onDone={() => { setGiving(null); state.reload(); }} />}
      {creating && <ProjectForm kind="project" manager={!admin} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); state.reload(); }} />}
    </>
  );
}
