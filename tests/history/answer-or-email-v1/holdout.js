const src = require("fs").readFileSync("intent.js", "utf8");
const grab = (name) => src.match(new RegExp("const " + name + " = (/.*/i);"))[1];
const WRITE_VERB = eval(grab("WRITE_VERB")), EDIT_CMD = eval(grab("EDIT_CMD")), MAILWORD = eval(grab("MAILWORD")), QUESTION_START = eval(grab("QUESTION_START"));
const fn = src.match(/function wantsDraft[\s\S]*?\n}\n/)[0];
eval(fn.replace("function wantsDraft", "global.wantsDraft = function"));
const H = [
  ["I want to apply, help me with the email", true, false],
  ["give me an email for this position", true, false],
  ["email the contact person for me", true, false],
  ["need a cold email to the professor about PhD openings", true, false],
  ["send a follow up to Anna", true, false],
  ["generate an application mail", true, false],
  ["mail for this job pls", true, false],
  ["Kannst du eine E-Mail an die Professorin schreiben?", true, false],
  ["fix the grammar", true, true],
  ["too long, cut it down", true, true],
  ["don't mention my thesis", true, true],
  ["change the greeting to Dear Anna", true, true],
  ["tone it down a bit", true, true],
  ["now in english", true, true],
  ["make the subject more specific", true, true],
  ["what's the salary?", false, false],
  ["are they hiring internationals?", false, false],
  ["does the professor have funding?", false, false],
  ["who do I send my CV to", false, false],
  ["what language should the email be in?", false, false],
  ["explain the requirements in simple words", false, false],
  ["thanks!", false, true],
  ["looks good", false, true],
  ["what's wrong with my draft?", false, true],
  ["should I mention my GPA in the email?", false, false],
  ["I wrote the email myself, is the tone ok?", false, true],
  ["where is the office?", false, false],
  ["compare this job with my profile", false, false],
  ["is Anna the right person to write to?", false, false],
  ["ok", false, true]
];
let ok = 0;
for (const [t, s, d] of H) { const g = wantsDraft(t, d); if (g === s) ok++; else console.log("MISS", JSON.stringify(t), "expected", s, "got", g); }
console.log(ok + "/" + H.length);
