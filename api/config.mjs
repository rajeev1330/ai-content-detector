// Public site configuration: which optional features are switched on. No secrets here.
import { config, PACKS, FREE_PER_DAY, UPI_ID, UPI_NAME, upiLink } from "./_lib.mjs";

export default function handler(req, res) {
  const env = process.env;
  const ads = env.ETHICALADS_PUBLISHER
    ? { provider: "ethicalads", publisher: env.ETHICALADS_PUBLISHER }
    : env.ADSENSE_CLIENT && env.ADSENSE_SLOT
      ? { provider: "adsense", client: env.ADSENSE_CLIENT, slot: env.ADSENSE_SLOT }
      : null;
  res.setHeader("Cache-Control", "public, max-age=300");
  res.status(200).json({
    deepScan: config.deepScan,
    paid: config.paid,
    freePerDay: config.paid ? FREE_PER_DAY : null,
    razorpayKeyId: config.paid && config.razorpay ? env.RAZORPAY_KEY_ID : null,
    // Credit packs by UPI only when there's no Razorpay; the UPI ID also powers the donation QR.
    upiCredits: config.paid && !config.razorpay && config.upi,
    upi: UPI_ID ? { id: UPI_ID, name: UPI_NAME, link: upiLink() } : null,
    packs: config.paid ? PACKS.map(({ id, scans, amount, currency, label }) => ({ id, scans, amount, currency, label })) : [],
    siteName: env.SITE_NAME || "AI Content Detector",
    donateUrl: env.DONATE_URL || null,
    ads,
  });
}
