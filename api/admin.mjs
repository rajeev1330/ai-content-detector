// Site owner's approval queue for UPI payments. Protected by the ADMIN_TOKEN env var (sent as x-admin-token).
// GET  -> {pending:[...], recent:[...]}
// POST {ref, action:"approve"|"reject"}
import { config, redis, readBody, isAdmin, newScanKey, creditKey } from "./_lib.mjs";

const TTL = 60 * 60 * 24 * 30;

export default async function handler(req, res) {
  if (!config.upi || !config.redis) return res.status(503).json({ error: "UPI payments are not set up (need UPI_ID, ADMIN_TOKEN and Redis)." });
  if (!isAdmin(req)) return res.status(401).json({ error: "Wrong admin token." });
  try {
    if (req.method === "GET") {
      const refs = (await redis("SMEMBERS", "upi:pending")) || [];
      const pending = [];
      for (const ref of refs) {
        const raw = await redis("GET", `upi:${ref}`);
        if (!raw) { await redis("SREM", "upi:pending", ref); continue; }
        const { claimHash, key, ...o } = JSON.parse(raw);
        pending.push(o);
      }
      pending.sort((a, b) => a.submitted - b.submitted);
      return res.status(200).json({ pending });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
    const { ref, action } = readBody(req);
    const raw = await redis("GET", `upi:${ref}`);
    if (!raw) return res.status(404).json({ error: "Unknown reference." });
    const o = JSON.parse(raw);
    if (o.status !== "submitted") return res.status(409).json({ error: `Already ${o.status}.` });
    // Guard against a double click issuing two keys.
    if ((await redis("SET", `upi:${ref}:lock`, "1", "NX", "EX", 60)) !== "OK") return res.status(409).json({ error: "Already being processed." });
    if (action === "approve") {
      o.key = newScanKey();
      await redis("INCRBY", creditKey(o.key), o.scans);
      o.status = "approved";
    } else if (action === "reject") {
      o.status = "rejected";
    } else return res.status(400).json({ error: "Unknown action." });
    o.decided = Date.now();
    await redis("SET", `upi:${ref}`, JSON.stringify(o), "EX", TTL);
    await redis("SREM", "upi:pending", ref);
    return res.status(200).json({ ok: true, status: o.status });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: "Storage error. Try again." });
  }
}
