import { db, oid, paged } from '../../config/db.js';
import { HttpError, esc } from '../../utils/http.js';
import { recalc } from '../reviews/reviews.service.js';
import { DEFAULT_CATEGORIES } from '../products/products.service.js';
const U = () => db.collection('user'), P = () => db.collection('products'), O = () => db.collection('orders'), ROLES = ['admin', 'seller', 'buyer'];
const lastAdmin = async (id) => (await U().findOne({ _id: oid(id) }))?.role === 'admin' && (await U().countDocuments({ role: 'admin', status: { $ne: 'blocked' } })) <= 1;
export const users = (q) => paged(U(), {}, q, { createdAt: -1 }, { password: 0, coupons: 0 });
export async function userDetail(id) {
  const u = await U().findOne({ _id: oid(id) }, { projection: { password: 0, coupons: 0 } }); if (!u) throw new HttpError(404, 'Not found');
  return { ...u, orders: await O().countDocuments({ buyerId: id }), products: await P().countDocuments({ sellerId: id }) };
}
export async function setRole(id, role) {
  if (!ROLES.includes(role)) throw new HttpError(400, 'Invalid role');
  if (role !== 'admin' && (await lastAdmin(id))) throw new HttpError(400, 'Cannot demote the only active admin');
  await U().updateOne({ _id: oid(id) }, { $set: { role } }); return { ok: true };
}
export async function setStatus(id, s) {
  const status = s === 'blocked' ? 'blocked' : 'active';
  if (status === 'blocked' && (await lastAdmin(id))) throw new HttpError(400, 'Cannot block the only active admin');
  await U().updateOne({ _id: oid(id) }, { $set: { status } });
  if (status === 'blocked') await db.collection('session').deleteMany({ $or: [{ userId: id }, { userId: oid(id) }] }); // revoke active sessions immediately
  return { ok: true };
}
export const sellerApps = () => U().find({ sellerApplication: { $exists: true } }).toArray();
export async function decideSeller(id, action) {
  const u = await U().findOne({ _id: oid(id) }); if (!u?.sellerApplication) throw new HttpError(404, 'No application');
  const ok = action === 'approve';
  await U().updateOne({ _id: u._id }, { $set: { 'sellerApplication.status': ok ? 'approved' : 'rejected', ...(ok && { role: u.role === 'admin' ? 'admin' : 'seller', storeName: u.sellerApplication.storeName }) } }); return { ok: true };
}
export const products = () => P().find().sort({ createdAt: -1 }).toArray();
export async function moderate(id, { action, reason }) {
  let set = { approve: { status: 'approved', rejectionReason: null }, archive: { status: 'archived' } }[action];
  if (action === 'reject') { if (!reason) throw new HttpError(400, 'Reason required'); set = { status: 'rejected', rejectionReason: reason }; }
  if (!set) throw new HttpError(400, 'Bad action'); await P().updateOne({ _id: oid(id) }, { $set: set }); return { ok: true };
}
export const removeProduct = async (id) => { await P().deleteOne({ _id: oid(id) }); return { ok: true }; };
export function orders(q) {
  const f = {}; if (q.status) f.orderStatus = q.status;
  if (q.q) f.$or = [{ buyerEmail: new RegExp(esc(q.q), 'i') }, ...(oid(q.q) ? [{ _id: oid(q.q) }] : [])];
  return paged(O(), f, q);
}
export async function orderDetail(id) { const o = await O().findOne({ _id: oid(id) }, { projection: { stripeSessionId: 0 } }); if (!o) throw new HttpError(404, 'Not found'); return o; }
export function payments(q) {
  const f = {}; if (q.status) f.paymentStatus = q.status; if (q.q) f.transactionId = new RegExp(esc(q.q), 'i');
  return paged(O(), f, q, { createdAt: -1 }, { stripeSessionId: 0 });
}
export async function removeReview(id, reason) {
  if (!reason) throw new HttpError(400, 'Moderation reason required');
  const r = await db.collection('reviews').findOneAndDelete({ _id: oid(id) }); if (r) await recalc(r.productId); return { ok: true };
}
export const coupons = () => U().aggregate([{ $match: { coupons: { $exists: true } } }, { $unwind: '$coupons' }, { $replaceRoot: { newRoot: '$coupons' } }, { $addFields: { _id: '$code' } }]).toArray();
export async function createCoupon(user, b) {
  const code = String(b.code || '').trim().toUpperCase(), { type, value, usageLimit, expiresAt } = b;
  if (!/^[A-Z0-9]{3,20}$/.test(code) || !['percent', 'fixed'].includes(type) || !(+value > 0) || (type === 'percent' && +value > 100) || !(+usageLimit >= 1) || !(new Date(expiresAt) > new Date())) throw new HttpError(400, 'Invalid coupon data');
  if (await U().findOne({ 'coupons.code': code })) throw new HttpError(409, 'Code already exists');
  await U().updateOne({ _id: oid(user.id) }, { $push: { coupons: { code, type, value: +value, usageLimit: +usageLimit, usedCount: 0, usedBy: [], expiresAt: new Date(expiresAt), createdAt: new Date() } } }); return { ok: true };
}
export const removeCoupon = async (code) => { await U().updateMany({}, { $pull: { coupons: { code } } }); return { ok: true }; };
export async function categoryList() {
  const extra = await U().aggregate([{ $match: { categories: { $exists: true } } }, { $unwind: '$categories' }, { $replaceRoot: { newRoot: '$categories' } }]).toArray();
  const all = [...DEFAULT_CATEGORIES.map((name) => ({ name, type: 'default' })), ...extra.map((c) => ({ name: c.name, type: 'custom' }))];
  return Promise.all(all.map(async (c) => ({ _id: c.name, ...c, products: await P().countDocuments({ category: c.name }) })));
}
export async function addCategory(user, raw) {
  const name = String(raw || '').trim();
  if (name.length < 2 || name.length > 40) throw new HttpError(400, 'Category name must be 2-40 characters');
  if ((await categoryList()).some((c) => c._id.toLowerCase() === name.toLowerCase())) throw new HttpError(409, 'Category already exists');
  await U().updateOne({ _id: oid(user.id) }, { $push: { categories: { name, createdAt: new Date() } } }); return { ok: true };
}
export async function removeCategory(name) {
  const c = (await categoryList()).find((x) => x._id === name);
  if (!c) throw new HttpError(404, 'Not found'); if (c.type === 'default') throw new HttpError(400, 'Default categories cannot be removed'); if (c.products) throw new HttpError(409, 'Category is in use by products');
  await U().updateMany({}, { $pull: { categories: { name } } }); return { ok: true };
}
export const verifications = () => U().find({ verification: { $exists: true } }, { projection: { name: 1, email: 1, verification: 1 } }).toArray();
export async function decideVerification(id, action) {
  const ok = action === 'approve';
  await U().updateOne({ _id: oid(id) }, { $set: { 'verification.status': ok ? 'approved' : 'rejected', verified: ok } });
  await P().updateMany({ sellerId: id }, { $set: { sellerVerified: ok } }); return { ok: true };
}
// Sales and earnings per seller from verified paid orders (same 10% commission as the seller dashboard); sellers with no sales are listed too
export async function earnings() {
  const rows = await O().aggregate([{ $match: { paymentStatus: 'paid' } }, { $unwind: '$items' },
    { $group: { _id: '$items.sellerId', sales: { $sum: '$items.qty' }, gross: { $sum: '$items.price' }, lastSale: { $max: '$createdAt' } } }]).toArray();
  const ids = rows.map((r) => r._id), [users, named] = await Promise.all([
    U().find({ $or: [{ role: 'seller' }, { _id: { $in: ids.map(oid).filter(Boolean) } }] }, { projection: { name: 1, email: 1, storeName: 1 } }).toArray(),
    P().aggregate([{ $match: { sellerId: { $in: ids } } }, { $group: { _id: '$sellerId', name: { $first: '$sellerName' } } }]).toArray()]);
  return [...new Set([...ids, ...users.map((u) => String(u._id))])].map((id) => {
    const r = rows.find((x) => x._id === id), u = users.find((x) => String(x._id) === id), gross = r?.gross || 0;
    return { _id: id, seller: u?.storeName || u?.name || named.find((x) => x._id === id)?.name || 'Unknown', email: u?.email || '', sales: r?.sales || 0, gross, commission: gross * 0.1, net: gross * 0.9, lastSale: r?.lastSale || null };
  }).sort((a, b) => b.gross - a.gross);
}
// Challenge 3: all dashboard numbers are aggregations
export async function stats() {
  const paid = { paymentStatus: 'paid' }, month = { $dateToString: { format: '%Y-%m', date: '$createdAt' } };
  const [total, roles, productCount, pending, orderCount, revenue, monthly, registrations, categories] = await Promise.all([
    U().countDocuments(), U().aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]).toArray(), P().countDocuments(), P().countDocuments({ status: 'pending' }), O().countDocuments(),
    O().aggregate([{ $match: paid }, { $group: { _id: null, t: { $sum: '$total' } } }]).toArray(),
    O().aggregate([{ $match: paid }, { $group: { _id: month, sales: { $sum: 1 }, revenue: { $sum: '$total' } } }, { $sort: { _id: 1 } }]).toArray(),
    U().aggregate([{ $group: { _id: month, n: { $sum: 1 } } }, { $sort: { _id: 1 } }]).toArray(), P().aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }]).toArray()]);
  return { users: total, roles, products: productCount, pending, orders: orderCount, revenue: revenue[0]?.t || 0, monthly, registrations, categories };
}
