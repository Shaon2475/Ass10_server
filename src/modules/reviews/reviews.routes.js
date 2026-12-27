import { Router } from 'express';
import { wrap } from '../../utils/http.js';
import { verifyToken, verifyBuyer } from '../../middlewares/auth.js';
import * as c from './reviews.controller.js';
const r = Router();
r.get('/', wrap(c.list)); r.get('/mine', verifyToken, wrap(c.mine)); r.get('/seller/mine', verifyToken, wrap(c.sellerMine));
r.post('/', verifyToken, verifyBuyer, wrap(c.create, 201)); r.put('/:id', verifyToken, wrap(c.update)); r.delete('/:id', verifyToken, wrap(c.remove));
export default r;
