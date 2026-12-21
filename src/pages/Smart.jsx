import { useState } from 'react';
import More from './More.jsx';
import { Assist, Calendar, Doubts, Daily, Watch, Templates, Team } from './Extras.jsx';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/useAsync.js';
import { Loading } from '../components.jsx';

const pre = { whiteSpace: 'pre-wrap' };
// Consecutive chosen practice days with a finished session. Today does not break it until it is over.
function streak(plan) {
  const done = new Set(plan.steps.map((s) => s.doneAt).filter(Boolean));
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' });
  let n = 0;
  for (let i = 0; i < 180; i += 1) {
    const d = new Date(Date.now() - i * 864e5);
    const key = fmt.format(d);
    if (done.has(key)) n += 1;
    else if (i > 0 && (!plan.days?.length || plan.days.includes(new Date(`${key}T12:00:00Z`).getUTCDay()))) break;
  }
  return n;
}
function useAct() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn) => {
    setBusy(true); setError('');
    try { await fn(); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  return { busy, run, alert: error && <div className="alert bad" role="alert">{error}</div> };
}

export function LessonHelp({ course, lesson }) {
  const a = useAct();
  const [text, setText] = useState('');
  const ask = (mode) => a.run(async () => setText((await api.post(`/smart/lesson/${course}/${lesson}`, { mode })).text));
  return (
    <div className="stack">
      <div className="row wrap">
        <button className="btn sm" disabled={a.busy} onClick={() => ask('explain')}>✨ Explain this lesson</button>
        <button className="btn sm" disabled={a.busy} onClick={() => ask('practice')}>✨ Practice questions</button>
      </div>
      {a.busy && <div className="muted small">Writing…</div>}
      {a.alert}
      {text && <div style={pre}>{text}</div>}
      <PracticeTest course={course} lesson={lesson} />
    </div>
  );
}

// "Test myself": the AI makes a short multiple-choice test from this lesson. Not saved, not marked, no effect on progress.
// The server keeps the questions different from the teacher's quizzes of the course.
function PracticeTest({ course, lesson }) {
  const a = useAct();
  const [qs, setQs] = useState(null);
  const [pick, setPick] = useState({});
  const [done, setDone] = useState(false);
  const make = () => a.run(async () => {
    const r = await api.post(`/smart/practice/${course}/${lesson}`, { count: 5 });
    setQs(r.questions); setPick({}); setDone(false);
  });
  const score = qs ? qs.filter((q, i) => pick[i] === q.correctIndex).length : 0;
  return (
    <div className="stack">
      <div className="row wrap">
        <button className="btn sm primary" disabled={a.busy} onClick={make}>{a.busy ? 'Making your test…' : qs ? '✨ New practice test' : '✨ Test myself'}</button>
      </div>
      {a.alert}
      {qs && (
        <>
          <div className="muted small">Practice only. Your teacher does not see it, it is not marked, and it does not change your progress. The questions are different from your teacher's quizzes.</div>
          {qs.map((q, i) => (
            <div className="panel panel-pad stack" key={i}>
              <b>{i + 1}. {q.text}</b>
              {q.options.map((o, j) => (
                <label className="row" key={j}>
                  <input type="radio" style={{ width: 'auto' }} name={`practice-${i}`} checked={pick[i] === j} disabled={done} onChange={() => setPick({ ...pick, [i]: j })} />
                  <span className="grow">{o}</span>
                  {done && j === q.correctIndex && <b className="ok-text">Correct</b>}
                  {done && pick[i] === j && j !== q.correctIndex && <b className="error-text">Your answer</b>}
                </label>
              ))}
              {done && q.explanation && <div className="muted small">{q.explanation}</div>}
            </div>
          ))}
          {done
            ? <div className="alert ok" role="status">You got {score} of {qs.length}. Press New practice test for different questions.</div>
            : <div><button className="btn primary" disabled={Object.keys(pick).length < qs.length} onClick={() => setDone(true)}>Check my answers</button>{Object.keys(pick).length < qs.length && <span className="muted small"> Answer every question first.</span>}</div>}
        </>
      )}
    </div>
  );
}

export default function MyPlan({ faculty = false }) {
  const [tick, setTick] = useState(0);
  const state = useAsync(() => api.get('/smart/plan'), [tick]);
  const a = useAct();
  const [goal, setGoal] = useState('');
  const [steps, setSteps] = useState('');
  const [edit, setEdit] = useState({});
  const [level, setLevel] = useState('beginner');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [lesson, setLesson] = useState('');
  const [quiz, setQuiz] = useState([]);
  const plan = state.data?.plan;
  const when = { days: [1, 2, 3, 4, 5], time: '19:00', minutes: 45, weeks: 4, remind: true, ...(plan?.time && { days: plan.days, time: plan.time, minutes: plan.minutes, weeks: plan.weeks, remind: plan.remind, email: plan.email }), ...edit };
  const set = (k, v) => setEdit((e) => ({ ...e, [k]: v }));
  const save = () => a.run(async () => { await api.post('/smart/plan', { ...when, level, goal, steps }); setGoal(''); setSteps(''); setTick((t) => t + 1); });
  return (
    <div className="stack">
      <div className="page-head"><h1>My plan</h1></div>
      <div className="muted small">Uses free Google AI. Do not type personal or client details.</div>
      {a.alert}
      <Loading state={state}>
        {plan && (
          <section className="panel panel-pad stack">
            <h2>{plan.goal}</h2>
            <div className="muted">{plan.steps.filter((s) => s.done).length} of {plan.steps.length} done · 🔥 {streak(plan)} day streak</div>
            <Calendar plan={plan} />
            {!plan.time && <div className="alert bad">Choose your days and time below and press “Update schedule” to get reminders.</div>}
            {plan.steps.map((s) => (
              <label className="row" key={s._id}>
                <input type="checkbox" style={{ width: 'auto' }} checked={s.done} disabled={a.busy} onChange={() => a.run(async () => { await api.post(`/smart/plan/step/${s._id}`); setTick((t) => t + 1); })} />
                <span className="grow">{s.text}</span>
              </label>
            ))}
          </section>
        )}
      </Loading>
      <section className="panel panel-pad stack">
        <h2>{plan ? 'Replace my plan' : 'Make a plan'}</h2>
        <div className="row wrap">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
            <label className="row" key={d}><input type="checkbox" style={{ width: 'auto' }} checked={when.days.includes(i)} onChange={(e) => set('days', e.target.checked ? [...when.days, i] : when.days.filter((x) => x !== i))} />{d}</label>
          ))}
        </div>
        <label>Practice time (Pakistan time)<input type="time" value={when.time} onChange={(e) => set('time', e.target.value)} /></label>
        <label>Minutes per session<input type="number" min={10} max={240} value={when.minutes} onChange={(e) => set('minutes', e.target.value)} /></label>
        <label>Number of weeks<input type="number" min={1} max={12} value={when.weeks} onChange={(e) => set('weeks', e.target.value)} /></label>
        <label className="row"><input type="checkbox" style={{ width: 'auto' }} checked={when.remind} onChange={(e) => set('remind', e.target.checked)} /> Send me reminders</label>
        <label className="row"><input type="checkbox" style={{ width: 'auto' }} checked={!!when.email} onChange={(e) => set('email', e.target.checked)} /> Also by email</label>
        {plan && <button className="btn" disabled={a.busy} onClick={() => a.run(async () => { await api.post('/smart/plan/schedule', when); setTick((t) => t + 1); })}>Update schedule (keeps progress)</button>}
        <input placeholder="Goal, e.g. learn React" value={goal} onChange={(e) => setGoal(e.target.value)} />
        <select value={level} onChange={(e) => setLevel(e.target.value)}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select>
        <textarea rows={3} placeholder="Your own sessions, one per line (leave empty and AI will plan them)" value={steps} onChange={(e) => setSteps(e.target.value)} />
        <button className="btn primary" disabled={a.busy || !goal.trim()} onClick={save}>{plan ? 'Replace plan' : 'Save plan'}</button>
      </section>
      <section className="panel panel-pad stack">
        <h2>Ask for help</h2>
        <textarea rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} />
        <button className="btn" disabled={a.busy || !question.trim()} onClick={() => a.run(async () => setAnswer((await api.post('/smart/help', { question })).text))}>Ask AI</button>
        {answer && <div style={pre}>{answer}</div>}
      </section>
      <Assist />
      <More />
      <Daily />
      <Doubts />
      {faculty && <><Watch /><Templates /></>}
      {faculty && (
        <section className="panel panel-pad stack">
          <h2>Quiz from lesson text</h2>
          <textarea rows={5} maxLength={3000} placeholder="Paste lesson text (up to 3000 characters)" value={lesson} onChange={(e) => setLesson(e.target.value)} />
          <button className="btn" disabled={a.busy || !lesson.trim()} onClick={() => a.run(async () => setQuiz((await api.post('/ai/draft', { type: 'quiz', input: lesson })).questions))}>Make questions</button>
          {quiz.map((q, i) => <div key={i} style={pre}><b>{i + 1}. {q.text}</b>{q.options.map((o, j) => `\n${j === q.correctIndex ? '✔' : '•'} ${o}`).join('')}</div>)}
        </section>
      )}
    </div>
  );
}

const label = (k) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
const show = (v) => (v === null ? 'No data' : typeof v === 'object' ? Object.entries(v).map(([k, n]) => `${k}: ${n}`).join(', ') || 'None' : v);

export function Analyser() {
  const [tick, setTick] = useState(0);
  const state = useAsync(() => api.get('/smart/analysis'), [tick]);
  const a = useAct();
  return (
    <div className="stack">
      <div className="page-head"><h1>AI Analyser</h1></div>
      {a.alert}
      <Team />
      <Watch />
      <Doubts />
      <Loading state={state}>
        {state.data && (
          <>
            <section className="panel panel-pad stack">
              {Object.entries(state.data.stats).map(([k, v]) => <div className="row between wrap" key={k}><span>{label(k)}</span><b>{show(v)}</b></div>)}
            </section>
            <button className="btn primary" disabled={a.busy} onClick={() => a.run(async () => { await api.post('/smart/analysis'); setTick((t) => t + 1); })}>{a.busy ? 'Analysing…' : 'Make growth strategy'}</button>
            {state.data.report && <section className="panel panel-pad"><div className="muted small">Made {new Date(state.data.report.at).toLocaleDateString()}. AI advice: check it before acting.</div><p style={pre}>{state.data.report.value}</p></section>}
          </>
        )}
      </Loading>
    </div>
  );
}
