import { Router } from 'express';
import { wrap } from '../../utils/http.js';
import { verifyToken, verifySeller } from '../../middlewares/auth.js';
import * as c from './files.controller.js';
const r = Router(); r.post('/upload-url', verifyToken, verifySeller, wrap(c.uploadUrl)); export default r;
