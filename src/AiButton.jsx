import { useState } from 'react';
import { api } from './lib/api.js';

// Makes a draft from what is typed in the form. Nothing is saved until the person saves the form.
export default function AiButton({ type, input, onResult, label = 'Write with AI' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async () => {
    setBusy(true);
    setError('');
    try { onResult(await api.post('/ai/draft', { type, input })); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  return (
    <div className="full" style={{ margin: '8px 0' }}>
      <button type="button" className="btn sm" onClick={go} disabled={busy || !input.trim()}>{busy ? 'Writing…' : `✨ ${label}`}</button>
      <div className="muted small">Uses free Google AI. Do not type personal details. Check the draft before saving.</div>
      {error && <div className="error-text" role="alert">{error}</div>}
    </div>
  );
}
