// US-010 spike: compare Luxon and the Temporal polyfill on the DST rule from ADR-011:
//   nonexistent local time -> shift forward; ambiguous local time -> first occurrence.
import { DateTime } from "luxon";
import { Temporal } from "@js-temporal/polyfill";

const cases = [
  ["NY spring gap 02:30", "America/New_York", [2027, 3, 14, 2, 30], "2027-03-14T07:30:00Z"],
  ["NY fall overlap 01:30", "America/New_York", [2027, 11, 7, 1, 30], "2027-11-07T05:30:00Z"],
  ["Paris spring gap 02:30", "Europe/Paris", [2027, 3, 28, 2, 30], "2027-03-28T01:30:00Z"],
  ["Paris fall overlap 02:30", "Europe/Paris", [2027, 10, 31, 2, 30], "2027-10-31T00:30:00Z"],
  ["Sydney spring gap 02:30", "Australia/Sydney", [2027, 10, 3, 2, 30], "2027-10-02T16:30:00Z"],
  [
    "Lord Howe (30-min) gap 02:15",
    "Australia/Lord_Howe",
    [2027, 10, 3, 2, 15],
    "2027-10-02T15:45:00Z",
  ],
  [
    "Lord Howe (30-min) overlap 01:45",
    "Australia/Lord_Howe",
    [2027, 4, 4, 1, 45],
    "2027-04-03T14:45:00Z",
  ],
  ["Weekly 19:00 NY before DST", "America/New_York", [2027, 3, 7, 19, 0], "2027-03-08T00:00:00Z"],
  ["Weekly 19:00 NY after DST", "America/New_York", [2027, 3, 14, 19, 0], "2027-03-14T23:00:00Z"],
  ["Leap day 10:00 Paris", "Europe/Paris", [2028, 2, 29, 10, 0], "2028-02-29T09:00:00Z"],
  ["Series moved to Paris, summer", "Europe/Paris", [2027, 6, 1, 19, 0], "2027-06-01T17:00:00Z"],
  ["Series moved to NY, summer", "America/New_York", [2027, 6, 1, 19, 0], "2027-06-01T23:00:00Z"],
  ["UTC+14 Kiritimati 23:30", "Pacific/Kiritimati", [2027, 1, 1, 23, 30], "2027-01-01T09:30:00Z"],
  ["UTC-12 Etc/GMT+12 00:30", "Etc/GMT+12", [2027, 1, 1, 0, 30], "2027-01-01T12:30:00Z"],
];

const fmtLuxon = (dt) => dt.toUTC().toISO({ suppressMilliseconds: true }).replace("+00:00", "Z");

function luxon([y, mo, d, h, mi], zone) {
  const dt = DateTime.fromObject({ year: y, month: mo, day: d, hour: h, minute: mi }, { zone });
  return fmtLuxon(dt);
}
function temporal([y, mo, d, h, mi], timeZone) {
  const z = Temporal.ZonedDateTime.from(
    { year: y, month: mo, day: d, hour: h, minute: mi, timeZone },
    { disambiguation: "compatible" },
  );
  return z.toInstant().toString().replace(".000", "").replace(/:00Z$/, ":00Z");
}

let lp = 0,
  tp = 0;
const rows = [];
for (const [name, zone, parts, expected] of cases) {
  const l = luxon(parts, zone);
  const t = temporal(parts, zone);
  const lok = l === expected,
    tok = t === expected;
  if (lok) lp++;
  if (tok) tp++;
  rows.push(
    `| ${name} | ${expected} | ${l} ${lok ? "PASS" : "FAIL"} | ${t} ${tok ? "PASS" : "FAIL"} |`,
  );
}
console.log("| Case | Expected (UTC) | Luxon | Temporal polyfill |\n|---|---|---|---|");
console.log(rows.join("\n"));
console.log(`\nLuxon ${lp}/${cases.length}, Temporal polyfill ${tp}/${cases.length}`);

// Can we detect gap/overlap for the schedule editor warning (S-14)?
const gap = Temporal.ZonedDateTime.from(
  { year: 2027, month: 3, day: 14, hour: 2, minute: 30, timeZone: "America/New_York" },
  { disambiguation: "compatible" },
);
let temporalDetects = false;
try {
  Temporal.ZonedDateTime.from(
    { year: 2027, month: 3, day: 14, hour: 2, minute: 30, timeZone: "America/New_York" },
    { disambiguation: "reject" },
  );
} catch {
  temporalDetects = true;
}
const ldt = DateTime.fromObject(
  { year: 2027, month: 3, day: 14, hour: 2, minute: 30 },
  { zone: "America/New_York" },
);
console.log(
  `Temporal detects gap via disambiguation:'reject': ${temporalDetects}; Luxon shifted hour to ${ldt.hour} (detect by comparing with requested hour)`,
);
console.log(`gap resolved by Temporal to local hour ${gap.hour}`);
