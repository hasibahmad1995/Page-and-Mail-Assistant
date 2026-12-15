const P = [];

P.push(`<h1>start-server.bat contains</h1>
<div class="box rows">
  <div class="kv r"><b>Kind:</b><span>a Windows batch file: commands that run one after another in a black window</span></div>
  <div class="kv r"><b>Lines:</b><span>22</span></div>
  <div class="kv r"><b>Labels:</b><span><span class="m">:nopython</span>, <span class="m">:failed</span>: places to jump to when something fails</span></div>
  <div class="kv r"><b>Uses:</b><span><span class="m">server/requirements.txt</span>, the list of packages</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it sets up the Python server the first time, then starts it.</p>`);

P.push(`<h1>What happens when you double-click it</h1>
<div class="chain">
  <div class="r">1. go to the folder the file is in <span class="m soft">cd /d "%~dp0"</span></div>
  <div class="arrow draw r">${down(34)}</div>
  <div class="r">2. is there a file <span class="m">server\\.venv\\installed</span>?</div>
  <div class="fork">
    <div class="r">no ${right} create the venv, install the packages, then write <span class="m">installed</span> <span class="soft">(first start, a few minutes)</span></div>
    <div class="r">yes ${right} skip to 3</div>
  </div>
  <div class="arrow draw r">${down(34)}</div>
  <div class="r">3. start the server on <span class="m">127.0.0.1</span>, port <span class="m">8765</span></div>
  <div class="arrow draw r">${down(34)}</div>
  <div class="r">4. it runs until you close the window</div>
</div>`);

P.push(`<h1>Words used here</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>venv</b><span class="what">a private folder with its own Python and packages, here <span class="m">server\\.venv</span>. This project's package versions cannot clash with other projects.</span></div>
  <div class="def r"><b>installed</b><span class="what">an almost empty file. The script writes it only after pip succeeded, so it means "the install finished".</span></div>
  <div class="def r"><b>pip</b><span class="what">Python's tool that downloads and installs packages.</span></div>
  <div class="def r"><b>uvicorn</b><span class="what">the program that runs the server and listens for requests.</span></div>
  <div class="def r"><b>server.main:app</b><span class="what">"the variable <span class="m">app</span> in <span class="m">server/main.py</span>". That variable is the server.</span></div>
  <div class="def r"><b>127.0.0.1 and port 8765</b><span class="what">"this computer only", and the number requests are addressed to.</span></div>
  <div class="def r"><b>||</b><span class="what">"if the command before this fails, do the one after": jump to a label.</span></div>
</div>`);

P.push(`<h1>requirements.txt: the packages</h1>
<p class="r">Each line is a package and its exact version (<span class="m">==</span>), as tested on 25 Nov 2026 with Python 3.14.</p>
<div class="rows" style="margin-top:12px;gap:6px">
  <div class="kv r"><b>server</b><span>fastapi, uvicorn, python-multipart (reads uploaded files), pydantic</span></div>
  <div class="kv r"><b>AI</b><span>langchain-core, langchain-openai, langgraph, openai, httpx</span></div>
  <div class="kv r"><b>text</b><span>regex, pypdf (PDF), python-docx (Word)</span></div>
  <div class="kv r"><b>tests</b><span>pytest, pytest-asyncio, scipy</span></div>
</div>`);

P.push(prob(`"Python was not found. Install Python 3 from https://www.python.org and run this again."`,
  `The <span class="m">py</span> command does not exist on this computer, so the venv could not be created.`,
  `Install Python 3 from python.org, then double-click the file again.`));

P.push(prob(`"Installing the packages failed. Check the internet connection and run this again."`,
  `pip could not download or install a package.`,
  `The lines above that message in the window. They name the package and the reason.`));

P.push(prob(`You closed the window during the first setup.`,
  `The install did not finish, so the file <span class="m">installed</span> was not written.`,
  `Nothing to fix. Double-click again: step 2 finds no <span class="m">installed</span> and runs the setup again.`));

P.push(prob(`The window shows an error about the address 127.0.0.1:8765 being in use.`,
  `A server is already running on port 8765, usually a second copy of this window.`,
  `Close the other window. One server is enough.`));
