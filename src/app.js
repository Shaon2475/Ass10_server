import express from 'express';
import cors from 'cors';
import { connect } from './config/db.js';
import { wrap } from './utils/http.js';
import { notFound, errorHandler } from './middlewares/error.js';
import * as orderCtrl from './modules/orders/orders.controller.js';
import products, { sellerProducts } from './modules/products/products.routes.js';
import seller from './modules/seller/seller.routes.js';
import orders from './modules/orders/orders.routes.js';
import reviews from './modules/reviews/reviews.routes.js';
import wishlist from './modules/wishlist/wishlist.routes.js';
import files from './modules/files/files.routes.js';
import ai from './modules/ai/ai.routes.js';
import contact from './modules/contact/contact.routes.js';
import admin from './modules/admin/admin.routes.js';
export const app = express();
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use((_q, _r, next) => connect().then(() => next(), next)); // Vercel never runs server.js, so connect here
app.post('/api/orders/webhook', express.raw({ type: 'application/json' }), wrap(orderCtrl.webhook)); // raw body needed for Stripe signature
app.use(express.json({ limit: '2mb' }));
app.get('/', (_q, res) => res.json({ name: 'PixelMart API', ok: true }));
app.use('/api/products', products); app.use('/api/seller/products', sellerProducts); app.use('/api/seller', seller); app.use('/api/orders', orders);
app.use('/api/reviews', reviews); app.use('/api/wishlist', wishlist); app.use('/api/files', files); app.use('/api/ai', ai); app.use('/api/contact', contact); app.use('/api/admin', admin);
app.use(notFound); app.use(errorHandler);
export default app; // Vercel entry point
