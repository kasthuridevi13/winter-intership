import { useCallback, useEffect, useRef, useState } from 'react';
import { modelApi } from '../api/endpoints.js';

/** Loads a model and polls every 1.5s while it is still processing. */
export function useModel(id) {
  const [model, setModel] = useState(null);
  const [error, setError] = useState(null);
  const timer = useRef(null);

  const load = useCallback(async () => {
    try {
      const m = await modelApi.get(id);
      setModel(m);
      setError(null);
      if (m.status === 'processing') timer.current = setTimeout(load, 1500);
    } catch (e) {
      setError(e);
    }
  }, [id]);

  useEffect(() => {
    setModel(null);
    load();
    return () => clearTimeout(timer.current);
  }, [load]);

  return { model, setModel, error, reload: load };
}

/** Fetches a binary GLB (through axios so cookies/refresh work) and re-fetches when `version` changes. */
export function useBuffer(fetcher, version) {
  const [buffer, setBuffer] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let alive = true;
    setError(null);
    fetcher().then((b) => alive && setBuffer(b)).catch((e) => alive && setError(e));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
  return { buffer, error };
}
