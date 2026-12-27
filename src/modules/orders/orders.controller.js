import * as s from './orders.service.js';
export const checkout = (req) => s.checkout(req.user, req.body), verify = (req) => s.verify(req.user, req.body.sessionId), webhook = (req) => s.handleWebhook(req.body, req.headers['stripe-signature']);
export const cancel = (req) => s.cancel(req.user, req.body.orderId), validateCoupon = (req) => s.validateCoupon(req.user, req.body), updates = (req) => s.updates(req.user);
export const listMine = (req) => s.listMine(req.user, req.query), getMine = (req) => s.getMine(req.user, req.params.id), download = (req) => s.download(req.user, req.params.productId);
