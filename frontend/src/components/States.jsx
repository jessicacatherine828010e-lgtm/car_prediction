export function Skeleton({ className = "h-40" }) {
  return <div className={`skeleton ${className}`} aria-hidden />;
}

export function PageLoading({ label = "Loading data" }) {
  return (
    <div className="section space-y-5 py-12" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-12 w-2/3 max-w-md" />
      <div className="grid gap-5 md:grid-cols-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="section py-20">
      <div className="glass mx-auto max-w-xl p-8 text-center" role="alert">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-rose-500/15 text-rose-300">!</div>
        <h2 className="text-xl font-semibold">We couldn't load this page</h2>
        <p className="mt-2 text-slate-400">{error?.message || "Something went wrong."}</p>
        {onRetry && <button onClick={onRetry} className="btn-primary mt-6">Try again</button>}
      </div>
    </div>
  );
}

// Wraps a page: shows skeleton / error / children(data)
export function Async({ state, children }) {
  if (state.loading) return <PageLoading />;
  if (state.error) return <ErrorState error={state.error} onRetry={state.reload} />;
  return children(state.data);
}
