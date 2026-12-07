/*
 * AI Content Detector engine v2 (offline, no API key needed).
 *
 * A logistic-regression model over 32 writing-style features, trained on the
 * public MAGE benchmark (human vs. machine text from 20+ language models,
 * Li et al., 2024). Signs of the weights are constrained to match linguistic
 * expectations so the model doesn't learn dataset quirks.
 * Held-out 5-fold results on MAGE: ROC AUC 0.76 (hand-tuned v1: 0.61);
 * at the 80% "Likely AI" threshold about 2% of human texts are flagged.
 * Requires features.js to be loaded first.
 */
(function (root) {
  "use strict";
  const F = root.AIFeatures || (typeof require !== "undefined" ? require("./features.js") : null);

  // [mean, std, weight] per feature, learned from data.
  const MODEL = {
    b: 0.189,
    sk: {"cv":[0.4752,0.2123,-0.025],"sentLen":[2.9232,0.3194,0.338],"maxMinRatio":[1.867,0.6729,-0.3],"aiPhr":[0.2596,0.4006,0.423],"trans":[0.0308,0.0833,0.275],"contr":[0.8609,0.5866,0],"informal":[0.3176,0.4002,0],"hedge":[0.2089,0.3252,-0.016],"lowerStart":[0.0199,0.0586,0],"iLower":[0.0047,0.0505,0],"firstP":[0.6378,0.789,0],"secondP":[0.5319,0.6784,0.108],"weP":[0.3574,0.4982,0.053],"question":[0.0427,0.0906,0],"excl":[0.0373,0.1055,0],"comma":[0.5452,0.2596,-0.304],"semi":[0.0552,0.1761,0.154],"colon":[0.168,0.3088,0.054],"paren":[0.1671,0.3061,-0.113],"quote":[0.614,0.7212,-0.189],"ellipsis":[0.0994,0.2587,0],"dash":[0.1006,0.2404,0.027],"digits":[0.5843,0.6856,-0.094],"caps":[0.3361,0.4968,-0.333],"wordLen":[4.5963,0.4532,-0.01],"longWord":[0.0811,0.0443,-0.166],"stop":[0.4301,0.0687,-0.144],"mattr":[0.8059,0.0956,0.747],"bigramRep":[0.0988,0.1358,1.324],"opener":[0.2705,0.1527,0.348],"struct":[0.0017,0.0301,0],"paraCV":[0.5,1,0]},
  };

  // MAGE predates today's chatbots, so it can't teach the "assistant voice"
  // (markdown answers, 'delve', 'Furthermore,'). This small prior adds that back.
  function modernPrior(f) {
    const aiRate = Math.expm1(f.aiPhr);      // AI-typical phrases per 100 words
    const struct = Math.expm1(f.struct);     // list items / headings / bold per 100 words
    const casual = Math.expm1(f.informal) + f.lowerStart * 10; // slang, 'lol', lowercase sentence starts
    return Math.min(2, Math.max(0, (aiRate - 2) * 0.35)) + Math.min(1, struct * 0.2) + f.trans * 1.5 - Math.min(1.5, casual * 0.35);
  }

  const LABELS = {
    cv: ["Sentence length variation", "Humans mix short and long sentences more."],
    sentLen: ["Average sentence length", "AI tends toward medium-long, even sentences."],
    maxMinRatio: ["Shortest vs. longest sentence", "A big spread is a human trait."],
    aiPhr: ["AI-typical vocabulary", "Words like 'delve', 'crucial', 'furthermore', 'ensure'."],
    trans: ["Sentences opening with transitions", "'Additionally,' 'Moreover,' 'However,' at sentence starts."],
    secondP: ["Addressing the reader ('you')", "Assistant-style text talks to the reader."],
    weP: ["'We / our' voice", ""],
    comma: ["Commas per sentence", "Human writing tends to have more clauses and asides."],
    semi: ["Semicolons", ""],
    colon: ["Colons", ""],
    paren: ["Parentheses", "Asides in brackets are more common in human writing."],
    quote: ["Quotations", "Quoting people or sources is more common in human writing."],
    digits: ["Specific numbers", "Concrete figures and dates point to human writing."],
    caps: ["ALL-CAPS words and acronyms", "More common in human writing."],
    longWord: ["Long words", ""],
    stop: ["Function-word density", ""],
    mattr: ["Vocabulary variety", "LLMs keep vocabulary varied but 'safe'."],
    bigramRep: ["Repeated word pairs", "Recycled phrasing is a machine trait."],
    opener: ["Repeated sentence openers", "Many sentences starting the same way."],
    hedge: ["Hedging ('maybe', 'I think')", ""],
    dash: ["Dashes", ""],
  };

  const sig = (t) => 1 / (1 + Math.exp(-t));
  const clampZ = (z) => Math.max(-4, Math.min(4, z));

  function logitOf(f) {
    let s = MODEL.b;
    const contrib = [];
    for (const [k, [mu, sd, w]] of Object.entries(MODEL.sk)) {
      if (!w) continue;
      const c = w * clampZ((f[k] - mu) / sd);
      s += c;
      contrib.push({ key: k, c });
    }
    const prior = modernPrior(f);
    return { logit: s + prior, contrib, prior };
  }

  function display(k, f) {
    const pct = (x) => Math.round(x * 100) + "%";
    const per100 = (x) => Math.expm1(x).toFixed(1) + " per 100 words";
    switch (k) {
      case "cv": case "mattr": case "stop": case "longWord": return k === "cv" || k === "mattr" ? f[k].toFixed(2) : pct(f[k]);
      case "sentLen": return Math.round(Math.expm1(f.sentLen)) + " words";
      case "maxMinRatio": return Math.expm1(f.maxMinRatio).toFixed(1) + "×";
      case "trans": case "opener": case "bigramRep": return pct(f[k]);
      case "comma": return Math.expm1(f.comma).toFixed(1);
      default: return per100(f[k]);
    }
  }

  /**
   * opts.fairness: true when the writer may be a non-native English speaker or
   * the text is formal/academic. Raises the bar for an AI verdict, since those
   * styles are where detectors produce most false positives.
   */
  function analyze(text, opts = {}) {
    text = String(text || "").trim();
    const hits = {};
    const f = F.features(text, hits);
    if (f.words < 40 || f.sentences < 3) {
      return { ok: false, message: "Please provide at least ~40 words (3+ sentences) for a meaningful result.", wordCount: f.words };
    }
    const { logit, contrib, prior } = logitOf(f);
    const adj = logit - (opts.fairness ? 1.0 : 0);
    const score = Math.round(sig(adj) * 100);
    const confidence = f.words < 120 ? "Low" : f.words < 300 ? "Medium" : "High";
    const verdict = score >= 80 ? "Likely AI-generated" : score >= 60 ? "Possibly AI-generated" : score >= 40 ? "Mixed or unclear" : score >= 20 ? "Likely human-written" : "Very likely human-written";

    const signals = contrib
      .filter((c) => LABELS[c.key] && Math.abs(c.c) >= 0.05)
      .sort((a, b) => Math.abs(b.c) - Math.abs(a.c))
      .slice(0, 8)
      .map((c) => ({ key: c.key, label: LABELS[c.key][0], detail: LABELS[c.key][1], value: display(c.key, f), weight: Math.round(c.c * 100) / 100 }));
    if (Math.abs(prior) >= 0.05) signals.push({ key: "assistant", label: "Chatbot 'assistant voice'", detail: "Stock chatbot phrases and formatting vs. slang and casual typing.", value: prior > 0 ? "present" : "casual", weight: Math.round(prior * 100) / 100 });
    signals.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));

    // Sentence scores: score a sliding 3-sentence window and average per sentence.
    const sents = F.splitSentences(text);
    const acc = sents.map(() => []);
    for (let i = 0; i < sents.length; i++) {
      const lo = Math.max(0, i - 1), hi = Math.min(sents.length, i + 2);
      const win = sents.slice(lo, hi).join(" ");
      const lf = F.features(win);
      const l = lf.sentences >= 2 ? logitOf(lf).logit : logit;
      for (let j = lo; j < hi; j++) acc[j].push(l);
    }
    const sentences = sents.map((s, i) => {
      const l = 0.5 * (acc[i].reduce((a, b) => a + b, 0) / acc[i].length) + 0.5 * adj; // shrink toward document score
      return { text: s, score: Math.round(sig(l - (opts.fairness ? 0.5 : 0)) * 100) };
    });

    return {
      ok: true, score, verdict, confidence, fairness: !!opts.fairness,
      wordCount: f.words, sentenceCount: f.sentences, signals,
      topPhrases: Object.entries(hits).sort((a, b) => b[1] - a[1]).slice(0, 10),
      sentences,
    };
  }

  const api = { analyze, version: "2.0.0" };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AIDetector = api;
})(typeof self !== "undefined" ? self : this);
