export default function TodayPage() {
  return (
    <>
      <h1>Today</h1>
      <section className="card" aria-labelledby="shell-title">
        <h2 id="shell-title">Sprint 0 shell</h2>
        <p>
          The academy is being built. This installable shell proves deployment, offline fallback and
          the design system. Learning features arrive from Sprint 2.
        </p>
        <p>
          <span className="badge" role="status">
            <span aria-hidden="true">●</span> Free mode - no AI needed
          </span>
        </p>
      </section>
    </>
  );
}
