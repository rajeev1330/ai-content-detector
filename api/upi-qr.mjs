// SVG QR code for a UPI payment. Amount comes from the server's pack list, never from the URL.
// /api/upi-qr                 -> donation QR (payer chooses the amount)
// /api/upi-qr?ref=DSXXXXXXXX  -> QR for that credit-pack order, with the exact amount and reference
import QRCode from "qrcode";
import { UPI_ID, redis, config, upiLink } from "./_lib.mjs";

export default async function handler(req, res) {
  if (!UPI_ID) return res.status(404).end();
  let link = upiLink();
  const ref = String(req.query?.ref || "");
  if (ref) {
    if (!config.redis || !/^DS[0-9A-F]{8}$/.test(ref)) return res.status(400).end();
    const raw = await redis("GET", `upi:${ref}`).catch(() => null);
    if (!raw) return res.status(404).end();
    link = upiLink({ amount: JSON.parse(raw).amount, note: ref });
  }
  const svg = await QRCode.toString(link, { type: "svg", margin: 2, errorCorrectionLevel: "M" });
  res.setHeader("content-type", "image/svg+xml");
  res.setHeader("cache-control", ref ? "private, max-age=3600" : "public, max-age=86400");
  return res.status(200).send(svg);
}
