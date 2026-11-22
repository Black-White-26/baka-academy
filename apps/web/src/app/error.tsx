"use client";

/** Global error boundary (US-007): plain-language message, retry, no raw error details. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="card" role="alert">
      <h1>Something went wrong</h1>
      <p>The page could not be displayed. Your learning data is safe. Try again.</p>
      {error.digest ? <p className="badge">Reference: {error.digest}</p> : null}
      <p>
        <button type="button" className="btn btn-primary" onClick={reset}>
          Try again
        </button>
      </p>
    </section>
  );
}
