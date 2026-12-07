// Credit packs paid by plain UPI (no payment gateway).
// A bare UPI ID can't tell us a payment arrived, so the buyer submits their UTR (UPI transaction ID)
// and the site owner approves it on /admin.html after checking the bank app. The buyer's page then picks up the key.
//
// POST {action:"create", pack}               -> {ref, claim, amount, link}
// POST {action:"submit", ref, claim, utr}     -> {status:"submitted"}
// GET  ?ref=..&claim=..                       -> {status, key?, credits?}
import crypto from "node:crypto";
import { config, PACKS, redis, readBody, sha256, upiLink } from "./_lib.mjs";

const TTL = 60 * 60 * 24 * 30;
const newRef = () => "DS" + crypto.randomBytes(4).toString("hex").toUpperCase();

export default async function handler(req, res) {
  if (!config.paid || !config.upi) return res.status(503).json({ error: "UPI payments are not set up on this site." });
  try {
    if (req.method === "GET") {
      const ref = String(req.query?.ref || ""), claim = String(req.query?.claim || "");
      const raw = ref && (await redis("GET", `upi:${ref}`));
      if (!raw) return res.status(404).json({ error: "Unknown payment reference." });
      const o = JSON.parse(raw);
      if (o.claimHash !== sha256(claim)) return res.status(403).json({ error: "Not your payment." });
      return res.status(200).json({ status: o.status, key: o.status === "approved" ? o.key : undefined, credits: o.status === "approved" ? o.scans : undefined });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
    const body = readBody(req);

    if (body.action === "create") {
      const pack = PACKS.find((p) => p.id === body.pack);
      if (!pack || (pack.currency || "INR") !== "INR") return res.status(400).json({ error: "Unknown pack." });
      const ref = newRef(), claim = crypto.randomBytes(16).toString("base64url");
      const order = { ref, pack: pack.id, label: pack.label, scans: pack.scans, amount: pack.amount, claimHash: sha256(claim), status: "awaiting", created: Date.now() };
      await redis("SET", `upi:${ref}`, JSON.stringify(order), "EX", TTL);
      return res.status(200).json({ ref, claim, amount: pack.amount, link: upiLink({ amount: pack.amount, note: ref }) });
    }

    if (body.action === "submit") {
      const ref = String(body.ref || ""), utr = String(body.utr || "").replace(/\s/g, "");
      if (!/^\d{12}$/.test(utr)) return res.status(400).json({ error: "The UTR / UPI transaction ID is the 12-digit number in your UPI app's payment details." });
      const raw = await redis("GET", `upi:${ref}`);
      if (!raw) return res.status(404).json({ error: "This payment reference has expired. Please start again." });
      const o = JSON.parse(raw);
      if (o.claimHash !== sha256(String(body.claim || ""))) return res.status(403).json({ error: "Not your payment." });
      if (o.status === "approved") return res.status(200).json({ status: o.status });
      // A UTR can be used for one order only.
      const taken = await redis("SET", `utr:${utr}`, ref, "NX", "EX", TTL);
      if (taken !== "OK" && (await redis("GET", `utr:${utr}`)) !== ref) return res.status(409).json({ error: "That UTR was already submitted." });
      Object.assign(o, { status: "submitted", utr, submitted: Date.now() });
      await redis("SET", `upi:${ref}`, JSON.stringify(o), "EX", TTL);
      await redis("SADD", "upi:pending", ref);
      return res.status(200).json({ status: "submitted" });
    }
    return res.status(400).json({ error: "Unknown action." });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: "Something went wrong. Please try again." });
  }
}
