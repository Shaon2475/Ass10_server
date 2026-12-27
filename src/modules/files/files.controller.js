import * as s from './files.service.js';
export const uploadUrl = (req) => s.uploadUrl(req.user, req.body);
