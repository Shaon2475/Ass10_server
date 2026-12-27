import { MongoClient, ObjectId } from 'mongodb';
const client = new MongoClient(process.env.MONGODB_URI);
export let db;
export const oid = (id) => { try { return new ObjectId(String(id)); } catch { return null; } };
export async function paged(col, filter, q = {}, sort = { createdAt: -1 }, projection = {}) {
  const page = Math.max(1, +q.page || 1), limit = Math.min(50, +q.limit || 10);
  const [items, total] = await Promise.all([col.find(filter, { projection }).sort(sort).skip((page - 1) * limit).limit(limit).toArray(), col.countDocuments(filter)]);
  return { items, total, page, pageSize: limit, totalPages: Math.ceil(total / limit) };
}
// Serverless-safe: one connection per instance, shared by every request; a failed attempt is retried on the next request
let ready;
export const connect = () => (ready ??= init().catch((e) => { ready = undefined; throw e; }));
async function init() {
  await client.connect();
  db = client.db(process.env.DB_NAME || 'pixelmart');
  const p = db.collection('products'), o = db.collection('orders');
  await Promise.all([
    p.createIndex({ name: 'text', description: 'text', tags: 'text' }), p.createIndex({ status: 1, category: 1, createdAt: -1 }),
    p.createIndex({ status: 1, totalSales: -1 }), p.createIndex({ sellerId: 1, status: 1 }),
    o.createIndex({ buyerId: 1, createdAt: -1 }), o.createIndex({ 'items.sellerId': 1, paymentStatus: 1 }), o.createIndex({ stripeSessionId: 1 }, { sparse: true }),
    db.collection('reviews').createIndex({ productId: 1, buyerId: 1 }, { unique: true }),
  ]);
}
