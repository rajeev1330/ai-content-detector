// Shared result renderer used by the popup and the website.
(function (root) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const colorFor = (s) => (s >= 75 ? "var(--red)" : s >= 55 ? "var(--amber)" : "var(--green)");
  const markBg = (s) => (s >= 75 ? "rgba(220,38,38,.22)" : s >= 55 ? "rgba(234,179,8,.25)" : "rgba(22,163,74,.14)");

  function reportText(r) {
    return [
      `AI Content Detector report`,
      `AI likelihood: ${r.score}% (${r.verdict})`,
      `Confidence: ${r.confidence} · ${r.wordCount} words${r.fairness ? " · fairness mode on" : ""}`,
      ``,
      `Main signals:`,
      ...r.signals.map((s) => `- ${s.label}: ${s.value} (${s.weight > 0 ? "points to AI" : "points to human"})`),
      ``,
      `This is a statistical estimate, not proof of authorship.`,
    ].join("\n");
  }

  function render(container, r) {
    if (!r.ok) {
      container.innerHTML = `<div class="err">${esc(r.message)}</div>`;
      return;
    }
    const maxW = Math.max(0.5, ...r.signals.map((s) => Math.abs(s.weight)));
    const rows = r.signals.map((s) => {
      const up = s.weight > 0;
      const w = Math.round((Math.abs(s.weight) / maxW) * 100);
      return `<tr><td><b>${esc(s.label)}</b>${s.detail ? `<br><span class="meta">${esc(s.detail)}</span>` : ""}</td>
        <td class="v">${esc(s.value)}</td>
        <td class="barcell"><div class="bar ${up ? "ai" : "hu"}"><i style="width:${w}%"></i></div><span class="meta">${up ? "AI" : "Human"}</span></td></tr>`;
    }).join("");
    const chips = r.topPhrases.length
      ? `<div class="chips">${r.topPhrases.map(([p, n]) => `<span class="chip">${esc(p)}${n > 1 ? " ×" + n : ""}</span>`).join("")}</div>`
      : `<div class="meta">None found.</div>`;
    const hl = r.sentences.map((s) => `<mark style="background:${markBg(s.score)}" title="${s.score}% AI-like">${esc(s.text)}</mark>`).join(" ");

    container.innerHTML = `
      <div class="result">
        <div class="gauge">
          <div class="ring" style="--p:${r.score};--c:${colorFor(r.score)}"><span>${r.score}%</span></div>
          <div>
            <div class="verdict" style="color:${colorFor(r.score)}">${esc(r.verdict)}</div>
            <div class="meta">AI likelihood · ${r.wordCount} words · ${r.sentenceCount} sentences</div>
            <div class="meta">Confidence: <b>${r.confidence}</b>${r.confidence === "Low" ? " (add more text for a better read)" : ""}${r.fairness ? " · Fairness mode on" : ""}</div>
          </div>
        </div>
        <details open><summary>Sentence highlights</summary>
          <div class="legend"><span><i style="background:rgba(220,38,38,.5)"></i>AI-like</span><span><i style="background:rgba(234,179,8,.5)"></i>Unclear</span><span><i style="background:rgba(22,163,74,.4)"></i>Human-like</span></div>
          <div class="hl">${hl}</div></details>
        <details open><summary>Why this score</summary><table class="sig">${rows}</table></details>
        <details><summary>AI-typical words found (${r.topPhrases.length})</summary>${chips}</details>
        <div class="row" style="margin-top:10px"><button class="copy">Copy report</button><span class="meta copied"></span></div>
        <div class="deep"></div>
        <div class="note">This is a statistical estimate, not proof. Edited AI text, very formal writing and non-native English can be misjudged. Don't use it as the only basis for decisions about a person.</div>
      </div>`;
    container.querySelector(".copy").onclick = async () => {
      try { await navigator.clipboard.writeText(reportText(r)); container.querySelector(".copied").textContent = "Copied"; }
      catch { container.querySelector(".copied").textContent = "Couldn't copy"; }
    };
  }

  function renderDeep(container, d) {
    const box = container.querySelector(".deep");
    if (!box) return;
    if (d.loading) { box.innerHTML = `<div class="deepbox meta">Deep Scan running…</div>`; return; }
    if (d.error) { box.innerHTML = `<div class="deepbox err">${esc(d.error)}</div>`; return; }
    box.innerHTML = `<div class="deepbox"><b>Deep Scan (AI reviewer):</b> ${esc(d.likelihood)}% AI likelihood · ${esc(d.verdict)}
      <div class="meta" style="margin-top:4px">${esc(d.reasoning)}</div>
      ${d.evidence && d.evidence.length ? `<ul>${d.evidence.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}</div>`;
  }

  // Reads .txt, .md, .html and .docx files in the browser (no upload).
  async function readFile(file) {
    const name = file.name.toLowerCase();
    if (name.endsWith(".docx")) return readDocx(await file.arrayBuffer());
    const t = await file.text();
    if (name.endsWith(".html") || name.endsWith(".htm")) return new DOMParser().parseFromString(t, "text/html").body.innerText;
    return t;
  }

  async function readDocx(buf) {
    const dv = new DataView(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("Not a valid .docx file");
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    for (let n = 0; n < count; n++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const off = dv.getUint32(p + 42, true);
      const fname = new TextDecoder().decode(new Uint8Array(buf, p + 46, nlen));
      if (fname === "word/document.xml") {
        const lnl = dv.getUint16(off + 26, true), lxl = dv.getUint16(off + 28, true);
        const data = new Uint8Array(buf, off + 30 + lnl + lxl, csize);
        let xml;
        if (method === 0) xml = new TextDecoder().decode(data);
        else xml = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
        return xml.replace(/<\/w:p>/g, "\n\n").replace(/<w:tab\/>/g, "\t").replace(/<[^>]+>/g, "")
          .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim();
      }
      p += 46 + nlen + xlen + clen;
    }
    throw new Error("No document text found in this .docx");
  }

  root.AIDetectorUI = { render, renderDeep, readFile, reportText };
})(typeof self !== "undefined" ? self : this);
