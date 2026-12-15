const P = [];

P.push(`<h1>The 4 kinds of things in a file</h1>
<div class="rows" style="gap:16px">
  <div class="def r"><b>Function</b><span class="what">a named block of steps. It runs only when something calls it.<br><span class="soft">Clicking Send calls the function <span class="m">sendMessage</span>.</span></span></div>
  <div class="def r"><b>Variable</b><span class="what">a name that holds one value while the program runs.<br><span class="soft"><span class="m">text</span> = "ping lena about the deadline for me"</span></span></div>
  <div class="def r"><b>Import</b><span class="what">a line at the top that takes a function or value from another file, so this file can use it.<br><span class="soft"><span class="m">import { post } from "./server.js"</span></span></span></div>
  <div class="def r"><b>Class</b><span class="what">a template that defines one type of object: what data it holds and which functions it has. Used when the program needs many objects of the same type.<br><span class="soft">send.js has none.</span></span></div>
</div>`);

P.push(`<h1>src/send.js contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>3</span></div>
  <div class="kv r"><b>Variables:</b><span>none at the top of the file. Each function creates its own variables while it runs. They disappear when the function ends.</span></div>
  <div class="kv r"><b>Imports:</b><span>17 functions and values from 7 files</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it runs the 3 buttons that need the AI.<br>Send · Draft email · Humanize</p>`);

P.push(`<h1>Inside send.js</h1>
<div class="rows" style="gap:20px">
  <div class="def r"><span><b>Function</b> <span class="hl">sendMessage</span></span>
    <span class="what">${right} runs when you press <b>Send</b>.<br>Sends your message to the server and shows the reply.</span></div>
  <div class="def r"><span><b>Function</b> <span class="hl">draftEmail</span></span>
    <span class="what">${right} runs when you press <b>Draft email</b>.<br>Asks the server for an email and puts it in the draft box.</span></div>
  <div class="def r"><span><b>Function</b> <span class="hl">humanizeDraft</span></span>
    <span class="what">${right} runs when you press <b>Humanize</b>.<br>Asks the server to reword the draft. Keeps the old draft, so Undo can bring it back.</span></div>
</div>
<p class="r soft" style="margin-top:22px">None of the three decides anything. The server decides. These functions send, wait and show.</p>`);

P.push(`<h1>What it borrows (imports)</h1>
<div class="rows">
  <div class="kv r"><b>state.js</b><span>the shared data: current page, current chat, "busy" (true or false)</span></div>
  <div class="kv r"><b>server.js</b><span>builds the request and sends it to the server</span></div>
  <div class="kv r"><b>chat.js</b><span>draws messages in the chat</span></div>
  <div class="kv r"><b>draft.js</b><span>puts the email in the draft box</span></div>
  <div class="kv r"><b>ui.js</b><span>disables and enables buttons, shows notices</span></div>
  <div class="kv r"><b>memory.js</b><span>updates the memory bar</span></div>
  <div class="kv r"><b>page.js</b><span>the "no page loaded" notice</span></div>
</div>`);

P.push(`<h1>When the problem is in another file</h1>
<p class="r">To show your message, sendMessage calls <span class="m">addMessage</span>. That function lives in <b>chat.js</b>.</p>
<div class="chain" style="margin-top:12px">
  <div class="r">Suppose addMessage in chat.js has an error.</div>
  <div class="arrow draw r">${down(40)}</div>
  <div class="r">You press Send. Your message does not appear.</div>
  <div class="arrow draw r">${down(40)}</div>
  <div class="r">The symptom shows up on the Send button.</div>
  <div class="arrow draw r">${down(40)}</div>
  <div class="r">But the faulty code is in chat.js, not in send.js.</div>
</div>
<p class="r" style="margin-top:18px"><b>How to find it:</b> find the step that failed. Find the function that does that step. Open the file that function lives in.</p>`);

P.push(`<h1>When you press Send</h1>
<div class="chain">
  <div class="r">1. read your text <span class="soft">(empty, or busy? stop. Next page.)</span></div>
  <div class="arrow draw r">${down(40)}</div>
  <div class="r">2. set busy = true <span class="soft">(buttons turn grey)</span></div>
  <div class="arrow draw r">${down(40)}</div>
  <div class="r">3. send it to the server at <span class="m">/chat</span> and <b>wait</b></div>
  <div class="arrow draw r">${down(40)}</div>
  <div class="fork">
    <div class="r">an email came back? ${right} draft box</div>
    <div class="r">an answer came back? ${right} chat</div>
    <div class="r">the request failed? ${right} notice <span class="soft">(page 9)</span></div>
  </div>
  <div class="arrow draw r">${down(40)}<span class="lbl soft">always</span></div>
  <div class="r">4. set busy = false <span class="soft">(buttons work again)</span></div>
</div>
<p class="r soft" style="margin-top:12px"><span class="m">/chat</span> is one address on the server. Each address does one job. <span class="m">/draft</span> is the address for Draft email.</p>`);

P.push(`<h1>Empty or busy</h1>
<div class="rows" style="gap:22px">
  <div class="def r"><b>Empty</b><span class="what">The text box has no text, or only spaces. There is nothing to send, so sendMessage stops right at the start.</span></div>
  <div class="def r"><b>Busy</b><span class="what"><span class="m">state.busy</span> is a value that is either true or false.<br>Step 2 sets it to true and disables the buttons: they turn grey and cannot be clicked.<br>The Enter key still calls sendMessage. So sendMessage checks busy itself, and stops if it is true.</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Why "busy" exists:</b> with two requests in flight, the replies come back in whatever order the server finishes them. Both get added to the same chat, so the chat order and the AI's memory of it would be wrong. Busy allows one request at a time.</p>
<p class="r soft" style="margin-top:8px"><span class="m">send.js:14</span></p>`);

P.push(`<h1>Busy is always reset</h1>
<p class="r">Step 2 sets busy = true. Step 4 sets busy = false.</p>
<p class="r" style="margin-top:12px">Step 4 runs <b>always</b>: after a good reply, and after a failed request.</p>
<p class="r" style="margin-top:12px">Without it, one failed request would leave busy = true. The buttons would stay grey until you reopen the panel.</p>
<p class="r" style="margin-top:12px">The code uses <span class="m">finally</span>: a block that runs at the end whether the steps before it worked or failed.</p>
<p class="r soft" style="margin-top:12px"><span class="m">send.js:55-57</span></p>`);

P.push(`<h1>When a request fails</h1>
<p class="r"><b>Fails</b> = no usable reply comes back. The real reasons:</p>
<div class="rows" style="margin-top:12px">
  <div class="kv r"><b>Server off</b><span>the Python server is not running, so nothing answers at its address.</span></div>
  <div class="kv r"><b>AI problem</b><span>the server reached no AI: wrong API key, Ollama not running, or the model took over 3 minutes.</span></div>
  <div class="kv r"><b>Server bug</b><span>the server hit an error in its own code on this request.</span></div>
</div>
<p class="r" style="margin-top:16px">Then sendMessage:</p>
<div class="rows" style="margin-top:6px;gap:4px">
  <p class="r">1. removes your message from the chat</p>
  <p class="r">2. puts your text back in the box, so you can resend it</p>
  <p class="r">3. shows a notice that names the reason</p>
</div>`);

P.push(`<h1>You switch tabs while waiting</h1>
<p class="r">A reply can take 20 seconds or more. Each page has its own chat. If you open another tab, the panel shows that tab's chat.</p>
<p class="r" style="margin-top:12px">At the start, sendMessage stores the chat it works for in its own variable, <span class="m">convo</span>.</p>
<p class="r" style="margin-top:12px">When the reply arrives, it is saved into <span class="m">convo</span>: the chat of the page you sent from.</p>
<p class="r" style="margin-top:12px">It is drawn on screen only if that page is still the one shown. Otherwise you see it when you go back.</p>
<p class="r soft" style="margin-top:12px"><span class="m">send.js:16</span> stores it. <span class="m">send.js:33</span> checks the page.</p>`);

P.push(prob('You press Send. Nothing happens.',
  'The box was empty, or busy was true because your last message is still waiting for its reply (page 7).',
  'Are the buttons grey? Then the AI is still working. After 3 minutes the server gives up and a notice appears. Code: <span class="m">send.js:14</span>.'));

P.push(prob('Your message disappears. Your text comes back in the box.',
  'The request failed (page 9). sendMessage removed your message so you can resend it.',
  'The notice in the panel. It names the reason: server off, AI problem, or server bug. For a server bug, the server\'s window (opened by start-server.bat) shows the details.'));

P.push(prob('You asked for an email. It appears in the chat, not the draft box.',
  'The server replied with kind "answer", not "email". sendMessage only follows that value.',
  'Not send.js. The server decides in <span class="m">server/graph.py</span> (its own visual later). The "Move to draft box" button under that message moves it to the draft box.'));

P.push(prob('You switched tabs. The reply never came.',
  'Nothing is wrong. The reply was saved to the chat of the page you sent from (page 10).',
  'Go back to that tab.'));
