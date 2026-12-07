// Returns the balance for a Deep Scan key, and today's free scans left for this visitor.
import { config, redis, creditKey, freeKey, FREE_PER_DAY } from "./_lib.mjs";

export default async function handler(req, res) {
  if (!config.paid) return res.status(200).json({ paid: false });
  const key = String(req.headers["x-scan-key"] || "");
  try {
    const credits = key ? Number(await redis("GET", creditKey(key))) || 0 : null;
    const usedFree = Number(await redis("GET", freeKey(req))) || 0;
    return res.status(200).json({ paid: true, credits, freeLeft: Math.max(0, FREE_PER_DAY - usedFree) });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: "Couldn't check credits right now." });
  }
}
