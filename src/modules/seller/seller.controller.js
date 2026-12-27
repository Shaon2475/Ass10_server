import * as s from './seller.service.js';
export const apply = (req) => s.apply(req.user, req.body), application = (req) => s.application(req.user), getVerification = (req) => s.getVerification(req.user), submitVerification = (req) => s.submitVerification(req.user, req.body);
export const sales = (req) => s.salesList(req.user), earnings = (req) => s.earnings(req.user), stats = (req) => s.stats(req.user), buyerStats = (req) => s.buyerStats(req.user), updateProfile = (req) => s.updateProfile(req.user, req.body);
