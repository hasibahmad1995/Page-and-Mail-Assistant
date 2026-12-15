const P = [];

P.push(`<h1>server/tests/ contains</h1>
<div class="box rows">
  <div class="kv r"><b>Test files:</b><span>5, with 81 tests</span></div>
  <div class="kv r"><b>Setup:</b><span><span class="m">conftest.py</span>, <span class="m">pytest.ini</span></span></div>
  <div class="kv r"><b>Result:</b><span>80 passed, 1 needs Ollama with phi3 loaded, 29 Nov 2026</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> automatic checks that the server still does what it did.</p>`);

P.push(`<h1>Words used here</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>pytest</b><span class="what">runs every function whose name starts with <span class="m">test_</span>.</span></div>
  <div class="def r"><b>assert</b><span class="what"><span class="m">assert to == ""</span>: if this is false, the test fails and pytest shows both values.</span></div>
  <div class="def r"><b>fixture</b><span class="what">a helper pytest hands to a test by name. A test with a parameter <span class="m">ctx</span> receives the fixture <span class="m">ctx</span>.</span></div>
  <div class="def r"><b>monkeypatch</b><span class="what">replaces a function for the length of one test only.</span></div>
</div>`);

P.push(`<h1>The 5 files</h1>
<div class="rows">
  <div class="kv r"><b>test_addresses</b><span>18: only real addresses go into To; emails found in replies</span></div>
  <div class="kv r"><b>test_api</b><span>18: every endpoint and flow, with a fake model</span></div>
  <div class="kv r"><b>test_files</b><span>6: reading files; Ollama's window (the 1 that needs Ollama)</span></div>
  <div class="kv r"><b>test_humanize</b><span>17: phrases, facts, greeting and sign-off, old-letter warning</span></div>
  <div class="kv r"><b>test_requests</b><span>22: prompt parts, temperature, API key, error texts</span></div>
</div>`);

P.push(`<h1>The fake model</h1>
<p class="r">test_api must test the flows without a real AI: fast, free, and the same result every time.</p>
<div class="chain" style="margin-top:12px">
  <div class="r">monkeypatch replaces <span class="m">llm.call_llm</span> with a fake</div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">the test gives it a list of replies to return, in order</div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">the fake records each call: "tool", "email" or "plain"</div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">the test checks the reply <b>and</b> which calls were made</div>
</div>
<p class="r soft" style="margin-top:8px">Example: test_email_by_tool checks that "reach out to them" makes two calls, "tool" then "email".</p>`);

P.push(`<h1>Setup files</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>conftest.py</b><span class="what"><span class="m">make_ctx(...)</span> builds a request like the panel sends, with defaults for everything not given. Also marks the test that needs Ollama.</span></div>
  <div class="def r"><b>pytest.ini</b><span class="what">tests live in <span class="m">tests/</span>; async tests run by themselves.</span></div>
</div>
<p class="r" style="margin-top:14px"><b>To run</b>, from the <span class="m">server</span> folder:</p>
<p class="r m" style="margin-top:6px">.venv\\Scripts\\python -m pytest -m "not needs_ollama"</p>`);

P.push(`<h1>Tests outside this folder</h1>
<div class="rows" style="gap:8px">
  <p class="r"><b>the panel's JavaScript:</b> <span class="m">tests/unit/panel.js</span>, 15 checks in Node: Forget, what a request to the server carries, the server-not-running notice, the memory bar. Run: <span class="m">node tests/unit/panel.js</span>.</p>
  <p class="r"><b>the real panel in Edge:</b> clicked through by hand, 28 of 28 steps (README).</p>
  <p class="r"><b>real AI quality:</b> <span class="m">tests/answer-or-email-v2/</span>, 122 scored messages, with Ollama.</p>
</div>`);

P.push(prob(`A test fails after you change code.`,
  `The change altered a behaviour a test describes.`,
  `pytest prints the test name, the assert line and both values. Decide: is the code wrong, or should the test change?`));

P.push(prob(`"ModuleNotFoundError: No module named 'server'".`,
  `pytest was run from the wrong folder or with the wrong Python.`,
  `Run it from the server folder with <span class="m">.venv\\Scripts\\python -m pytest</span>.`));
