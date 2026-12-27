import Stripe from 'stripe';
import { db, oid, paged } from '../../config/db.js';
import { HttpError } from '../../utils/http.js';
import { signedDownload } from '../files/files.service.js';
const O = () => db.collection('orders'), stripe = () => new Stripe(process.env.STRIPE_SECRET_KEY);
// Optional 3: coupons are embedded in admin user docs and validated only here
async function applyCoupon(code, buyerId, total) {
  if (!code) return { discount: 0 };
  const C = String(code).trim().toUpperCase();
  const a = await db.collection('user').findOne({ 'coupons.code': C }, { projection: { coupons: 1 } }), c = a?.coupons.find((x) => x.code === C);
  if (!c) throw new HttpError(400, 'Invalid coupon code');
  if (new Date(c.expiresAt) < new Date()) throw new HttpError(400, 'Coupon has expired');
  if (c.usedCount >= c.usageLimit) throw new HttpError(400, 'Coupon usage limit reached');
  if (c.usedBy?.includes(buyerId)) throw new HttpError(400, 'You already used this coupon');
  return { discount: +(c.type === 'percent' ? (total * c.value) / 100 : Math.min(c.value, total)).toFixed(2), code: c.code };
}
const priced = async (ids, sellerNot) => {
  const products = await db.collection('products').find({ _id: { $in: [...new Set((ids || []).map(oid).filter(Boolean))] }, status: 'approved', ...(sellerNot && { sellerId: { $ne: sellerNot } }) }).toArray();
  return { products, subtotal: products.reduce((s, p) => s + p.price, 0), total: products.reduce((s, p) => s + (p.discountPrice ?? p.price), 0) };
};
export async function validateCoupon(user, b) { const { total } = await priced(b.productIds); return applyCoupon(b.code, user.id, total); }
export async function checkout(user, b) {
  const { products, subtotal, total } = await priced(b.productIds, user.id);
  if (!products.length) throw new HttpError(400, 'No purchasable products');
  const cp = await applyCoupon(b.couponCode, user.id, total), finalTotal = +(total - cp.discount).toFixed(2);
  const order = { buyerId: user.id, buyerEmail: user.email, buyerName: user.name,
    items: products.map((p) => ({ productId: String(p._id), name: p.name, sellerId: p.sellerId, price: p.discountPrice ?? p.price, qty: 1 })),
    subtotal, discount: +(subtotal - total + cp.discount).toFixed(2), couponCode: cp.code || null, couponDiscount: cp.discount, total: finalTotal, paymentStatus: 'pending', orderStatus: 'processing', createdAt: new Date() };
  const { insertedId } = await O().insertOne(order);
  const s = await stripe().checkout.sessions.create({ mode: 'payment', customer_email: user.email, client_reference_id: String(insertedId),
    line_items: order.items.map((i) => ({ quantity: 1, price_data: { currency: 'usd', unit_amount: Math.round(i.price * (finalTotal / total) * 100), product_data: { name: i.name } } })),
    success_url: `${process.env.CLIENT_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`, cancel_url: `${process.env.CLIENT_URL}/payment/cancelled?order=${insertedId}` });
  await O().updateOne({ _id: insertedId }, { $set: { stripeSessionId: s.id } });
  return { url: s.url, orderId: insertedId };
}
// Idempotent: called by both the webhook and the success-page verify; whichever runs first wins
export async function finalizePaid(o, paymentIntent) {
  const up = await O().updateOne({ _id: o._id, paymentStatus: { $ne: 'paid' } }, { $set: { paymentStatus: 'paid', orderStatus: 'completed', gateway: 'Stripe', transactionId: paymentIntent, validatedAt: new Date() } });
  if (!up.modifiedCount) return;
  await db.collection('products').updateMany({ _id: { $in: o.items.map((i) => oid(i.productId)) } }, { $inc: { totalSales: 1 } });
  if (o.couponCode) await db.collection('user').updateOne({ 'coupons.code': o.couponCode }, { $inc: { 'coupons.$.usedCount': 1 }, $addToSet: { 'coupons.$.usedBy': o.buyerId } });
}
export async function verify(user, sessionId) {
  const s = await stripe().checkout.sessions.retrieve(sessionId), o = await O().findOne({ stripeSessionId: s.id, buyerId: user.id });
  if (!o) throw new HttpError(404, 'Order not found');
  if (s.payment_status !== 'paid') { await O().updateOne({ _id: o._id, paymentStatus: 'pending' }, { $set: { paymentStatus: 'failed', orderStatus: 'failed' } }); throw new HttpError(402, 'Payment not completed'); }
  await finalizePaid(o, typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id);
  return { ok: true, orderId: o._id };
}
// Stripe is the source of truth: signed webhook confirms paid / expired / failed even if the buyer closes the tab
export async function handleWebhook(raw, sig) {
  let ev; try { ev = stripe().webhooks.constructEvent(raw, sig, process.env.STRIPE_WEBHOOK_SECRET); } catch { throw new HttpError(400, 'Invalid signature'); }
  const s = ev.data.object, o = await O().findOne({ stripeSessionId: s.id });
  if (o) {
    if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev.type) && s.payment_status === 'paid') await finalizePaid(o, s.payment_intent);
    const end = { 'checkout.session.expired': 'cancelled', 'checkout.session.async_payment_failed': 'failed' }[ev.type];
    if (end) await O().updateOne({ _id: o._id, paymentStatus: 'pending' }, { $set: { paymentStatus: end, orderStatus: end } });
  }
  return { received: true };
}
export const cancel = async (user, orderId) => { await O().updateOne({ _id: oid(orderId), buyerId: user.id, paymentStatus: 'pending' }, { $set: { paymentStatus: 'cancelled', orderStatus: 'cancelled' } }); return { ok: true }; };
export const listMine = (user, q) => paged(O(), { buyerId: user.id }, q);
export async function getMine(user, id) { const o = await O().findOne({ _id: oid(id), buyerId: user.id }); if (!o) throw new HttpError(404, 'Not found'); return o; }
export async function download(user, productId) {
  if (!(await O().findOne({ buyerId: user.id, paymentStatus: 'paid', 'items.productId': productId }))) throw new HttpError(403, 'Purchase required');
  const p = await db.collection('products').findOne({ _id: oid(productId) });
  await db.collection('user').updateOne({ _id: oid(user.id) }, { $push: { recentDownloads: { $each: [{ productId: String(p._id), name: p.name, at: new Date() }], $slice: -5 } } });
  return { url: await signedDownload(p.fileKey) };
}
// Optional 5: purchased products updated after purchase
export const updates = (user) => O().aggregate([{ $match: { buyerId: user.id, paymentStatus: 'paid' } }, { $unwind: '$items' },
  { $lookup: { from: 'products', let: { pid: { $toObjectId: '$items.productId' } }, pipeline: [{ $match: { $expr: { $eq: ['$_id', '$$pid'] } } }, { $project: { name: 1, lastUpdate: 1 } }], as: 'p' } }, { $unwind: '$p' },
  { $match: { $expr: { $gt: ['$p.lastUpdate.at', '$createdAt'] } } }, { $project: { _id: '$p._id', product: '$p.name', note: '$p.lastUpdate.note', updatedAt: '$p.lastUpdate.at' } }, { $sort: { updatedAt: -1 } }]).toArray();
