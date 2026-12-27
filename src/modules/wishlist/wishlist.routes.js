import { Router } from 'express';
import { wrap } from '../../utils/http.js';
import { verifyToken } from '../../middlewares/auth.js';
import * as c from './wishlist.controller.js';
const r = Router(); r.use(verifyToken); r.get('/', wrap(c.list)); r.post('/:id', wrap(c.add)); r.delete('/:id', wrap(c.remove)); export default r;
