import * as s from './admin.service.js';
const p = (req) => req.params.id;
export const users = (req) => s.users(req.query), userDetail = (req) => s.userDetail(p(req)), setRole = (req) => s.setRole(p(req), req.body.role), setStatus = (req) => s.setStatus(p(req), req.body.status);
export const sellerApps = () => s.sellerApps(), decideSeller = (req) => s.decideSeller(p(req), req.body.action);
export const products = () => s.products(), moderate = (req) => s.moderate(p(req), req.body), removeProduct = (req) => s.removeProduct(p(req));
export const orders = (req) => s.orders(req.query), orderDetail = (req) => s.orderDetail(p(req)), payments = (req) => s.payments(req.query), removeReview = (req) => s.removeReview(p(req), req.body?.reason);
export const coupons = () => s.coupons(), createCoupon = (req) => s.createCoupon(req.user, req.body), removeCoupon = (req) => s.removeCoupon(req.params.code);
export const categories = () => s.categoryList(), addCategory = (req) => s.addCategory(req.user, req.body.name), removeCategory = (req) => s.removeCategory(req.params.name);
export const verifications = () => s.verifications(), decideVerification = (req) => s.decideVerification(p(req), req.body.action), stats = () => s.stats(), earnings = () => s.earnings();
