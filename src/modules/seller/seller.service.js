import { db } from '../../config/db.js';
import { HttpError } from '../../utils/http.js';
const U = () => db.collection('user'), me = (u) => U().findOne({ email: u.email });
export async function apply(user, b) {
  const { storeName, storeDescription, contact, website } = b;
  if (!storeName || !storeDescription || !contact) throw new HttpError(400, 'Missing fields');
  if ((await me(user)).sellerApplication?.status === 'pending') throw new HttpError(409, 'Already pending');
  await U().updateOne({ email: user.email }, { $set: { sellerApplication: { storeName, storeDescription, contact, website, status: 'pending', createdAt: new Date() } } }); return { ok: true };
}
export const application = async (user) => (await me(user)).sellerApplication || null;
export const getVerification = async (user) => (await me(user)).verification || null;
export async function submitVerification(user, { businessName, idNumber, website }) {
  if (!businessName || !idNumber) throw new HttpError(400, 'Business name and ID number required');
  await U().updateOne({ email: user.email }, { $set: { verification: { status: 'pending', businessName, idNumber, website, submittedAt: new Date() } } }); return { ok: true };
}
const sales = (id) => [{ $match: { paymentStatus: 'paid', 'items.sellerId': id } }, { $unwind: '$items' }, { $match: { 'items.sellerId': id } },
  { $project: { orderId: '$_id', product: '$items.name', productId: '$items.productId', date: '$createdAt', qty: '$items.qty', gross: '$items.price', commission: { $multiply: ['$items.price', 0.1] }, net: { $multiply: ['$items.price', 0.9] } } }];
export const salesList = (user) => db.collection('orders').aggregate([...sales(user.id), { $sort: { date: -1 } }]).toArray();
export async function earnings(user) {
  const [t] = await db.collection('orders').aggregate([...sales(user.id), { $group: { _id: null, gross: { $sum: '$gross' }, commission: { $sum: '$commission' }, net: { $sum: '$net' } } }]).toArray();
  return t ? { gross: t.gross, commission: t.commission, net: t.net } : { gross: 0, commission: 0, net: 0 };
}
export async function stats(user) {
  const P = db.collection('products'), id = user.id;
  const [byStatus, rating, topProducts, monthly] = await Promise.all([
    P.aggregate([{ $match: { sellerId: id } }, { $group: { _id: '$status', n: { $sum: 1 } } }]).toArray(),
    P.aggregate([{ $match: { sellerId: id, reviewCount: { $gt: 0 } } }, { $group: { _id: null, avg: { $avg: '$avgRating' } } }]).toArray(),
    P.find({ sellerId: id }).sort({ totalSales: -1 }).limit(5).project({ name: 1, totalSales: 1 }).toArray(),
    db.collection('orders').aggregate([...sales(id), { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$date' } }, sales: { $sum: '$qty' }, earnings: { $sum: '$net' } } }, { $sort: { _id: 1 } }]).toArray()]);
  return { byStatus, avgRating: rating[0]?.avg || 0, topProducts, monthly };
}
export async function buyerStats(user) {
  const [s] = await db.collection('orders').aggregate([{ $match: { buyerId: user.id, paymentStatus: 'paid' } }, { $group: { _id: null, purchases: { $sum: 1 }, spent: { $sum: '$total' }, items: { $sum: { $size: '$items' } } } }]).toArray();
  return { ...(s || { purchases: 0, spent: 0, items: 0 }), reviews: await db.collection('reviews').countDocuments({ buyerId: user.id }),
    recent: await db.collection('orders').find({ buyerId: user.id, paymentStatus: 'paid' }).sort({ createdAt: -1 }).limit(5).toArray(), recentDownloads: ((await me(user)).recentDownloads || []).slice().reverse() };
}
// whitelist only: role / status can never be changed here
export async function updateProfile(user, { name, image, phone, bio }) {
  await U().updateOne({ email: user.email }, { $set: { ...(name && { name }), ...(image && { image }), phone, bio, updatedAt: new Date() } }); return { ok: true };
}
