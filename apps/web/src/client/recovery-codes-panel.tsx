"use client";

import { useState } from "react";
import { api } from "./api";

export function RecoveryCodesPanel() {
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  async function generate() {
    setError("");
    const r = await api<{ codes: string[] }>("/api/v1/account/recovery-codes", { method: "POST" });
    if (r.ok) setCodes(r.data.codes);
    else setError(r.status === 429 ? "Too many requests. Try again later." : r.detail);
  }
  return (
    <section className="card" aria-labelledby="rc-title">
      <h2 id="rc-title">Recovery codes</h2>
      <p>
        No e-mail service is used, so recovery codes are the only way back into your account if you
        forget your password. Each code works once. Generating new codes cancels the old ones.
      </p>
      <button type="button" className="btn" onClick={generate}>
        {codes ? "Generate new codes" : "Generate recovery codes"}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {codes && (
        <>
          <p role="status">
            <strong>Save these now - they are shown only once.</strong>
          </p>
          <ul className="codes">
            {codes.map((c) => (
              <li key={c}>
                <code>{c}</code>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
