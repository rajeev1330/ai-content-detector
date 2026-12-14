// Creates a Razorpay order for a Deep Scan credit pack.
import { config, PACKS, redis, razorpay, readBody } from "./_lib.mjs";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!config.paid || !config.razorpay) return res.status(503).json({ error: "Card payments are not set up on this site." });
  const pack = PACKS.find((p) => p.id === readBody(req).pack);
  if (!pack) return res.status(400).json({ error: "Unknown pack." });
  try {
    const order = await razorpay("/orders", {
      amount: pack.amount,
      currency: pack.currency || "INR",
      receipt: `ds_${Date.now()}`,
      notes: { pack: pack.id, scans: String(pack.scans) },
    });
    // Remember which pack this order is for; the price is never taken from the browser.
    await redis("SET", `order:${order.id}`, JSON.stringify({ pack: pack.id, scans: pack.scans }), "EX", 60 * 60 * 24 * 7);
    return res.status(200).json({ orderId: order.id, amount: order.amount, currency: order.currency });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: "Couldn't start the payment. Please try again." });
  }
}
