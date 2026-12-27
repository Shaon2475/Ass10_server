export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
// controller fn(req) -> data. Errors with .status become JSON responses, others go to the error middleware.
export const wrap = (fn, status = 200) => (req, res, next) =>
  Promise.resolve(fn(req)).then((d) => res.status(status).json(d)).catch((e) => (e.status ? res.status(e.status).json({ message: e.message }) : next(e)));
export const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
