// The panel's own logic, no server or AI needed: Forget, and what a request to the server carries.
const { T, ctx } = require("../harness")(process.argv[2], { noInit: true });
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; if (!ok) console.log("FAIL", name, "\n  got ", JSON.stringify(got), "\n  want", JSON.stringify(want)); };

(async () => {
  // forget (was in unit3.js)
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

  // what a request carries: everything the server needs, nothing the panel keeps for itself
  T.state.settings = { baseUrl: "http://localhost:11434/v1", apiKey: "", model: "m", ctxWindow: "8192", maxPage: "", temperature: "", profile: "me" };
  T.state.page = { key: "k", url: "u", title: "t", text: "page", emails: ["a@b.example"], cutAtRead: false };
  T.state.files = [{ name: "cv.pdf", kind: "cv", text: "CV" }];
  const c = T.newConvo({ to: "", subject: "S", body: "B" });
  c.messages.push({ role: "user", content: "q" }, { role: "assistant", content: "a", offerDraft: true });
  const r = T.requestContext(c);
  eq("request: messages without panel-only fields", r.messages, [{ role: "user", content: "q" }, { role: "assistant", content: "a" }]);
  eq("request: window, page, files", [r.ctxWindow, r.page, r.files], [8192, { title: "t", url: "u", text: "page", emails: ["a@b.example"] }, [{ name: "cv.pdf", kind: "cv", text: "CV" }]]);
  eq("request: the conversation's draft", r.draft.subject, "S");
  eq("request: Humanize sends the text boxes", T.requestContext(c, { to: "", subject: "X", body: "Y" }).draft.subject, "X");
  eq("request: settings sent, Context window left to ctxWindow", Object.keys(r.settings).sort(), ["apiKey", "baseUrl", "maxPage", "model", "profile", "temperature"]);

  // server answers
  ctx.fetch = async () => { throw new TypeError("fetch failed"); };
  let e = null;
  try { await T.post("/chat", {}); } catch (err) { e = err; }
  eq("no server: plain notice", [e instanceof T.ServerError, T.friendlyError(e).kind, /start-server\.bat/.test(T.friendlyError(e).text)], [true, "server", true]);
  ctx.fetch = async () => ({ ok: false, status: 502, json: async () => ({ error: { kind: "setup", text: "Your API key wasn't accepted.", openSettings: true } }) });
  e = null;
  try { await T.post("/chat", {}); } catch (err) { e = err; }
  eq("AI error: the server's text, Settings opened", T.friendlyError(e), { kind: "setup", text: "Your API key wasn't accepted.", openSettings: true });
  ctx.fetch = async () => ({ ok: true, status: 200, json: async () => ({ kind: "answer", text: "hi" }) });
  eq("reply passed on", await T.post("/chat", {}), { kind: "answer", text: "hi" });

  // the token count in the server's reply (camelCase, like every field from the server) feeds the memory bar
  const u = T.newConvo();
  T.recordUsage(u, { promptTokens: 900 }, "x".repeat(40));
  eq("memory bar: server's token count used", [u.promptTokens, u.usedTokens], [900, 910]);

  console.log(`panel: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
