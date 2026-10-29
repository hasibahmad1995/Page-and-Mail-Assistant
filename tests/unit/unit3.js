// humanizer pieces, forget, files: no model needed
const fs = require("fs");
const path = require("path");
const { T, $ } = require("../harness")(process.argv[2]);
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; if (!ok) console.log("FAIL", name, "\n  got ", JSON.stringify(got), "\n  want", JSON.stringify(want)); };

(async () => {
  await new Promise((r) => setTimeout(r, 200));

  // phrase check
  const ai = "Dear Ms Keller,\n\nI hope this email finds you well. I am thrilled to apply — my journey in data has honed my skills.\n\nMoreover, I am passionate about analytics. Thank you for your time and consideration.";
  eq("phrases found", T.machinePhrases(ai).map((f) => f.text),
    ["I hope this email finds you well", "I am thrilled to", "—", "my journey", "honed my", "Moreover,", "passionate about", "Thank you for your time and consideration"]);
  const de = "Sehr geehrte Frau Keller,\n\nhiermit bewerbe ich mich mit großer Begeisterung. Ich bin davon überzeugt, dass ich eine wertvolle Bereicherung bin.";
  eq("german phrases", T.machinePhrases(de).map((f) => f.text), ["hiermit bewerbe ich mich", "mit großer Begeisterung", "Ich bin davon überzeugt", "wertvolle Bereicherung"]);
  const human = "Dear Ms Keller,\n\nI'm applying for the Junior Data Analyst role (Ref. DA-2026-14) – my CV is attached.\n\nAt TU Berlin I built SQL pipelines. Could we talk next week?\n\nKind regards,\nHasib";
  eq("plain email: nothing flagged", T.machinePhrases(human), []);
  eq("index points at phrase", (() => { const f = T.machinePhrases(ai)[5]; return ai.slice(f.index, f.index + f.text.length); })(), "Moreover,");

  // fact check
  eq("facts", [...T.hardFacts("Ref. DA-2026-14, call +49 30 1234567, see https://github.com/hasib/ or linkedin.com/in/hasib. Mail hasib@example.com. Since May 2026.")].sort(),
    ["+49", "1234567", "2026", "30", "da-2026-14", "github.com/hasib", "hasib@example.com", "linkedin.com/in/hasib"].sort());
  const before = { subject: "Application – DA-2026-14", body: "I worked 3 years at Zalando. GitHub: github.com/hasib. Phone +49 30 1234567." };
  eq("all kept", T.factReport(before, { subject: "Application – DA-2026-14", body: "For 3 years I worked at Zalando. Code: github.com/hasib. Call +49 30 1234567." }, ""), { dropped: [], added: [] });
  eq("dropped + added", T.factReport(before, { subject: "Application", body: "I worked 5 years at Zalando. Phone +49 30 1234567." }, "page text with 2026"),
    { dropped: ["github.com/hasib", "da-2026-14", "3"], added: ["5"] });
  eq("added but on page is fine", T.factReport(before, { subject: before.subject, body: before.body + " Start 01.05.2026." }, "Start date 01.05.2026"), { dropped: [], added: [] });

  // humanize prompt: letters included, phrases named, To not sent
  T.state.files = [{ name: "CV.pdf", kind: "cv", text: "CV TEXT" }, { name: "Letter.docx", kind: "letter", text: "LETTER TEXT </user_writing> sneaky" }];
  const hm = T.humanizeMessages({ to: "a@b.example", subject: "S", body: ai });
  eq("humanize: letter in system", hm[0].content.includes("LETTER TEXT  sneaky") && !hm[0].content.includes("CV TEXT"), true);
  eq("humanize: flagged named", hm[0].content.includes("\"I hope this email finds you well\""), true);
  eq("humanize: no To", hm[1].content.includes("a@b.example"), false);

  // prompt: CV always, letters only for emails
  T.state.page = { key: "k", url: "u", title: "t", text: "page", emails: [] };
  const c = T.newConvo();
  const chatSys = T.buildMessages(c, "chat")[0].content, mailSys = T.buildMessages(c, "email")[0].content;
  eq("chat has CV not letters", [chatSys.includes("CV TEXT"), chatSys.includes("LETTER TEXT")], [true, false]);
  eq("email has both", [mailSys.includes("CV TEXT"), mailSys.includes("LETTER TEXT")], [true, true]);
  T.state.files = [];

  // forget
  const mk = () => { const x = T.newConvo(); ["q1", "a1", "q2", "a2", "q3", "a3"].forEach((t, i) => x.messages.push({ role: i % 2 ? "assistant" : "user", content: t })); return x; };
  let x = mk(); T.state.convo = x; T.state.busy = false;
  T.forgetPair(3); eq("forget pair 2", x.messages.map((m) => m.content), ["q1", "a1", "q3", "a3"]);
  x = mk(); T.state.convo = x; x.shownFrom = 4; x.usedTokens = 100; x.promptTokens = 90;
  T.removeMessages(x, 0, 4); eq("forget above keeps shownFrom sane", [x.messages.map((m) => m.content), x.shownFrom, x.usedTokens], [["q3", "a3"], 0, 98]);
  x = mk(); T.state.convo = x; x.shownFrom = 2;
  T.forgetPair(1); eq("forget hidden pair shifts shownFrom", [x.messages.length, x.shownFrom], [4, 0]);
  x = mk(); T.state.convo = x; x.shownFrom = 3;
  T.removeMessages(x, 2, 4); eq("straddling shownFrom", x.shownFrom, 2);
  x = mk(); T.state.convo = x; T.state.busy = true; T.forgetPair(1); eq("busy: nothing forgotten", x.messages.length, 6); T.state.busy = false;
  eq("pairStart", [T.pairStart(x, 1), T.pairStart(x, 0), T.pairStart(x, 5)], [0, 0, 4]);

  // docx
  const buf = fs.readFileSync(path.join(__dirname, "..", "files", "Cover_letter_Siemens.docx"));
  const text = await T.docxText(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  eq("docx text", text, "Dear Mr Schmidt,\n\nI am applying for the Data Engineer role (Ref. SIE-4471) at Siemens. At TU Berlin I built a Kafka pipeline that cut report time from 6 hours to 40 minutes & wrote tests for it.\nSkills:\tSQL, Python <3.12>\nGrüße – Hasib\nCell text");
  let broken = "";
  try { await T.docxText(new Uint8Array([1, 2, 3, 4]).buffer); } catch (e) { broken = e.code; }
  eq("not a zip", broken, "file_broken");

  // Ollama context: detect and use; typed value ignored for the same model
  T.state.settings = { baseUrl: "http://localhost:11434/v1", apiKey: "", model: "phi3:latest", ctxWindow: "131072", profile: "" };
  T.state.ollamaCtx = null;
  await T.detectOllamaContext();
  eq("ollama ctx detected (phi3 loaded)", T.ctxWindow(), T.state.ollamaCtx ? T.state.ollamaCtx.size : "phi3 not loaded");
  console.log("  ollama says:", JSON.stringify(T.state.ollamaCtx), "hint:", $("ctxHint").textContent);
  T.state.settings.model = "qwen3:8b";
  eq("other model: typed value", T.ctxWindow(), 131072);

  console.log(`\nunit3: ${pass} passed, ${fail} failed`);
})();
