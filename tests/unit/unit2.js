const { T } = require("../harness")(process.argv[2]);
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; if (!ok) console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); };

// decoder
const A = "anna.keller@northwind-logistics.example";
for (const s of ["anna.keller (at) northwind-logistics (dot) example", "anna.keller [at] northwind-logistics [dot] example",
  "anna.keller at northwind-logistics dot example", "anna.keller{AT}northwind-logistics{DOT}example", "anna.keller [ät] northwind-logistics [punkt] example",
  "anna.keller-at-northwind-logistics-dot-example", "anna.kellerNOSPAM@northwind-logistics.example", "anna.keller＠northwind-logistics.example",
  "anna.keller <at> northwind-logistics <dot> example", "anna.keller(at)northwind-logistics.example", "Anna.Keller [AT] northwind-logistics [DOT] example"])
  eq("decode " + s, T.findEmails(T.deobfuscate("Contact: " + s + "."), []).map((x) => x.toLowerCase()), [A]);
for (const s of ["We meet at noon.", "Look at me.", "Data at scale.", "Version 2.0 at dot com speed", "Available at our office in Berlin",
  "Point at the dot on the map", "Click at the top dot to start", "Meet me at the station dot com style", "state-of-the-art tools at Siemens", "Reply at your convenience."])
  eq("leave " + s, T.deobfuscate(s), s);

// onPage: model decoded an unknown disguise vs. made one up
const page = "Questions: Anna Keller – anna.keller ~AT~ northwind-logistics ~DOT~ example. Contact Anna at Northwind GmbH, de";
eq("onPage decoded", T.onPage(A, page), true);
eq("onPage invented", T.onPage("anna@northwind.de", page), false);
eq("onPage other domain", T.onPage("anna.keller@gmail.com", page), false);

// checkedDraft
const P2 = { text: "a", emails: [A, "privacy@northwind-logistics.example"] };
const c = T.newConvo();
eq("valid to kept", T.checkedDraft({ to: A, subject: "s", body: "b" }, P2, c).to, A);
eq("invented to -> empty when 2 found", T.checkedDraft({ to: "hr@northwind.example", subject: "s", body: "b" }, P2, c).to, "");
eq("raw disguise from model -> empty when 2 found", T.checkedDraft({ to: "anna.keller [at] x", subject: "s", body: "b" }, P2, c).to, "");
eq("one candidate -> filled", T.checkedDraft({ to: "", subject: "s", body: "b" }, { text: "", emails: [A] }, c).to, A);
eq("unknown disguise decoded by model accepted", T.checkedDraft({ to: A, subject: "s", body: "b" }, { text: page, emails: [] }, c).to, A);
const c2 = T.newConvo(); c2.messages.push({ role: "user", content: "send it to me@private.example" });
eq("user typed address allowed", T.checkedDraft({ to: "me@private.example", subject: "s", body: "b" }, P2, c2).to, "me@private.example");

// plainEmail
eq("plain email found", !!T.plainEmail("Sure, here it is:\n\nDear Ms. Keller,\n\nI am applying for the role.\n\nKind regards,\nHasib"), true);
eq("plain email body starts at greeting", T.plainEmail("Here:\nDear Ms. Keller,\n\nText.\n\nBest,\nH").body.split("\n")[0], "Dear Ms. Keller,");
eq("normal answer not an email", T.plainEmail("Anna Keller handles applications.\nHi there is not a greeting line in this sentence because it goes on and on and on and on."), null);

// intent: phrasings used while building, the earlier unseen set, and a new set written after the rules
const sets = {
  built: [["Whom should I contact about this job, and how?", 0, 0], ["What's the contact email?", 0, 0], ["Summarize this job in 3 bullets.", 0, 0],
    ["How well do I fit this job?", 0, 0], ["What should I mention in my email?", 0, 0], ["Is the email address on the page the right one to apply to?", 0, 1],
    ["Write the application email.", 1, 0], ["Draft a short email to Anna.", 1, 0], ["Can you write me a mail for this?", 1, 0],
    ["Schreib mir eine Bewerbungsmail.", 1, 0], ["Make it shorter.", 1, 1], ["Rewrite it in German.", 1, 1]],
  earlier: [["I want to apply, help me with the email", 1, 0], ["give me an email for this position", 1, 0], ["email the contact person for me", 1, 0],
    ["need a cold email to the professor about PhD openings", 1, 0], ["send a follow up to Anna", 1, 0], ["generate an application mail", 1, 0],
    ["mail for this job pls", 1, 0], ["Kannst du eine E-Mail an die Professorin schreiben?", 1, 0], ["fix the grammar", 1, 1], ["too long, cut it down", 1, 1],
    ["don't mention my thesis", 1, 1], ["change the greeting to Dear Anna", 1, 1], ["tone it down a bit", 1, 1], ["now in english", 1, 1],
    ["make the subject more specific", 1, 1], ["what's the salary?", 0, 0], ["are they hiring internationals?", 0, 0], ["does the professor have funding?", 0, 0],
    ["who do I send my CV to", 0, 0], ["what language should the email be in?", 0, 0], ["explain the requirements in simple words", 0, 0], ["thanks!", 0, 1],
    ["looks good", 0, 1], ["what's wrong with my draft?", 0, 1], ["should I mention my GPA in the email?", 0, 0], ["I wrote the email myself, is the tone ok?", 0, 1],
    ["where is the office?", 0, 0], ["compare this job with my profile", 0, 0], ["is Anna the right person to write to?", 0, 0], ["ok", 0, 1]],
  fresh: [["could you put together an email asking if the position is still open?", 1, 0], ["I'd like to email Prof. Weber about a PhD", 1, 0],
    ["Please prepare my application email", 1, 0], ["let's write to the hiring manager", 1, 0], ["shorter", 1, 1], ["add that I can start in May", 1, 1],
    ["more confident please", 1, 1], ["sign as Dr. Hasib Ahmad", 1, 1], ["Write a thank-you note after my interview", 1, 0], ["Antworte auf Deutsch", 0, 0],
    ["what's the reference number?", 0, 0], ["Do I need a cover letter?", 0, 0], ["Tell me what the team does", 0, 0], ["is the deadline passed?", 0, 1],
    ["what's the best time to send the email?", 0, 0], ["I already sent an email last week", 0, 0], ["great, thanks", 0, 1], ["who is the contact person?", 0, 0],
    ["the email address is wrong", 0, 1], ["Is there a phone number?", 0, 0]]
};
for (const [name, rows] of Object.entries(sets)) {
  let ok = 0; const miss = [];
  for (const [t, want, hd] of rows) { const g = T.wantsDraft(t, !!hd); if (g === !!want) ok++; else miss.push((want ? "missed request: " : "false alarm: ") + t); }
  console.log(`intent ${name}: ${ok}/${rows.length}` + (miss.length ? "\n   " + miss.join("\n   ") : ""));
}
console.log(`\nunit checks: ${pass} passed, ${fail} failed`);
