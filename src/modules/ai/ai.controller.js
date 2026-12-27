import * as s from './ai.service.js';
export const recommend = (req) => s.recommend(req.body);
