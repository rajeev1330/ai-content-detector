# AI Content Detector

A free and private AI content detector, delivered as a **website** and a **Chrome extension**. Text is analyzed in your browser with a small model trained on the public MAGE benchmark. There's no sign-up, no word limit, and nothing is uploaded.

- Sentence-level highlights, plus an explanation of every score
- Fairness mode for non-native English or formal writing
- Reads .txt, .md, .html and .docx files locally
- Chrome extension: scan a page, highlight paragraphs in place, or right-click selected text
- Optional **Deep Scan** that asks Claude for a second opinion (server-side, opt-in), with paid credit packs through Razorpay
- Optional support/donate link and one ad slot, both off until you configure them

See [docs/COMPARISON.md](docs/COMPARISON.md) for how it compares with GPTZero, Originality.ai, Copyleaks, ZeroGPT, QuillBot and Winston AI, and [docs/MODEL.md](docs/MODEL.md) for the model and its accuracy.

## Repository layout

| Path | What it is |
|---|---|
| `extension/` | Chrome extension (Manifest V3). Also the home of the shared engine: `features.js`, `detector.js` and `ui.js` |
| `website/template.html` | Website source |
| `public/index.html` | Built website, one self-contained file served by Vercel |
| `api/deep-scan.mjs` | Optional Vercel serverless function for Deep Scan |
| `api/config.mjs`, `buy.mjs`, `verify.mjs`, `credits.mjs`, `_lib.mjs` | Site config, Razorpay checkout and Deep Scan credits |
| `api/upi.mjs`, `upi-qr.mjs`, `admin.mjs`, `public/admin.html` | UPI payments with manual approval |
| `build.py` | Rebuilds `public/index.html` from the template and engine |
| `test/run.js` | Sanity test (`node test/run.js`) |

## Deploy the website on Vercel

1. In Vercel, choose **Add New → Project** and import this GitHub repository.
2. Leave the defaults. `vercel.json` already serves `public/` and needs no build step.
3. Click **Deploy**.

**Optional Deep Scan:** in the project's **Settings → Environment Variables**, add `ANTHROPIC_API_KEY` (create a key at console.anthropic.com), then redeploy. The Deep Scan button appears automatically. Each scan is a paid Claude API call (model `claude-opus-5-5` at low effort). Text is capped at 20,000 characters per scan. Consider adding rate limiting, such as Vercel Firewall rules, before you promote the site publicly.

## Monetization (all optional)

Everything below is switched on by environment variables in Vercel (**Settings → Environment Variables**, then redeploy). With none of them set, the site behaves exactly as before. The core detector always stays free and unlimited.

### 1. Paid Deep Scan credits (Razorpay)

Each Deep Scan is a paid Claude call (roughly ₹1–3 each with `claude-opus-5-5` at low effort). Once payments are configured, every visitor gets a few free Deep Scans a day, then buys a credit pack. Buyers get a key (`ds_…`) that is saved in their browser and shown once so they can reuse it on other devices. There are no accounts and no emails.

1. Create a Razorpay account and finish KYC at razorpay.com. Under **Account & Settings → API Keys**, generate a key (start with **Test mode**).
2. Add a free Upstash Redis database to the Vercel project (**Storage → Marketplace → Upstash Redis**). It sets `KV_REST_API_URL` and `KV_REST_API_TOKEN` for you.
3. Add these variables:

| Variable | Required | What it does |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | Enables Deep Scan |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Yes | Turns on paid mode |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Yes, unless the Vercel integration set `KV_REST_API_*` | Stores credits |
| `FREE_DEEP_SCANS_PER_DAY` | No, default `2` | Free Deep Scans per visitor per day (`0` to turn off) |
| `DEEP_SCAN_PACKS` | No | JSON list of packs, default `[{"id":"p25","scans":25,"amount":9900,"currency":"INR","label":"25 Deep Scans"},{"id":"p100","scans":100,"amount":29900,"currency":"INR","label":"100 Deep Scans"}]` (amounts in paise) |
| `IP_SALT` | No | Secret used to hash visitor IPs for the free daily allowance |
| `SITE_NAME` | No | Name shown on the Razorpay checkout |

Test with Razorpay's test cards, then switch to live keys. To accept cards from outside India, enable **International payments** in the Razorpay dashboard.

If a buyer pays but their browser closes before the key appears, the page retries on their next visit. To look up a key by hand, find the Razorpay order ID and read `order:<order_id>:key` in the Upstash console.

### 1b. Credit packs by plain UPI ID (no Razorpay account needed)

If you don't have Razorpay, you can take payments straight to your UPI ID. A plain UPI ID can't tell the site that a payment arrived, so you confirm each one by hand:

1. The buyer picks a pack and sees a UPI QR code and an "Open UPI app" link with the exact amount and a reference like `DS1A2B3C4D`.
2. After paying, they type the 12-digit UTR (UPI transaction ID) from their UPI app.
3. You open `https://<your-site>/admin.html`, enter your `ADMIN_TOKEN`, check your bank or UPI app for a credit with that amount and UTR, and click **Approve** (or **Reject**).
4. The buyer's page picks up their key automatically, within about a minute if it's still open, or the next time they visit.

Set these variables, plus `ANTHROPIC_API_KEY` and the Upstash Redis variables from step 2 above:

| Variable | What it does |
|---|---|
| `UPI_ID` | Your UPI ID, shown publicly on the site and in the QR code |
| `UPI_NAME` | Payee name shown in UPI apps (optional) |
| `ADMIN_TOKEN` | A long random password for `/admin.html` (for example, run `openssl rand -hex 24`) |

The tradeoff is that buyers wait until you approve, and you have to check payments yourself. Each UTR can be used only once, but only your bank app can show that a payment is real, so never approve a UTR you can't find. If Razorpay keys are also set, Razorpay is used for packs and the UPI ID is used only for donations.

### 2. Support / donate link

Set `DONATE_URL` to any page that accepts tips, such as Buy Me a Coffee or Ko-fi. A "♥ Support this free tool" link appears in the footer. If `DONATE_URL` isn't set but `UPI_ID` is, the link opens a UPI QR code where people pay what they like.

### 3. One ad slot

A single ad appears below the results, labeled as an ad, and is hidden for anyone who has bought Deep Scan credits. Pick one provider:

- **EthicalAds** (recommended, no tracking cookies, which fits the privacy promise): apply at ethicalads.io, then set `ETHICALADS_PUBLISHER`.
- **Google AdSense**: set `ADSENSE_CLIENT` (`ca-pub-…`) and `ADSENSE_SLOT`. AdSense uses cookies, so you'll need a consent banner for visitors in the EU/UK and an `ads.txt` file in `public/`.

The Chrome extension has no ads or payments.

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
