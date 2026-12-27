import * as s from './products.service.js';
export const list = (req) => s.list(req.query), featured = () => s.featured(), trending = () => s.trending(), categories = (req) => s.categories(req.query), creators = () => s.creators();
export const bySeller = (req) => s.bySeller(req.params.id), getOne = (req) => s.getOne(req.params.id);
export const create = (req) => s.create(req.user, req.body), mine = (req) => s.mine(req.user), update = (req) => s.update(req.user, req.params.id, req.body), archive = (req) => s.archive(req.user, req.params.id);
