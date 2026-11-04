// Temperature: sent only to a local server, only when the user typed a number, never by default.
const { T, ctx } = require("../harness")(process.argv[2]);
let pass = 0, fail = 0;
const eq = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); ok ? pass++ : fail++; if (!ok) console.log("FAIL", n, "\n got ", JSON.stringify(g), "\n want", JSON.stringify(w)); };
const LOCAL = "http://localhost:11434/v1";
const msgs = [{ role: "user", content: "hi" }];
const set = (baseUrl, temperature) => ({ baseUrl, model: "m", temperature });

// sentTemperature: the number, or null
eq("local, 0.7", T.sentTemperature(set(LOCAL, "0.7")), 0.7);
eq("local, 0 is a value", T.sentTemperature(set(LOCAL, "0")), 0);
eq("local, spaces", T.sentTemperature(set(LOCAL, " 1.2 ")), 1.2);
eq("local, number not text", T.sentTemperature(set(LOCAL, 0.3)), 0.3);
eq("local, empty", T.sentTemperature(set(LOCAL, "")), null);
eq("local, not set at all", T.sentTemperature({ baseUrl: LOCAL, model: "m" }), null);
eq("local, text", T.sentTemperature(set(LOCAL, "abc")), null);
eq("127.0.0.1 counts as local", T.sentTemperature(set("http://127.0.0.1:8080/v1", "0.4")), 0.4);
eq("cloud, value saved but not sent", T.sentTemperature(set("https://api.openai.com/v1", "0.4")), null);
eq("cloud lookalike host", T.sentTemperature(set("https://localhost.example.com/v1", "0.4")), null);
eq("no URL", T.sentTemperature(set("", "0.4")), null);

// requestBody
eq("body without temperature", T.requestBody(set(LOCAL, ""), msgs), { model: "m", messages: msgs });
eq("body with temperature", T.requestBody(set(LOCAL, "0.7"), msgs), { model: "m", messages: msgs, temperature: 0.7 });
eq("body with tools", T.requestBody(set(LOCAL, ""), msgs, [{ t: 1 }]), { model: "m", messages: msgs, tools: [{ t: 1 }] });
eq("cloud body has no temperature", T.requestBody(set("https://api.openai.com/v1", "0.4"), msgs), { model: "m", messages: msgs });

// the request callLLM really sends (fetch replaced by a recorder)
(async () => {
  await new Promise((r) => setTimeout(r, 200));   // the extension's own start-up (init) finishes first and resets the settings
  let sent = null;
  ctx.fetch = async (url, init) => { if (!init) throw new TypeError("not a chat request"); sent = { url, body: JSON.parse(init.body) }; return { ok: true, text: async () => JSON.stringify({ choices: [{ message: { content: "ok" } }] }) }; };
  T.state.settings = { baseUrl: LOCAL, apiKey: "", model: "m", temperature: "" };
  await T.callLLM(msgs);
  eq("callLLM, default: no temperature field", "temperature" in sent.body, false);
  T.state.settings.temperature = "0.2";
  await T.callLLM(msgs);
  eq("callLLM, local value sent", sent.body.temperature, 0.2);
  T.state.settings = { baseUrl: "https://api.example.com/v1", apiKey: "k", model: "m", temperature: "0.2" };
  await T.callLLM(msgs);
  eq("callLLM, cloud: not sent", "temperature" in sent.body, false);

  // error text: the hint appears only when a temperature was sent
  const err = new T.ApiError(400, "bad request");
  T.state.settings = { baseUrl: LOCAL, apiKey: "", model: "m", temperature: "0.2" };
  eq("hint shown when sent", /clear it in Settings/.test(T.friendlyError(err).text), true);
  T.state.settings.temperature = "";
  eq("hint not shown when empty", /temperature/i.test(T.friendlyError(err).text), false);

  console.log(`temperature: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
