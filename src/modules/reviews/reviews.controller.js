import * as s from './reviews.service.js';
export const list = (req) => s.list(req.query), mine = (req) => s.mine(req.user), sellerMine = (req) => s.sellerMine(req.user, req.query);
export const create = (req) => s.create(req.user, req.body), update = (req) => s.update(req.user, req.params.id, req.body), remove = (req) => s.remove(req.user, req.params.id);
