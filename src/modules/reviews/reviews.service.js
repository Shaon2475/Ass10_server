import { db, oid } from '../../config/db.js';
import { HttpError } from '../../utils/http.js';
const R = () => db.collection('reviews');
export async function recalc(productId) {
  const [a] = await R().aggregate([{ $match: { productId } }, { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } }]).toArray();
  await db.collection('products').updateOne({ _id: oid(productId) }, { $set: { avgRating: a ? +a.avg.toFixed(1) : 0, reviewCount: a?.n || 0 } });
}
export const list = (q) => R().find(q.productId ? { productId: q.productId } : {}).sort({ createdAt: -1 }).limit(+q.limit || 50).toArray();
export const mine = (user) => R().find({ buyerId: user.id }).toArray();
export const sellerMine = (user, q) => R().find({ sellerId: user.id, ...(q.rating && { rating: +q.rating }), ...(q.productId && { productId: q.productId }) }).toArray();
export async function create(user, { productId, rating, comment }) {
  if (!(rating >= 1 && rating <= 5) || !comment) throw new HttpError(400, 'Rating 1-5 and comment required');
  if (!(await db.collection('orders').findOne({ buyerId: user.id, paymentStatus: 'paid', 'items.productId': productId }))) throw new HttpError(403, 'Only verified purchasers can review');
  const p = await db.collection('products').findOne({ _id: oid(productId) });
  if (!p || p.sellerId === user.id) throw new HttpError(403, 'Not allowed');
  try { await R().insertOne({ productId, productName: p.name, sellerId: p.sellerId, buyerId: user.id, reviewerName: user.name, rating: +rating, comment, createdAt: new Date() }); }
  catch { throw new HttpError(409, 'Already reviewed'); }
  await recalc(productId); return { ok: true };
}
export async function update(user, id, b) {
  const x = await R().findOneAndUpdate({ _id: oid(id), buyerId: user.id }, { $set: { rating: +b.rating, comment: b.comment, updatedAt: new Date() } });
  if (!x) throw new HttpError(404, 'Not found'); await recalc(x.productId); return { ok: true };
}
export async function remove(user, id) {
  const x = await R().findOneAndDelete({ _id: oid(id), buyerId: user.id });
  if (!x) throw new HttpError(404, 'Not found'); await recalc(x.productId); return { ok: true };
}
