const { T } = require("../harness")(process.argv[2]);
let pass = 0, fail = 0;
const eq = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); ok ? pass++ : fail++; if (!ok) console.log("FAIL", n, "\n got ", JSON.stringify(g), "\n want", JSON.stringify(w)); };
setTimeout(() => {
  T.state.settings = { profile: "Hasib Ahmad, MSc Computer Science (TU Berlin). SQL, Python, Power BI. Zalando intern." };
  T.state.page = { text: "Junior Data Analyst – Northwind Logistics. Contact Anna Keller.", emails: [] };
  T.state.convo = T.newConvo();
  T.state.files = [{ name: "l.docx", kind: "letter", text: "Dear Mr Schmidt,\n\nI am applying for the Data Engineer role (Ref. SIE-4471) at Siemens Energy. At TU Berlin I built a Kafka pipeline.\n\nBest,\nHasib Ahmad" },
    { name: "l2.docx", kind: "letter", text: "Sehr geehrter Herr Müller,\n\nhiermit bewerbe ich mich auf die Stelle bei der Bosch GmbH. Ich habe Erfahrung mit der Datenanalyse.\n\nMit freundlichen Grüßen\nHasib Ahmad" }];
  eq("clean draft", T.letterLeaks("Dear Ms Keller,\n\nI am applying for the Junior Data Analyst role at Northwind Logistics. At TU Berlin I used SQL and Power BI.\n\nKind regards,\nHasib Ahmad"), []);
  eq("leaky draft", T.letterLeaks("Dear Ms Keller,\n\nAt Siemens Energy I built a Kafka pipeline (SIE-4471). Mr Schmidt liked it.\n\nKind regards,\nHasib"),
    ["sie-4471", "Schmidt", "Engineer".length && "Siemens", "Energy", "Kafka"].filter((x) => x !== true));
  eq("german draft: nouns not flagged, greeting name is", T.letterLeaks("Sehr geehrte Frau Keller,\n\nich bewerbe mich auf die Stelle. Ich habe Erfahrung mit der Datenanalyse, z. B. für Herrn Müller.\n\nMit freundlichen Grüßen"), ["Müller"]);
  T.state.files = [];
  eq("no letters", T.letterLeaks("Siemens"), []);
  console.log(`leak: ${pass} passed, ${fail} failed`);
}, 200);
