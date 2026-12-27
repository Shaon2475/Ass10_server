import * as s from './wishlist.service.js';
export const list = (req) => s.list(req.user), add = (req) => s.add(req.user, req.params.id), remove = (req) => s.remove(req.user, req.params.id);
