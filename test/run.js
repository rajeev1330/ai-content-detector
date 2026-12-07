// Quick sanity test: node test/run.js
const D = require("../extension/detector.js");
const cases = [
  ["ai", "In today's fast-paced digital landscape, artificial intelligence plays a pivotal role in transforming how businesses operate. Furthermore, it enables organizations to streamline their processes and unlock new opportunities for growth. It is important to note that AI is not a one-size-fits-all solution. Additionally, companies must navigate the complexities of data privacy and ethical considerations. Moreover, fostering a culture of innovation is crucial to harness the power of these cutting-edge technologies."],
  ["human", "ok so I finally tried that ramen place downtown everyone keeps talking about. honestly? overrated. the broth was fine but they charged $18 for a bowl that was like 60% noodles lol. My friend got the spicy one and said it was way better, so maybe I just ordered wrong. Service was slow too, we waited 40 min even with a reservation. Would I go back? Probably not unless someone else is paying haha."],
];
let fail = 0;
for (const [label, text] of cases) {
  const r = D.analyze(text);
  const ok = label === "ai" ? r.score >= 60 : r.score < 40;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}: ${r.score}% ${r.verdict}`);
  if (!ok) fail++;
}
process.exit(fail ? 1 : 0);
