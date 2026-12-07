// Shared helpers for the serverless functions. Files starting with "_" are not deployed as endpoints by Vercel.
import crypto from "node:crypto";

const env = process.env;

// Upstash Redis over its REST API (works with Vercel's Upstash/KV integration env names too).
const REDIS_URL = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || "";
const REDIS_TOKEN = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || "";

export const config = {
  deepScan: Boolean(env.ANTHROPIC_API_KEY),
  redis: Boolean(REDIS_URL && REDIS_TOKEN),
  razorpay: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
  // Plain UPI ID: payments are confirmed by hand on /admin.html, which needs ADMIN_TOKEN.
  upi: Boolean(env.UPI_ID && env.ADMIN_TOKEN),
};
// Paid mode: Deep Scan needs credits once a payment method and storage are both configured.
config.paid = config.deepScan && config.redis && (config.razorpay || config.upi);

export const UPI_ID = env.UPI_ID || "";
export const UPI_NAME = env.UPI_NAME || env.SITE_NAME || "AI Content Detector";

// Standard UPI deep link; every UPI app (GPay, PhonePe, Paytm, BHIM) understands it.
export function upiLink({ amount, note } = {}) {
  // Keep "@" in the UPI ID and use %20 for spaces: some UPI apps mis-read %40 and "+".
  const enc = (s) => encodeURIComponent(s).replace(/%40/g, "@");
  let q = `pa=${enc(UPI_ID)}&pn=${enc(UPI_NAME)}&cu=INR`;
  if (amount) q += `&am=${(amount / 100).toFixed(2)}`;
  if (note) q += `&tn=${enc(note)}`;
  return "upi://pay?" + q;
}

export function isAdmin(req) {
  const a = Buffer.from(String(req.headers["x-admin-token"] || "")), b = Buffer.from(env.ADMIN_TOKEN || "");
  return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const FREE_PER_DAY = Math.max(0, parseInt(env.FREE_DEEP_SCANS_PER_DAY ?? "2", 10) || 0);

// Credit packs. Amounts are in the smallest currency unit (paise for INR).
const DEFAULT_PACKS = [
  { id: "p25", scans: 25, amount: 9900, currency: "INR", label: "25 Deep Scans" },
  { id: "p100", scans: 100, amount: 29900, currency: "INR", label: "100 Deep Scans" },
];
export const PACKS = (() => {
  try { const p = JSON.parse(env.DEEP_SCAN_PACKS || "null"); if (Array.isArray(p) && p.length) return p; } catch {}
  return DEFAULT_PACKS;
})();

export async function redis(...command) {
  const r = await fetch(REDIS_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(command),
  });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(`Redis error: ${j.error || r.status}`);
  return j.result;
}

export const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
// Keys are stored hashed, so a leaked database doesn't leak usable keys.
export const creditKey = (key) => `credits:${sha256(String(key))}`;
export const newScanKey = () => "ds_" + crypto.randomBytes(18).toString("base64url");

export function readBody(req) {
  return typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
}

export function clientIp(req) {
  const xf = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return xf || req.socket?.remoteAddress || "unknown";
}

// Per-visitor daily counter for free Deep Scans. The IP is hashed with a secret salt and never stored.
export const freeKey = (req) =>
  `free:${new Date().toISOString().slice(0, 10)}:${sha256(clientIp(req) + (env.IP_SALT || env.RAZORPAY_KEY_SECRET || ""))}`;

export function verifyRazorpaySignature(orderId, paymentId, signature) {
  const expected = crypto.createHmac("sha256", env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(String(signature || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function razorpay(path, body) {
  const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const r = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Basic ${auth}`, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Razorpay error: ${j.error?.description || r.status}`);
  return j;
}
