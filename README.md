# AI Content Detector

A free and private AI content detector, delivered as a **website** and a **Chrome extension**. Text is analyzed in your browser with a small model trained on the public MAGE benchmark. There's no sign-up, no word limit, no ads, and nothing is uploaded.

- Sentence-level highlights, plus an explanation of every score
- Fairness mode for non-native English or formal writing
- Reads .txt, .md, .html and .docx files locally
- Chrome extension: scan a page, highlight paragraphs in place, or right-click selected text
- Optional **Deep Scan** that asks Claude for a second opinion (server-side, opt-in)

See [docs/COMPARISON.md](docs/COMPARISON.md) for how it compares with GPTZero, Originality.ai, Copyleaks, ZeroGPT, QuillBot and Winston AI, and [docs/MODEL.md](docs/MODEL.md) for the model and its accuracy.

## Repository layout

| Path | What it is |
|---|---|
| `extension/` | Chrome extension (Manifest V3). Also the home of the shared engine: `features.js`, `detector.js` and `ui.js` |
| `website/template.html` | Website source |
| `public/index.html` | Built website, one self-contained file served by Vercel |
| `api/deep-scan.mjs` | Optional Vercel serverless function for Deep Scan |
| `build.py` | Rebuilds `public/index.html` from the template and engine |
| `test/run.js` | Sanity test (`node test/run.js`) |

## Deploy the website on Vercel

1. In Vercel, choose **Add New → Project** and import this GitHub repository.
2. Leave the defaults. `vercel.json` already serves `public/` and needs no build step.
3. Click **Deploy**.

**Optional Deep Scan:** in the project's **Settings → Environment Variables**, add `ANTHROPIC_API_KEY` (create a key at console.anthropic.com), then redeploy. The Deep Scan button appears automatically. Each scan is a paid Claude API call (model `claude-opus-5-5` at low effort). Text is capped at 20,000 characters per scan. Consider adding rate limiting, such as Vercel Firewall rules, before you promote the site publicly.

## Install the Chrome extension

1. Download this repository (or the release zip) and open `chrome://extensions`.
2. Turn on **Developer mode** and click **Load unpacked**.
3. Select the `extension/` folder.

To publish it on the Chrome Web Store, zip the contents of `extension/` and upload the zip in the Chrome Web Store developer dashboard (a one-time $5 registration fee applies).

## Development

After editing anything in `extension/` or `website/`, rebuild the site:

```bash
python3 build.py
node test/run.js
```

## Limits

No AI detector can prove authorship. This one is private and fast but lighter than server-side commercial models. Edited AI text can pass as human, and formal writing can be flagged. Treat the score as a signal, not a verdict, and never use it as the only basis for decisions about a person.
