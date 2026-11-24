"use client";

import { useState, type FormEvent } from "react";
import { CORRECTION_TIMINGS, ENGLISH_VARIANTS, TEACHER_IDS, type Profile } from "@baka/contracts";
import { api } from "./api";

const TEACHER_LABEL: Record<(typeof TEACHER_IDS)[number], string> = {
  baka: "Baka - angry and sarcastic (default)",
  milo: "Milo - friendly",
  arthur: "Arthur - professional",
  viktor: "Viktor - strict",
};
const TIMING_LABEL: Record<(typeof CORRECTION_TIMINGS)[number], string> = {
  immediate: "Immediately",
  after_sentence: "After each sentence",
  after_conversation: "After the conversation",
};

function zones(current: string): string[] {
  const list =
    typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return list.includes(current) ? list : [current, ...list];
}

export function SettingsForm({ initial }: { initial: Profile }) {
  const [profile, setProfile] = useState(initial);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const num = (k: string) => Number(f.get(k));
    setBusy(true);
    const r = await api<Profile>("/api/v1/profile", {
      method: "PATCH",
      json: {
        version: profile.version,
        displayName: String(f.get("displayName")).trim(),
        timezone: String(f.get("timezone")),
        englishVariant: String(f.get("englishVariant")),
        defaultTeacher: String(f.get("defaultTeacher")),
        correctionIntensity: num("correctionIntensity"),
        humourLevel: num("humourLevel"),
        speakingSpeed: num("speakingSpeed"),
        correctionTiming: String(f.get("correctionTiming")),
        reminderLeadMin: num("reminderLeadMin"),
        graceMin: num("graceMin"),
        minCompletionPct: num("minCompletionPct"),
        checkInRequired: f.get("checkInRequired") === "on",
        transcriptRetentionDays:
          f.get("keepForever") === "on" ? null : num("transcriptRetentionDays"),
      },
    });
    setBusy(false);
    if (r.ok) {
      setProfile(r.data);
      setMsg({ kind: "ok", text: "Settings saved." });
    } else if (r.status === 409) {
      setMsg({
        kind: "error",
        text: "These settings changed elsewhere. Reload the page and try again.",
      });
    } else {
      setMsg({
        kind: "error",
        text: r.errors.map((x) => `${x.path}: ${x.message}`).join("; ") || r.detail,
      });
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="card form"
      aria-labelledby="settings-title"
      key={profile.version}
    >
      <h2 id="settings-title">Teacher and learning</h2>
      <label>
        Display name
        <input name="displayName" defaultValue={profile.displayName} required maxLength={60} />
      </label>
      <label>
        Time zone
        <select name="timezone" defaultValue={profile.timezone}>
          {zones(profile.timezone).map((z) => (
            <option key={z}>{z}</option>
          ))}
        </select>
      </label>
      <label>
        English
        <select name="englishVariant" defaultValue={profile.englishVariant}>
          {ENGLISH_VARIANTS.map((v) => (
            <option key={v} value={v}>
              {v === "en-GB" ? "British" : "American"}
            </option>
          ))}
        </select>
      </label>
      <label>
        Default teacher
        <select name="defaultTeacher" defaultValue={profile.defaultTeacher}>
          {TEACHER_IDS.map((t) => (
            <option key={t} value={t}>
              {TEACHER_LABEL[t]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Correction intensity (0-3)
        <input
          name="correctionIntensity"
          type="number"
          min={0}
          max={3}
          defaultValue={profile.correctionIntensity}
        />
      </label>
      <label>
        Humour level (0-3)
        <input
          name="humourLevel"
          type="number"
          min={0}
          max={3}
          defaultValue={profile.humourLevel}
        />
      </label>
      <label>
        Speaking speed (0.5-1.5)
        <input
          name="speakingSpeed"
          type="number"
          min={0.5}
          max={1.5}
          step={0.1}
          defaultValue={profile.speakingSpeed}
        />
      </label>
      <label>
        Correction timing
        <select name="correctionTiming" defaultValue={profile.correctionTiming}>
          {CORRECTION_TIMINGS.map((t) => (
            <option key={t} value={t}>
              {TIMING_LABEL[t]}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>Class attendance rules</legend>
        <label>
          Reminder before class (minutes, 0-120)
          <input
            name="reminderLeadMin"
            type="number"
            min={0}
            max={120}
            defaultValue={profile.reminderLeadMin}
          />
        </label>
        <label>
          Check-in grace (minutes, 0-30)
          <input name="graceMin" type="number" min={0} max={30} defaultValue={profile.graceMin} />
        </label>
        <label>
          Minimum completion (%, 50-100)
          <input
            name="minCompletionPct"
            type="number"
            min={50}
            max={100}
            defaultValue={profile.minCompletionPct}
          />
        </label>
        <label className="check">
          <input name="checkInRequired" type="checkbox" defaultChecked={profile.checkInRequired} />{" "}
          Check-in required
        </label>
      </fieldset>
      <fieldset>
        <legend>Privacy</legend>
        <label>
          Keep conversation transcripts (days)
          <input
            name="transcriptRetentionDays"
            type="number"
            min={1}
            max={3650}
            defaultValue={profile.transcriptRetentionDays ?? 90}
          />
        </label>
        <label className="check">
          <input
            name="keepForever"
            type="checkbox"
            defaultChecked={profile.transcriptRetentionDays === null}
          />{" "}
          Keep transcripts until I delete them
        </label>
        <small>Raw audio is never stored.</small>
      </fieldset>
      {msg && (
        <p
          role={msg.kind === "error" ? "alert" : "status"}
          className={msg.kind === "error" ? "error" : ""}
        >
          {msg.text}
        </p>
      )}
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? "Saving…" : "Save settings"}
      </button>
    </form>
  );
}
