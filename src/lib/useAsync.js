import { useCallback, useEffect, useRef, useState } from 'react';

// Runs an async loader on mount and whenever deps change; exposes reload().
export function useAsync(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const seq = useRef(0);

  const run = useCallback(async () => {
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await loader();
      if (id === seq.current) setState({ data, error: '', loading: false });
    } catch (e) {
      // keep what is already on screen when a later reload fails (sleeping server, short network drop)
      if (id === seq.current) setState((s) => ({ data: s.data, error: e.message, loading: false }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    run();
  }, [run]);

  return { ...state, reload: run };
}
