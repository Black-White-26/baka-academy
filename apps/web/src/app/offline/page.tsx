export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <>
      <h1>You are offline</h1>
      <section className="card">
        <p>
          This page could not be loaded without a network connection. Lessons you have already
          opened will be available offline in a later release. Reconnect and try again.
        </p>
        <p>
          {/* Plain anchor on purpose: retrying needs a full page load, not a client-side transition. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            className="btn btn-primary"
            href="/"
            style={{ display: "inline-flex", alignItems: "center" }}
          >
            Try again
          </a>
        </p>
      </section>
    </>
  );
}
