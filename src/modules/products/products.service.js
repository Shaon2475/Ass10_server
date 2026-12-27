import { db, oid } from '../../config/db.js';
import { HttpError, esc } from '../../utils/http.js';
const P = () => db.collection('products'), PUBLIC = { fileKey: 0 };
const SORT = { 'price-asc': { finalPrice: 1 }, 'price-desc': { finalPrice: -1 }, popular: { totalSales: -1 }, new: { createdAt: -1 } };
// Challenges 1 & 2: search + filters + sort + pagination together, in one backend pipeline
export async function list(query) {
  const { q, category, minPrice, maxPrice, rating, fileType, seller, sort = 'new' } = query;
  const page = Math.max(1, +query.page || 1), limit = Math.min(48, +query.limit || 12), m = { status: 'approved' };
  if (q) { const rx = new RegExp(esc(q), 'i'); m.$or = [{ name: rx }, { description: rx }, { tags: rx }, { sellerName: rx }, { fileType: rx }]; }
  if (category) m.category = category; if (fileType) m.fileType = fileType; if (seller) m.sellerId = seller; if (rating) m.avgRating = { $gte: +rating };
  const price = {}; if (minPrice) price.$gte = +minPrice; if (maxPrice) price.$lte = +maxPrice;
  const [{ items, total }] = await P().aggregate([{ $match: m }, { $addFields: { finalPrice: { $ifNull: ['$discountPrice', '$price'] } } },
    ...(Object.keys(price).length ? [{ $match: { finalPrice: price } }] : []), { $project: PUBLIC },
    { $facet: { items: [{ $sort: SORT[sort] || SORT.new }, { $skip: (page - 1) * limit }, { $limit: limit }], total: [{ $count: 'n' }] } }]).toArray();
  const n = total[0]?.n || 0;
  return { items, total: n, page, pageSize: limit, totalPages: Math.ceil(n / limit) };
}
export const featured = () => P().find({ status: 'approved' }, { projection: PUBLIC }).sort({ avgRating: -1 }).limit(6).toArray();
export const trending = () => P().find({ status: 'approved' }, { projection: PUBLIC }).sort({ totalSales: -1 }).limit(8).toArray();
export const DEFAULT_CATEGORIES = ['Website Templates', 'UI Kits', 'Source Code', 'Graphics', 'Illustrations', 'E-books', 'Presentations'];
// ?used=1 -> categories that currently have approved products (Explore filter); otherwise all active categories (seller dropdown)
export async function categories(q = {}) {
  if (q.used) return P().distinct('category', { status: 'approved' });
  const extra = await db.collection('user').aggregate([{ $match: { categories: { $exists: true } } }, { $unwind: '$categories' }, { $group: { _id: '$categories.name' } }]).toArray();
  return [...new Set([...DEFAULT_CATEGORIES, ...extra.map((x) => x._id)])];
}
export const creators = () => P().aggregate([{ $match: { status: 'approved' } }, { $group: { _id: '$sellerId', name: { $first: '$sellerName' }, image: { $first: '$sellerImage' }, products: { $sum: 1 } } }, { $sort: { products: -1 } }, { $limit: 6 }]).toArray();
export async function bySeller(id) {
  const u = await db.collection('user').findOne({ _id: oid(id) }, { projection: { name: 1, image: 1, bio: 1, storeName: 1, verified: 1 } });
  if (!u) throw new HttpError(404, 'Seller not found');
  return { seller: u, products: await P().find({ sellerId: id, status: 'approved' }, { projection: PUBLIC }).toArray() };
}
export async function getOne(id) {
  const p = await P().findOne({ _id: oid(id), status: 'approved' }, { projection: PUBLIC });
  if (!p) throw new HttpError(404, 'Not found'); return p;
}
const pick = (b) => ({ name: b.name, category: b.category, shortDescription: b.shortDescription, description: b.description, thumbnail: b.thumbnail, previews: b.previews || [],
  price: +b.price, discountPrice: b.discountPrice ? +b.discountPrice : null, tags: b.tags || [], fileType: b.fileType, fileSize: b.fileSize });
const valid = (d) => d.name && d.category && d.shortDescription && d.description && d.thumbnail && d.price > 0 && d.fileType && d.fileSize && (!d.discountPrice || d.discountPrice < d.price);
const ownsKey = (key, uid) => !!key?.startsWith(`products/${uid}/`);
export async function create(user, b) {
  const d = pick(b);
  if (!valid(d) || !ownsKey(b.fileKey, user.id)) throw new HttpError(400, 'Missing or invalid fields');
  if (!(await categories()).includes(d.category)) throw new HttpError(400, 'Invalid category');
  const u = await db.collection('user').findOne({ _id: oid(user.id) });
  const { insertedId } = await P().insertOne({ ...d, fileKey: b.fileKey, status: 'pending', sellerId: user.id, sellerName: u.storeName || u.name, sellerImage: u.image || '', sellerVerified: !!u.verified,
    totalSales: 0, avgRating: 0, reviewCount: 0, createdAt: new Date(), updatedAt: new Date() });
  return { _id: insertedId };
}
export const mine = (user) => P().find({ sellerId: user.id }).sort({ createdAt: -1 }).toArray();
export async function update(user, id, b) {
  const d = pick(b); if (!valid(d)) throw new HttpError(400, 'Invalid fields');
  if (!(await categories()).includes(d.category)) throw new HttpError(400, 'Invalid category');
  const set = { ...d, status: 'pending', rejectionReason: null, updatedAt: new Date(), lastUpdate: { at: new Date(), note: b.updateNote || 'Product updated' } };
  if (ownsKey(b.fileKey, user.id)) set.fileKey = b.fileKey;
  const x = await P().updateOne({ _id: oid(id), sellerId: user.id }, { $set: set });
  if (!x.matchedCount) throw new HttpError(404, 'Not found'); return { ok: true };
}
export async function archive(user, id) {
  const x = await P().updateOne({ _id: oid(id), sellerId: user.id }, { $set: { status: 'archived' } });
  if (!x.matchedCount) throw new HttpError(404, 'Not found'); return { ok: true };
}
