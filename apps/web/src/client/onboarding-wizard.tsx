"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ENGLISH_VARIANTS, GOAL_FOCUS, TEACHER_IDS, type Profile } from "@baka/contracts";
import { api } from "./api";

const TEACHERS: Record<(typeof TEACHER_IDS)[number], { name: string; blurb: string }> = {
  baka: {
    name: "Baka",
    blurb: "Angry and sarcastic. Corrections are always accurate; the attitude is for fun.",
  },
  milo: { name: "Milo", blurb: "Friendly and encouraging." },
  arthur: { name: "Arthur", blurb: "Professional and precise." },
  viktor: { name: "Viktor", blurb: "Strict and demanding." },
};
const GOAL_LABEL: Record<(typeof GOAL_FOCUS)[number], string> = {
  work: "Work",
  travel: "Travel",
  study: "Study",
  exams: "Exams",
  conversation: "Conversation",
  fun: "Fun",
};
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const STEPS = ["Goals", "Schedule", "Teacher", "Privacy"] as const;

function allZones(current: string): string[] {
  const list =
    typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return list.includes(current) ? list : [current, ...list];
}

export function OnboardingWizard({ initial }: { initial: Profile }) {
  const router = useRouter();
  const [step, setStep] = useState(Math.min(initial.onboarding.step, 3));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const browserZone =
    typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";

  const [name, setName] = useState(initial.displayName);
  const [focus, setFocus] = useState<string[]>(initial.goals.focus);
  const [days, setDays] = useState<number[]>(initial.weeklyAvailability.map((s) => s.weekday));
  const [start, setStart] = useState(initial.weeklyAvailability[0]?.start ?? "19:00");
  const [minutes, setMinutes] = useState(initial.weeklyAvailability[0]?.minutes ?? 30);
  const [timezone, setTimezone] = useState(
    initial.timezone === "UTC" ? browserZone : initial.timezone,
  );
  const [teacher, setTeacher] = useState<string>(initial.defaultTeacher);
  const [variant, setVariant] = useState<string>(initial.englishVariant);
  const [ack, setAck] = useState(initial.onboarding.privacyAcknowledged);

  async function saveProfileAndStep(next: number): Promise<boolean> {
    setError("");
    setBusy(true);
    const current = await api<Profile>("/api/v1/profile");
    if (!current.ok) {
      setBusy(false);
      setError(current.detail);
      return false;
    }
    const r = await api<Profile>("/api/v1/profile", {
      method: "PATCH",
      json: {
        version: current.data.version,
        displayName: name.trim() || "Learner",
        timezone,
        englishVariant: variant,
        defaultTeacher: teacher,
        goals: { focus },
        weeklyAvailability: days.map((weekday) => ({ weekday, start, minutes })),
      },
    });
    if (!r.ok) {
      setBusy(false);
      setError(r.errors.map((x) => `${x.path}: ${x.message}`).join("; ") || r.detail);
      return false;
    }
    await api("/api/v1/onboarding", { method: "PUT", json: { step: next } });
    setBusy(false);
    return true;
  }

  async function next() {
    if (await saveProfileAndStep(step + 1)) setStep(step + 1);
  }

  async function finish() {
    if (!ack) return setError("Please confirm that you have read the privacy notice.");
    if (!(await saveProfileAndStep(3))) return;
    setBusy(true);
    const ok = await api("/api/v1/onboarding", {
      method: "PUT",
      json: { privacyAcknowledged: true, step: 3 },
    });
    const done = ok.ok ? await api("/api/v1/onboarding/complete", { method: "POST" }) : ok;
    setBusy(false);
    if (!done.ok) return setError(done.detail);
    router.push("/");
    router.refresh();
  }

  async function skipToDefaults() {
    setStep(3);
    await api("/api/v1/onboarding", { method: "PUT", json: { step: 3 } });
  }

  return (
    <section
      className="card"
      aria-labelledby="ob-title"
      style={{ maxWidth: 560, margin: "0 auto" }}
    >
      <h1 id="ob-title">Set up your academy</h1>
      <p aria-live="polite">
        Step {step + 1} of {STEPS.length}: <strong>{STEPS[step]}</strong>
      </p>
      {step === 0 && (
        <div className="form">
          <label>
            What should we call you?
            <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </label>
          <fieldset>
            <legend>What do you want English for?</legend>
            {GOAL_FOCUS.map((g) => (
              <label key={g} className="check">
                <input
                  type="checkbox"
                  checked={focus.includes(g)}
                  onChange={(e) =>
                    setFocus(e.target.checked ? [...focus, g] : focus.filter((x) => x !== g))
                  }
                />{" "}
                {GOAL_LABEL[g]}
              </label>
            ))}
          </fieldset>
        </div>
      )}
      {step === 1 && (
        <div className="form">
          <label>
            Time zone
            <select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
              {allZones(timezone).map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>Which days can you study? (optional)</legend>
            {WEEKDAYS.map((d, i) => (
              <label key={d} className="check">
                <input
                  type="checkbox"
                  checked={days.includes(i + 1)}
                  onChange={(e) =>
                    setDays(
                      e.target.checked ? [...days, i + 1].sort() : days.filter((x) => x !== i + 1),
                    )
                  }
                />{" "}
                {d}
              </label>
            ))}
          </fieldset>
          <label>
            Usual start time
            <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label>
            Minutes per session
            <input
              type="number"
              min={10}
              max={240}
              step={5}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            />
          </label>
        </div>
      )}
      {step === 2 && (
        <div className="form">
          <fieldset>
            <legend>Choose your teacher (you can change it any time)</legend>
            {TEACHER_IDS.map((t) => (
              <label key={t} className="check">
                <input
                  type="radio"
                  name="teacher"
                  checked={teacher === t}
                  onChange={() => setTeacher(t)}
                />
                <span>
                  <strong>{TEACHERS[t].name}</strong> - {TEACHERS[t].blurb}
                </span>
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Spelling</legend>
            {ENGLISH_VARIANTS.map((v) => (
              <label key={v} className="check">
                <input
                  type="radio"
                  name="variant"
                  checked={variant === v}
                  onChange={() => setVariant(v)}
                />{" "}
                {v === "en-GB" ? "British" : "American"}
              </label>
            ))}
          </fieldset>
        </div>
      )}
      {step === 3 && (
        <div className="form">
          <p>
            The academy works without any AI. If you later add a free AI provider (for conversation
            and writing feedback), the text you send is shared with that provider, and some free
            tiers may use submitted content to improve their products. You choose providers and
            consent to each one separately. Conversation transcripts are kept for 90 days by default
            and raw audio is never stored. Level results are estimates, not certification.
          </p>
          <label className="check">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} /> I
            have read and understood this notice.
          </label>
        </div>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="actions">
        {step > 0 && step < 4 && (
          <button type="button" className="btn" disabled={busy} onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
        {step < 3 && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={next}>
            Next
          </button>
        )}
        {step < 3 && (
          <button type="button" className="btn" disabled={busy} onClick={skipToDefaults}>
            Skip to defaults
          </button>
        )}
        {step === 3 && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={finish}>
            Finish setup
          </button>
        )}
      </div>
    </section>
  );
}
