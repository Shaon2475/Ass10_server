import { Router } from 'express';
import { wrap } from '../../utils/http.js';
import { verifyToken, verifyBuyer } from '../../middlewares/auth.js';
import * as c from './orders.controller.js';
const r = Router(); r.use(verifyToken);
r.post('/checkout', verifyBuyer, wrap(c.checkout)); r.post('/verify', wrap(c.verify)); r.post('/cancel', wrap(c.cancel)); r.post('/coupon', wrap(c.validateCoupon));
r.get('/updates', wrap(c.updates)); r.get('/mine', wrap(c.listMine)); r.get('/mine/:id', wrap(c.getMine)); r.get('/download/:productId', wrap(c.download));
export default r;
