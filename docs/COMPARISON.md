# How we compare with existing AI detectors (December 2026)

Sources: vendor pricing pages as summarized by FrontDeskReview, Activepieces and Hackceleration; an independent 9-tool test by iTechGuides; Stanford HAI on bias against non-native writers. Prices change often, so check vendor sites before quoting them.

## The market

| | GPTZero | Originality.ai | Copyleaks | ZeroGPT | QuillBot | Winston AI |
|---|---|---|---|---|---|---|
| Free tier | 10,000 words/month, ~5–10k chars/scan | None (pay-as-you-go from $0.01/credit) | ~25,000 chars/scan | ~15,000 chars/scan, ads | 1,200 words/scan, 6 scans/day | 14-day trial only |
| Paid from | $12.99/mo yearly ($23.99 monthly) | $14.95/mo (2,000 credits) | $13.99/mo yearly | $8.99/mo yearly | $8.33/mo yearly | Not published |
| Sentence highlights | Paid plans | Yes | Free account | Yes | Yes | Yes |
| Independent accuracy (iTechGuides, ~400-word academic samples) | 100% baseline, 93% paraphrased, 90% non-native | 100%, n/a, 79% | 100%, 100%, 88% | 96%, 80%, 13% | 96%, 64%, 22% | Not tested |
| Main complaints | Over-flags short or formulaic academic writing | Expensive for occasional use | Credits expire on plan change; stores documents | Many reports of human essays flagged; poor reviews | Small scan cap; same company sells a "humanizer" | No free tier |

Stanford researchers found seven detectors flagged 61% of TOEFL essays by non-native English writers as AI.

## Where we win

1. **Truly free and unlimited.** No word caps and no sign-up. Everyone else caps or paywalls. At most one clearly labeled ad, and none for paying users.
2. **Private by design.** Text is analyzed in the browser and never uploaded (except an optional Deep Scan the user clicks). Every competitor uploads text; Copyleaks may store it.
3. **Sentence highlights for free.** GPTZero keeps this behind a paywall.
4. **Explains every score.** Each signal and how far it pushed the score toward AI or human. Competitors mostly return a bare percentage.
5. **Fairness mode.** One click raises the bar for non-native or formal writing. On held-out data it cut false positives from 1.8% to 0.6%. No competitor offers a switch like this.
6. **File support without upload.** .txt, .md, .html and .docx are read locally.
7. **Chrome extension** that scans whole pages, highlights paragraphs in place, and checks selected text from the right-click menu.
8. **Open source and auditable.** The model is about 30 numbers you can read.
9. **Optional Deep Scan.** A second opinion from Claude through a serverless function, when the site owner adds an API key.

## Where we don't (yet)

Raw accuracy. The commercial leaders run large neural classifiers on their servers. Our offline model scores ROC AUC 0.76 on the hard MAGE benchmark (20+ generators, many continuing human-written prompts), and catches about a quarter of AI texts at the strict "Likely AI" threshold while flagging about 2% of human texts. Obvious chatbot-style text (assistant voice, stock phrases, markdown) is scored much higher. Deep Scan closes part of the gap. A small in-browser neural model is the next step.
