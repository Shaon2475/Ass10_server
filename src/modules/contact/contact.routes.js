import { Router } from 'express';
import { wrap } from '../../utils/http.js';
import * as c from './contact.controller.js';
const r = Router(); r.post('/', wrap(c.submit)); export default r;
