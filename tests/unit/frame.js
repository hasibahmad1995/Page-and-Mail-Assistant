const { T } = require("../harness")(process.argv[2]);
let pass = 0, fail = 0;
const eq = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); ok ? pass++ : fail++; if (!ok) console.log("FAIL", n, "\n got ", JSON.stringify(g), "\n want", JSON.stringify(w)); };
const de = "Sehr geehrte Frau Keller,\n\nhiermit bewerbe ich mich auf die Stelle. Ich habe bei Zalando mit SQL gearbeitet und freue mich auf Ihre Antwort.\n\nMit freundlichen Grüßen\nHasib Ahmad";
const en = "Dear Ms Keller,\n\nI am applying for the role. I have worked with SQL at Zalando and I would like to talk to you about this.\n\nKind regards,\nHasib Ahmad\n+49 151 2345678";
eq("lang de", T.langOf(de), "de"); eq("lang en", T.langOf(en), "en"); eq("lang short", T.langOf("Hi there"), "");
eq("frame restored", T.keepFrame(en, "Hi Ms Keller,\n\nI'm applying for the role.\n\nThanks for reading.\n\nBest wishes,\nHasib"),
  "Dear Ms Keller,\n\nI'm applying for the role.\n\nThanks for reading.\n\nKind regards,\nHasib Ahmad\n+49 151 2345678");
eq("frame untouched when same", T.keepFrame(en, en), en);
eq("no closing in rewrite: left alone", T.keepFrame(en, "Dear Ms Keller,\n\nShort."), "Dear Ms Keller,\n\nShort.");
console.log(`frame: ${pass} passed, ${fail} failed`);
