const $ = (id) => document.getElementById(id);
const out = $("out");
const ta = $("text");

const updateCount = () => ($("count").textContent = (ta.value.match(/\S+/g) || []).length + " words");
ta.addEventListener("input", updateCount);

function run() {
  AIDetectorUI.render(out, AIDetector.analyze(ta.value, { fairness: $("fair").checked }));
}
chrome.storage.local.get("fair").then(({ fair }) => ($("fair").checked = !!fair));
$("fair").addEventListener("change", () => { chrome.storage.local.set({ fair: $("fair").checked }); if (out.innerHTML) run(); });
$("file").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try { ta.value = await AIDetectorUI.readFile(f); updateCount(); run(); }
  catch (err) { out.innerHTML = `<div class="err">${err.message}</div>`; }
});
$("analyze").addEventListener("click", run);

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

async function inject(tab) {
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["features.js", "detector.js", "content.js"] });
}

async function callPage(fn) {
  const tab = await activeTab();
  if (!tab || !/^https?:|^file:/.test(tab.url || "")) {
    out.innerHTML = '<div class="err">This page can\'t be scanned (browser pages and the Web Store are off-limits to extensions).</div>';
    return null;
  }
  try {
    await inject(tab);
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (name) => window.__aiDetect[name](),
      args: [fn],
    });
    return result;
  } catch (e) {
    out.innerHTML = `<div class="err">Couldn't read this page: ${e.message}</div>`;
    return null;
  }
}

$("scan").addEventListener("click", async () => {
  const r = await callPage("getText");
  if (!r) return;
  ta.value = r.text;
  updateCount();
  run();
});

$("highlight").addEventListener("click", async () => {
  const r = await callPage("highlight");
  if (r) out.innerHTML = `<div class="result meta">Highlighted ${r.highlighted} paragraph(s) on the page. Red = AI-like, yellow = unclear, green = human-like. Hover a paragraph to see its score.</div>`;
});

$("clear").addEventListener("click", () => callPage("clear").then((r) => r && (out.innerHTML = "")));

// Text sent from the right-click menu.
(async () => {
  const { pendingText } = await chrome.storage.session.get("pendingText");
  if (pendingText) {
    await chrome.storage.session.remove("pendingText");
    ta.value = pendingText;
    updateCount();
    run();
  }
})();
