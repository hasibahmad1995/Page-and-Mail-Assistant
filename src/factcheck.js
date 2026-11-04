// Fact check: numbers, codes, addresses and links must survive a rewrite.
import { state } from "./state.js";
import { EMAIL_RE, emailsIn } from "./page.js";

/* ---------- fact check: numbers, codes, addresses and links must survive a rewrite ---------- */
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"'()[\]]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,6}\/[^\s<>"'()[\]]*/gi;

export function hardFacts(text) {
  const out = new Set();
  let t = String(text);
  emailsIn(t).forEach((e) => out.add(e.toLowerCase()));
  t = t.replace(EMAIL_RE, " ");
  (t.match(URL_RE) || []).forEach((u) => out.add(u.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[/.,;:!?]+$/, "")));
  t = t.replace(URL_RE, " ");
  // any word with a digit in it: years, reference codes, phone parts, grades, durations
  (t.match(/\S*\d\S*/g) || []).forEach((w) => {
    const k = w.replace(/^[("'[]+|[)"'\].,;:!?]+$/g, "").toLowerCase();
    if (k) out.add(k);
  });
  return out;
}

// dropped: in the old draft but not the new one; added: in the new draft but nowhere the model could have taken it from
export function factReport(before, after, sources) {
  const oldText = before.subject + "\n" + before.body;
  const newText = after.subject + "\n" + after.body;
  const oldFacts = hardFacts(oldText);
  const newFacts = hardFacts(newText);
  const known = hardFacts(oldText + "\n" + sources);
  // long items also count when they are glued to other text ("Ref.DA-2026-14")
  const inside = (f, text) => f.length >= 5 && text.toLowerCase().includes(f);
  return {
    dropped: [...oldFacts].filter((f) => !newFacts.has(f) && !inside(f, newText)),
    added: [...newFacts].filter((f) => !known.has(f) && !inside(f, oldText + "\n" + sources))
  };
}

// everything the model may legitimately take a number or link from
export function factSources(convo, page) {
  return [page.text, state.settings.profile, ...state.files.map((f) => f.text),
    ...convo.messages.filter((m) => m.role === "user").map((m) => m.content)].join("\n");
}
