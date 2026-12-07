// Feature extraction (shared by training and the detector). Returns numeric features.
(function (root) {
  const AI_PHRASES = ["delve","delves","delving","tapestry","testament to","in today's fast-paced","in today's digital","in today's world","ever-evolving","ever-changing","it's important to note","it is important to note","it's worth noting","it is worth noting","it's essential to","it is essential to","it's crucial to","it is crucial to","navigate the complexities","navigating the","in the realm of","realm","multifaceted","plays a crucial role","plays a vital role","plays a pivotal role","pivotal","paramount","seamless","seamlessly","leverage","leveraging","harness the power","unlock the potential","unleash","embark","foster","fostering","underscore","underscores","showcasing","showcase","landscape","intricate","intricacies","nuanced","holistic","robust","comprehensive","furthermore","moreover","additionally","in conclusion","in summary","overall,","ultimately,","notably","elevate","streamline","cutting-edge","game-changer","dynamic","vibrant","bustling","a myriad of","myriad","plethora","endeavor","commendable","meticulous","meticulously","invaluable","resonate","resonates","profound","transformative","empower","empowering","spearhead","bolster","at its core","whether you're","when it comes to","serves as","stands as","a key role","align with","aligns with","in essence","to summarize","let's dive","dive into","deep dive","crucial","vital","essential","valuable insights","key takeaways","journey","i hope this helps","feel free to","certainly!","absolutely!","great question","as an ai","a wide range of","a variety of","ensure","ensuring","various","overall","significant","significantly","enhance","enhancing","utilize","utilizing","facilitate","additionally,","however,","thus,","therefore,","individuals","it is also","it can be","can help","can be a","important to","not only","but also","such as"];
  const TRANSITIONS = ["however","furthermore","moreover","additionally","consequently","therefore","thus","overall","ultimately","in addition","in conclusion","similarly","importantly","notably","finally","first","second","third","lastly","firstly","secondly"];
  const INFORMAL = ["lol","lmao","tbh","imo","imho","idk","gonna","wanna","kinda","sorta","yeah","yep","nope","ok","okay","ugh","hmm","btw","omg","dunno","stuff","honestly","basically","literally","anyway","pretty much","y'all","ain't","cool","crap","damn","shit","fuck","dude","guy","guys","haha","heh","wtf","nah","yup","got","get","thing","things"];
  const HEDGE = ["maybe","perhaps","probably","i think","i guess","i believe","i feel","seems","seem","might","sort of","kind of","not sure","i suppose"];
  const STOP = new Set("the a an and or but if of to in on at for with by from as is are was were be been being it its this that these those he she they we you i me my our your their his her them us not no so do does did have has had will would can could should may just than then there here what which who when where why how all any some more most very".split(" "));

  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  const stdev = (a) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  const esc = (p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const RE_CACHE = new Map();
  function countList(lower, list, hits) {
    let total = 0;
    for (const p of list) {
      let re = RE_CACHE.get(p);
      if (!re) { re = new RegExp("(^|[^a-z'])" + esc(p) + "(?=[^a-z']|$)", "g"); RE_CACHE.set(p, re); }
      const n = (lower.match(re) || []).length;
      if (n) { total += n; if (hits) hits[p] = (hits[p] || 0) + n; }
    }
    return total;
  }
  function splitSentences(text) {
    const parts = text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g);
    return (parts || []).map((s) => s.trim()).filter((s) => s.split(" ").length >= 3);
  }
  const words = (t) => t.toLowerCase().match(/[a-z']+/g) || [];
  function mattr(ws, win = 50) {
    if (ws.length < win) return new Set(ws).size / Math.max(ws.length, 1);
    const r = []; for (let i = 0; i + win <= ws.length; i += 10) r.push(new Set(ws.slice(i, i + win)).size / win);
    return mean(r);
  }
  const L = (x) => Math.log1p(x);

  function features(rawText, hits) {
    const text = String(rawText || "").replace(/[’‘]/g, "'").replace(/[“”]/g, '"').trim();
    const ws = words(text);
    const sents = splitSentences(text);
    const n = Math.max(ws.length, 1), ns = Math.max(sents.length, 1);
    const lower = " " + text.toLowerCase() + " ";
    const p100 = (c) => L((c / n) * 100);
    const lens = sents.map((s) => words(s).length);
    const opens = sents.map((s) => words(s)[0] || "");
    const oc = {}; opens.forEach((o) => (oc[o] = (oc[o] || 0) + 1));
    const bigrams = []; for (let i = 0; i + 1 < ws.length; i++) bigrams.push(ws[i] + " " + ws[i + 1]);
    const transStarts = sents.filter((s) => { const f = s.toLowerCase().replace(/^[^a-z]+/, ""); return TRANSITIONS.some((t) => f.startsWith(t + ",") || f.startsWith(t + " ")); }).length;
    const paras = text.split(/\n\s*\n/).map((p) => words(p).length).filter((x) => x > 0);
    return {
      words: ws.length,
      sentences: sents.length,
      cv: stdev(lens) / Math.max(mean(lens), 1),
      sentLen: L(mean(lens)),
      maxMinRatio: L(lens.length ? Math.max(...lens) / Math.max(Math.min(...lens), 1) : 1),
      aiPhr: p100(countList(lower, AI_PHRASES, hits)),
      trans: transStarts / ns,
      contr: p100((lower.match(/[a-z]'(s|t|re|ve|ll|d|m)\b/g) || []).length),
      informal: p100(countList(lower, INFORMAL)),
      hedge: p100(countList(lower, HEDGE)),
      lowerStart: sents.filter((s) => /^[a-z]/.test(s)).length / ns,
      iLower: p100((text.match(/(^|\s)i(\s|')/g) || []).length),
      firstP: p100((lower.match(/\b(i|me|my|mine|i'm|i've|i'd|i'll)\b/g) || []).length),
      secondP: p100((lower.match(/\b(you|your|you're|yours)\b/g) || []).length),
      weP: p100((lower.match(/\b(we|our|us)\b/g) || []).length),
      question: (text.match(/\?/g) || []).length / ns,
      excl: (text.match(/!/g) || []).length / ns,
      comma: L((text.match(/,/g) || []).length / ns),
      semi: p100((text.match(/;/g) || []).length),
      colon: p100((text.match(/:/g) || []).length),
      paren: p100((text.match(/\(/g) || []).length),
      quote: p100((text.match(/"/g) || []).length),
      ellipsis: p100((text.match(/\.\.\.|…/g) || []).length),
      dash: p100((text.match(/—|--| – | - /g) || []).length),
      digits: p100((text.match(/\d+/g) || []).length),
      caps: p100((text.match(/\b[A-Z]{2,}\b/g) || []).length),
      wordLen: mean(ws.map((w) => w.length)),
      longWord: ws.filter((w) => w.length >= 9).length / n,
      stop: ws.filter((w) => STOP.has(w)).length / n,
      mattr: mattr(ws),
      bigramRep: bigrams.length ? 1 - new Set(bigrams).size / bigrams.length : 0,
      opener: Math.max(0, ...Object.values(oc)) / ns,
      struct: p100((text.match(/^\s*([-*•]|\d+[.)]|#{1,6}\s)/gm) || []).length + (text.match(/\*\*[^*]+\*\*/g) || []).length),
      paraCV: paras.length >= 3 ? stdev(paras) / Math.max(mean(paras), 1) : 0.5,
      typo: p100((text.match(/\b(dont|cant|wont|didnt|doesnt|isnt|im|ive|thats|theres|alot|wich|teh|recieve|definately|seperate)\b/gi) || []).length + (text.match(/ ,|\s{2,}|\.[A-Za-z]/g) || []).length),
    };
  }
  root.AIFeatures = { features, splitSentences, words, countList, AI_PHRASES, INFORMAL, TRANSITIONS };
  if (typeof module !== "undefined") module.exports = root.AIFeatures;
})(typeof self !== "undefined" ? self : this);
