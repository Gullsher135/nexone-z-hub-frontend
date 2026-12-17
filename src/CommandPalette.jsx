import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export function toggleTheme() {
  const root = document.documentElement;
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = next;
  try { localStorage.setItem('nz-theme', next); } catch { /* storage blocked */ }
}

// Ctrl/Cmd+K. Lists only the pages and modules this person already has.
export default function CommandPalette({ items, links }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const close = () => { setOpen(false); setQ(''); setAt(0); };

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((v) => !v); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  if (!open) return null;
  const actions = [
    ...items.filter((i) => !i.sep).map((i) => ({ label: i.label, run: () => navigate(i.to) })),
    ...Object.entries(links).filter(([, to]) => to).map(([key, to]) => ({ label: `Go to ${key[0].toUpperCase()}${key.slice(1)}`, run: () => navigate(to) })),
    ...(items.some((i) => i.to === '/admin/people') ? [{ label: 'Add member (open People)', run: () => navigate('/admin/people') }] : []),
    { label: 'Switch light / dark theme', run: toggleTheme },
  ];
  const list = actions.filter((a) => a.label.toLowerCase().includes(q.toLowerCase()));
  const run = (a) => { if (a) { close(); a.run(); } };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') e.preventDefault();
    if (e.key === 'Enter') { e.preventDefault(); run(list[at]); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setAt((n) => (n + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % (list.length || 1));
    }
  };

  return (
    <div className="overlay" onClick={close}>
      <div className="modal cmdk" role="dialog" aria-modal="true" aria-label="Command palette" onClick={(e) => e.stopPropagation()} onKeyDown={onKeyDown}>
        <input type="search" autoFocus value={q} placeholder="Search pages and actions" aria-label="Search pages and actions" onChange={(e) => { setQ(e.target.value); setAt(0); }} />
        <div role="listbox">
          {list.map((a, n) => (
            <button key={a.label} role="option" aria-selected={n === at} ref={n === at ? (el) => el?.scrollIntoView({ block: 'nearest' }) : null} onClick={() => run(a)}>{a.label}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
