const P = [];

P.push(`<h1>background.js contains</h1>
<div class="box rows">
  <div class="kv r"><b>Lines:</b><span>3</span></div>
  <div class="kv r"><b>Functions:</b><span>none of its own</span></div>
  <div class="kv r"><b>Variables:</b><span>none</span></div>
  <div class="kv r"><b>Imports:</b><span>none</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> when you click the extension's icon, the side panel opens.</p>`);

P.push(`<h1>What a background script is</h1>
<p class="r">manifest.json names this file as the <b>service worker</b>.</p>
<p class="r" style="margin-top:12px">A service worker is a script Edge runs on its own, outside any web page and outside the panel.</p>
<p class="r" style="margin-top:12px">Edge starts it when it is needed and stops it when it is idle.</p>
<p class="r" style="margin-top:12px">This one only has to set one rule, once.</p>`);

P.push(`<h1>The one instruction</h1>
<div class="chain">
  <div class="r"><span class="m">chrome.sidePanel.setPanelBehavior(</span></div>
  <div class="r" style="padding-left:1.2em"><span class="m">{ openPanelOnActionClick: true })</span></div>
  <div class="r soft" style="padding-left:1.2em">"when the toolbar icon is clicked, open the side panel"</div>
  <div class="arrow draw r">${down(36)}</div>
  <div class="r"><span class="m">.catch((e) =&gt; console.error(e))</span></div>
  <div class="r soft" style="padding-left:1.2em">if Edge refuses the rule, write the error to the console</div>
</div>
<p class="r" style="margin-top:16px"><b>.catch</b>: the instruction finishes a moment later. If it fails, the code inside .catch runs.</p>
<p class="r" style="margin-top:8px"><b>Console</b>: a log for developers. Errors appear there instead of on screen.</p>`);

P.push(prob(`You click the extension's icon. No panel opens.`,
  `The rule was not set: this script did not run, or Edge refused it.`,
  `edge://extensions → this extension → the "service worker" link → Console. The error from .catch appears there.`));
