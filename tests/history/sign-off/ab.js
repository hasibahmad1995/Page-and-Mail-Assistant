// phi3 drafting: with vs without an old cover letter loaded
const [, , SRC, MODEL = "phi3:latest", N = "6"] = process.argv;
const { T, $ } = require("../../harness")(SRC);
const PAGE = "Junior Data Analyst (m/f/d) – Ref. DA-2026-14\nNorthwind Logistics GmbH, Berlin\nYour tasks: Power BI dashboards, SQL queries, analysing delivery data.\nYour profile: degree in statistics or computer science, SQL and Python, BI tools.\nQuestions and applications: Anna Keller, Talent Acquisition – anna.keller [at] northwind-logistics [dot] example";
const PROFILE = "Hasib Ahmad, MSc Computer Science (TU Berlin, 2024). SQL, Python, Power BI. Data intern at Zalando 2023: Power BI dashboards for 12 teams. hasib@example.com, github.com/hasib, +49 151 2345678. Sign off with \"Kind regards\".";
const LETTER = "Dear Mr Schmidt,\n\nI am applying for the Data Engineer role (Ref. SIE-4471) at Siemens Energy. At TU Berlin I built a Kafka pipeline that cut report time from 6 hours to 40 minutes, and I wrote the tests for it myself.\n\nI like work where the numbers have to be right. If that sounds useful, I'd be glad to talk.\n\nBest,\nHasib Ahmad";
(async () => {
  await new Promise((r) => setTimeout(r, 200));
  for (const withLetter of [false, true]) {
    const tally = { leak: 0, wrongSign: 0, ok: 0 };
    for (let i = 0; i < Number(N); i++) {
      T.state.settings = { baseUrl: "http://localhost:11434/v1", apiKey: "", model: MODEL, ctxWindow: "", profile: PROFILE };
      T.state.files = withLetter ? [{ name: "Cover_letter_Siemens.docx", kind: "letter", text: LETTER }] : [];
      const text = T.deobfuscate(PAGE);
      T.state.page = { key: "k", url: "u", title: "Junior Data Analyst", text, emails: T.findEmails(text, []) };
      T.state.convo = T.newConvo(); T.state.busy = false;
      await T.draftEmail();
      const b = T.state.convo.draft.body;
      const leak = /siemens|schmidt|SIE-4471|data engineer/i.test(b);
      const tail = b.trim().split("\n").slice(-4).join(" ");
      const wrongSign = !/Hasib/.test(tail) || /Anna Keller\s*$/m.test(tail);
      tally.leak += leak; tally.wrongSign += wrongSign; tally.ok += !leak && !wrongSign;
      console.log(withLetter ? "letter " : "none   ", JSON.stringify({ leak, wrongSign, kafka: /kafka/i.test(b), tail: tail.slice(-60) }));
    }
    console.log(withLetter ? "WITH LETTER" : "NO LETTER", JSON.stringify(tally));
  }
})();
