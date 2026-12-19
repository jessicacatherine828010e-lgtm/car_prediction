import { useCallback, useEffect, useState } from "react";

// Tiny data hook: { data, error, loading, reload }
export function useApi(fn) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const load = useCallback(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn().then(
      (data) => live && setState({ data, error: null, loading: false }),
      (error) => live && setState({ data: null, error, loading: false })
    );
    return () => { live = false; };
  }, [fn]);
  useEffect(() => load(), [load]);
  return { ...state, reload: load };
}
