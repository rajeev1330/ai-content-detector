// Verifies a Razorpay payment and issues a Deep Scan key with credits.
// Idempotent per order: calling it again returns the same key, so a dropped connection can be retried.
import { config, redis, readBody, verifyRazorpaySignature, newScanKey, creditKey } from "./_lib.mjs";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!config.paid || !config.razorpay) return res.status(503).json({ error: "Card payments are not set up on this site." });
  const { orderId, paymentId, signature } = readBody(req);
  if (!orderId || !paymentId || !verifyRazorpaySignature(orderId, paymentId, signature)) {
    return res.status(400).json({ error: "Payment could not be verified." });
  }
  try {
    const raw = await redis("GET", `order:${orderId}`);
    if (!raw) return res.status(404).json({ error: "Order not found or expired. Contact us with your payment ID." });
    const order = JSON.parse(raw);

    // Only the first verify for an order issues a key.
    const key = newScanKey();
    const claimed = await redis("SET", `order:${orderId}:key`, key, "NX");
    if (claimed !== "OK") {
      const existing = await redis("GET", `order:${orderId}:key`);
      const credits = Number(await redis("GET", creditKey(existing))) || 0;
      return res.status(200).json({ key: existing, credits });
    }
    const credits = await redis("INCRBY", creditKey(key), order.scans);
    await redis("SET", `order:${orderId}:payment`, paymentId);
    return res.status(200).json({ key, credits });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: "Payment received but the key couldn't be issued yet. Please retry." });
  }
}
