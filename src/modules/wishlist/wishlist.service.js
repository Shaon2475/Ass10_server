import { db, oid } from '../../config/db.js';
import { HttpError } from '../../utils/http.js';
const U = () => db.collection('user');
export async function list(user) {
  const u = await U().findOne({ _id: oid(user.id) });
  return db.collection('products').find({ _id: { $in: (u.wishlist || []).map(oid) }, status: 'approved' }, { projection: { fileKey: 0 } }).toArray();
}
export async function add(user, id) {
  if (!(await db.collection('products').findOne({ _id: oid(id), status: 'approved' }))) throw new HttpError(404, 'Product not found');
  await U().updateOne({ _id: oid(user.id) }, { $addToSet: { wishlist: id } }); return { ok: true }; // $addToSet prevents duplicates
}
export const remove = async (user, id) => { await U().updateOne({ _id: oid(user.id) }, { $pull: { wishlist: id } }); return { ok: true }; };
