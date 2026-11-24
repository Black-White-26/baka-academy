"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PASSWORD_MIN_LENGTH } from "@baka/contracts";
import { api } from "./api";
import { authClient } from "./auth-client";

type Mode = "signin" | "signup" | "recover";

export function LoginForm({
  hasUsers,
  registrationOpen,
}: {
  hasUsers: boolean;
  registrationOpen: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(hasUsers ? "signin" : "signup");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setNotice("");
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "");
    const password = String(f.get("password") ?? "");
    setBusy(true);
    try {
      if (mode === "signin") {
        const r = await authClient.signIn.email({ email, password });
        if (r.error)
          return setError(
            r.error.status === 429
              ? "Too many attempts. Wait a few minutes."
              : "Wrong e-mail or password.",
          );
      } else if (mode === "signup") {
        const r = await authClient.signUp.email({
          email,
          password,
          name: String(f.get("name") ?? "").trim() || "Learner",
        });
        if (r.error) return setError(r.error.message ?? "Could not create the account.");
      } else {
        const r = await api("/api/v1/account/recovery", {
          method: "POST",
          json: { email, code: String(f.get("code") ?? ""), newPassword: password },
        });
        if (!r.ok)
          return setError(
            r.status === 429
              ? "Too many attempts. Try again later."
              : "Invalid e-mail or recovery code.",
          );
        setNotice("Password changed. Sign in with the new password.");
        setMode("signin");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const title =
    mode === "signin"
      ? "Sign in"
      : mode === "signup"
        ? hasUsers
          ? "Create account"
          : "Set up your academy"
        : "Recover access";
  return (
    <section
      className="card"
      aria-labelledby="auth-title"
      style={{ maxWidth: 440, margin: "0 auto" }}
    >
      <h1 id="auth-title">{title}</h1>
      {!hasUsers && (
        <p className="badge" role="note">
          First run: this creates the owner account.
        </p>
      )}
      <form onSubmit={onSubmit} className="form">
        {mode === "signup" && (
          <label>
            Name
            <input name="name" autoComplete="name" required maxLength={60} />
          </label>
        )}
        <label>
          E-mail
          <input name="email" type="email" autoComplete="email" required />
        </label>
        {mode === "recover" && (
          <label>
            Recovery code
            <input name="code" autoComplete="one-time-code" required placeholder="XXXXX-XXXXX" />
          </label>
        )}
        <label>
          {mode === "recover" ? "New password" : "Password"}
          <input
            name="password"
            type="password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            maxLength={128}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
          />
        </label>
        {mode !== "signin" && <small>At least {PASSWORD_MIN_LENGTH} characters.</small>}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Please wait…" : title}
        </button>
      </form>
      <p className="links">
        {mode !== "signin" && hasUsers && (
          <button type="button" className="linklike" onClick={() => setMode("signin")}>
            Back to sign in
          </button>
        )}
        {mode === "signin" && registrationOpen && (
          <button type="button" className="linklike" onClick={() => setMode("signup")}>
            Create an account
          </button>
        )}
        {mode === "signin" && (
          <button type="button" className="linklike" onClick={() => setMode("recover")}>
            Use a recovery code
          </button>
        )}
      </p>
    </section>
  );
}
