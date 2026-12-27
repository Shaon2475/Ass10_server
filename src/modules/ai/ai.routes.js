import { Router } from 'express';
import { wrap } from '../../utils/http.js';
import * as c from './ai.controller.js';
const r = Router(); r.post('/recommend', wrap(c.recommend)); export default r;
