// Classification, similarity, priority. Uses the Python service if reachable, else keyword rules.
const RULES = {
  'Roads': { sub: 'Pothole / road damage', words: ['pothole', 'road', 'crack', 'pavement', 'bridge'] },
  'Sanitation': { sub: 'Garbage accumulation', words: ['garbage', 'waste', 'trash', 'smell', 'dump', 'litter'] },
  'Water Supply': { sub: 'Water leakage / shortage', words: ['water', 'leak', 'pipe', 'tap', 'shortage'] },
  'Drainage': { sub: 'Drain blockage', words: ['drain', 'sewage', 'overflow', 'clog', 'flood'] },
  'Electrical': { sub: 'Streetlight fault', words: ['streetlight', 'light', 'lamp', 'electric', 'wire', 'pole'] },
};
export async function classify(text) {
  try {
    const r = await fetch(`${process.env.AI_SERVICE_URL}/classify`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(2500) });
    if (r.ok) return await r.json();
  } catch {}
  const t = text.toLowerCase(); let best = ['Public Infrastructure', 0];
  for (const [c, { words }] of Object.entries(RULES)) { const n = words.filter(w => t.includes(w)).length; if (n > best[1]) best = [c, n]; }
  return { category: best[0], subcategory: RULES[best[0]]?.sub || 'General', confidence: Math.min(0.95, 0.4 + best[1] * 0.2) };
}
const tok = s => new Set(s.toLowerCase().match(/[a-z0-9]+/g) || []);
export function similarity(a, b) { const A = tok(a), B = tok(b); const i = [...A].filter(x => B.has(x)).length; return i / (A.size + B.size - i || 1); }
const SENSITIVE = ['school', 'hospital', 'junction', 'bus stand', 'highway'];
export function priority({ text, category, duplicates = 0, ageDays = 0 }) {
  const t = text.toLowerCase(); let s = 20;
  if (SENSITIVE.some(w => t.includes(w))) s += 25;
  if (['accident', 'danger', 'live wire', 'deep', 'flood', 'child'].some(w => t.includes(w))) s += 25;
  if (['Water Supply', 'Drainage', 'Electrical'].includes(category)) s += 10;
  s += Math.min(duplicates * 4, 20) + Math.min(ageDays * 2, 15);
  s = Math.min(s, 100);
  return { score: s, level: s >= 75 ? 'Critical' : s >= 55 ? 'High' : s >= 35 ? 'Medium' : 'Low' };
}
