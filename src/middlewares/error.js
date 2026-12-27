export const notFound = (_q, res) => res.status(404).json({ message: 'Route not found' });
export const errorHandler = (e, _q, res, _n) => { console.error(e); res.status(500).json({ message: 'Server error' }); };
