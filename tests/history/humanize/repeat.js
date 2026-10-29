// Press Humanize 3 times in a row; track flagged phrases removed / newly added per round.
const [, , SRC, MODEL = "phi3:latest", REPS = "2", ROUNDS = "3"] = process.argv;
const { T, $ } = require("../../harness")(SRC);

const PAGE = "Junior Data Analyst (m/f/d) – Ref. DA-2026-14\nNorthwind Logistics GmbH, Berlin\nYour tasks: Power BI dashboards, SQL queries.\nQuestions and applications: Anna Keller – anna.keller [at] northwind-logistics [dot] example";
const PROFILE = "Hasib Ahmad, MSc Computer Science (TU Berlin, 2024). SQL, Python, Power BI. Data intern at Zalando 2023: Power BI dashboards for 12 teams. hasib@example.com, github.com/hasib, +49 151 2345678.";
const DRAFTS = {
  en: { subject: "Application for Junior Data Analyst – Hasib Ahmad (DA-2026-14)", body:
    "Dear Ms Keller,\n\nI hope this email finds you well. I am thrilled to apply for the Junior Data Analyst position (Ref. DA-2026-14) at Northwind Logistics — a unique opportunity that aligns perfectly with my passion for data.\n\nThroughout my academic journey at TU Berlin, I honed my skills in SQL and Python. Moreover, during my internship at Zalando in 2023, I showcased my ability to deliver Power BI dashboards for 12 teams, which underscores my commitment to excellence.\n\nI am confident that my skills would make me a valuable asset to your dynamic team. You can find my work at github.com/hasib.\n\nThank you for your time and consideration. I look forward to the opportunity to discuss my application.\n\nKind regards,\nHasib Ahmad\nhasib@example.com | +49 151 2345678" },
  de: { subject: "Bewerbung als Junior Data Analyst – Ref. DA-2026-14", body:
    "Sehr geehrte Frau Keller,\n\nhiermit bewerbe ich mich mit großer Begeisterung auf die Stelle als Junior Data Analyst (Ref. DA-2026-14). Ich bin davon überzeugt, dass ich eine wertvolle Bereicherung für Ihr dynamisches Team wäre.\n\nWährend meines Masterstudiums an der TU Berlin habe ich SQL und Python intensiv genutzt. Bei Zalando habe ich 2023 Power-BI-Dashboards für 12 Teams erstellt — eine spannende Herausforderung.\n\nIch freue mich darauf, von Ihnen zu hören.\n\nMit freundlichen Grüßen\nHasib Ahmad\n+49 151 2345678" }
};
const key = (p) => p.text.toLowerCase();

(async () => {
  await new Promise((r) => setTimeout(r, 200));
  const sum = {};
  for (let rep = 0; rep < Number(REPS); rep++) for (const [lang, d] of Object.entries(DRAFTS)) {
    T.state.settings = { baseUrl: "http://localhost:11434/v1", apiKey: "", model: MODEL, ctxWindow: "", profile: PROFILE };
    T.state.files = [];
    const text = T.deobfuscate(PAGE);
    T.state.page = { key: "k", url: "u", title: "Junior Data Analyst", text, emails: T.findEmails(text, []) };
    T.state.convo = T.newConvo({ to: "anna.keller@northwind-logistics.example", subject: d.subject, body: d.body });
    T.state.busy = false;
    let prev = new Set(T.machinePhrases(d.body).map(key));
    const counts = [prev.size];
    const added = [];
    const t0 = Date.now();
    let warnings = 0;
    for (let r = 0; r < Number(ROUNDS); r++) {
      const c = T.state.convo;
      $("draftTo").value = c.draft.to; $("draftSubject").value = c.draft.subject; $("draftBody").value = c.draft.body;
      $("draftStatus").textContent = ""; $("noticeText").textContent = "";
      await T.humanizeDraft();
      const now = new Set(T.machinePhrases(T.state.convo.draft.body).map(key));
      [...now].filter((p) => !prev.has(p)).forEach((p) => added.push("r" + (r + 1) + ":" + p));
      counts.push(now.size);
      const u = T.state.convo.undo;
      if (u && (u.report.dropped.length || u.report.added.length)) warnings++;
      prev = now;
    }
    const line = { lang, counts: counts.join("→"), newPhrases: added, factWarnings: warnings, secs: Math.round((Date.now() - t0) / 1000) };
    console.log(JSON.stringify(line));
    const s = (sum[lang] ||= { start: 0, r1: 0, last: 0, added: 0, runs: 0, cleanAtEnd: 0 });
    s.start += counts[0]; s.r1 += counts[1]; s.last += counts[counts.length - 1]; s.added += added.length; s.runs++; s.cleanAtEnd += counts[counts.length - 1] === 0;
    if (rep === 0) console.log("--- final:\n" + T.state.convo.draft.body + "\n---");
  }
  console.log("SUMMARY " + MODEL + " " + JSON.stringify(sum));
})();
