import { useCallback, useState } from "react";

const KEY = "marque.prediction-history.v1";
const read = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
};

// Prediction history persisted in the browser (newest first, max 25).
export function useHistory() {
  const [items, setItems] = useState(read);
  const persist = (next) => {
    setItems(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };
  const add = useCallback((result) => {
    const entry = { id: `${Date.now()}`, at: new Date().toISOString(), result };
    setItems((prev) => {
      const next = [entry, ...prev].slice(0, 25);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);
  const remove = (id) => persist(items.filter((i) => i.id !== id));
  const clear = () => persist([]);
  return { items, add, remove, clear };
}
