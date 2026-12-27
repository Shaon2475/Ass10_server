// Challenge 4: the Express API accepts a Better Auth JWT (verified against Better Auth's JWKS) or, as fallback, the Better Auth session.
// Role and status are ALWAYS re-read from MongoDB; nothing is trusted from the client.
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { db } from '../config/db.js';
let _jwks; const jwks = () => (_jwks ??= createRemoteJWKSet(new URL(`${process.env.AUTH_URL}/api/auth/jwks`)));
async function emailFromJwt(authz) {
  if (!authz?.startsWith('Bearer ')) return null;
  try { const { payload } = await jwtVerify(authz.slice(7), jwks(), { issuer: process.env.AUTH_URL, audience: process.env.AUTH_URL }); return payload.email || null; } catch { return null; }
}
async function emailFromSession({ authorization, cookie }) {
  if (!authorization && !cookie) return null;
  try { const r = await fetch(`${process.env.AUTH_URL}/api/auth/get-session`, { headers: { ...(authorization && { authorization }), ...(cookie && { cookie }) } }); return r.ok ? (await r.json())?.user?.email || null : null; } catch { return null; }
}
export async function verifyToken(req, res, next) {
  if (!req.headers.authorization && !req.headers.cookie) return res.status(401).json({ message: 'Missing token' });
  const email = (await emailFromJwt(req.headers.authorization)) || (await emailFromSession(req.headers));
  if (!email) return res.status(401).json({ message: 'Invalid or expired token' });
  const u = await db.collection('user').findOne({ email });
  if (!u) return res.status(401).json({ message: 'User not found' });
  if (u.status === 'blocked') return res.status(403).json({ message: 'Account blocked' });
  req.user = { id: String(u._id), email: u.email, name: u.name, role: u.role || 'buyer' }; next();
}
const need = (...roles) => (req, res, next) => (roles.includes(req.user?.role) ? next() : res.status(403).json({ message: 'Forbidden' }));
export const verifyAdmin = need('admin'), verifySeller = need('seller'), verifyBuyer = need('buyer');
