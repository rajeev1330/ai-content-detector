// Injected on demand: extracts readable text and highlights paragraphs.
(() => {
  const MIN_WORDS = 25;
  const SELECTOR = "article p, main p, p, li, blockquote, h1, h2, h3, td";

  function visibleBlocks() {
    const seen = new Set();
    return [...document.querySelectorAll(SELECTOR)].filter((el) => {
      if (el.closest("nav, footer, header, aside, script, style, [aria-hidden='true']")) return false;
      if ([...seen].some((s) => s.contains(el))) return false;
      const t = el.innerText || "";
      if (t.split(/\s+/).length < 6) return false;
      if (!el.offsetParent && getComputedStyle(el).position !== "fixed") return false;
      seen.add(el);
      return true;
    });
  }

  function clear() {
    document.querySelectorAll("[data-aidet]").forEach((el) => {
      el.style.removeProperty("background-color");
      el.style.removeProperty("box-shadow");
      el.removeAttribute("title");
      el.removeAttribute("data-aidet");
    });
  }

  function color(score) {
    if (score >= 75) return ["rgba(220,38,38,0.16)", "#dc2626"];
    if (score >= 55) return ["rgba(234,179,8,0.20)", "#ca8a04"];
    return ["rgba(22,163,74,0.12)", "#16a34a"];
  }

  window.__aiDetect = {
    getText() {
      const sel = String(window.getSelection() || "").trim();
      if (sel.split(/\s+/).length >= 30) return { text: sel, source: "selection" };
      const text = visibleBlocks().map((el) => el.innerText.trim()).join("\n\n");
      return { text: text.slice(0, 60000), source: "page" };
    },
    highlight() {
      clear();
      let n = 0;
      for (const el of visibleBlocks()) {
        const t = el.innerText.trim();
        if (t.split(/\s+/).length < MIN_WORDS) continue;
        const r = window.AIDetector.analyze(t);
        if (!r.ok) continue;
        const [bg, line] = color(r.score);
        el.dataset.aidet = r.score;
        el.style.setProperty("background-color", bg, "important");
        el.style.setProperty("box-shadow", `inset 3px 0 0 ${line}`, "important");
        el.title = `AI likelihood: ${r.score}% (${r.verdict})`;
        n++;
      }
      return { highlighted: n };
    },
    clear() {
      clear();
      return { cleared: true };
    },
  };
})();
