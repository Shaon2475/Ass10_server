import { db } from '../../config/db.js';
import { HttpError } from '../../utils/http.js';
const SYSTEM = 'You recommend digital products from the provided catalog only. Reply ONLY with JSON: {"summary":"one short sentence","ids":["<_id>", ...up to 5]}';

async function callModel(prompt) {
  if (process.env.GEMINI_API_KEY) {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } }) });
    if (!r.ok) throw new HttpError(502, 'AI service unavailable, please try again');
    return (await r.json()).candidates?.[0]?.content?.parts?.[0]?.text;
  }
  if (process.env.ANTHROPIC_API_KEY) {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-sonnet-5-5', max_tokens: 600, system: SYSTEM, messages: [{ role: 'user', content: prompt }] }) });
    if (!r.ok) throw new HttpError(502, 'AI service unavailable, please try again');
    return (await r.json()).content?.[0]?.text;
  }
  throw new HttpError(503, 'AI is not configured');
}
export async function recommend(body) {
  const query = String(body.query || '').slice(0, 300); if (!query) throw new HttpError(400, 'Query required');
  const catalog = await db.collection('products').find({ status: 'approved' }).limit(60).project({ name: 1, category: 1, shortDescription: 1, tags: 1, price: 1 }).toArray();
  const text = await callModel(`Catalog: ${JSON.stringify(catalog)}\n\nUser request: ${query}`);
  try { const out = JSON.parse(String(text).replace(/```json|```/g, '').trim()), set = new Set(out.ids); return { summary: out.summary, products: catalog.filter((p) => set.has(String(p._id))) }; }
  catch { throw new HttpError(502, 'Could not parse AI response'); }
}