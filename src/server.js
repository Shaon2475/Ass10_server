import 'dotenv/config';
import { connect } from './config/db.js';
import { app } from './app.js';
connect().then(() => app.listen(process.env.PORT || 5000, () => console.log('API up'))).catch((e) => { console.error(e); process.exit(1); });
