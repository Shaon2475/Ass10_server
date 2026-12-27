// node scripts/make-admin.js you@email.com  (register that user first)
import 'dotenv/config';
import { connect, db } from '../src/config/db.js';
await connect();
const x = await db.collection('user').updateOne({ email: process.argv[2] }, { $set: { role: 'admin', status: 'active' } });
console.log(x.matchedCount ? 'Admin set' : 'User not found'); process.exit(0);
