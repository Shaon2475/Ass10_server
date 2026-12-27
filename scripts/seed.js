// node scripts/seed.js  -> 12 approved sample products + 4 reviews
import 'dotenv/config';
import { connect, db } from '../src/config/db.js';
await connect();
const cats = ['Website Templates', 'UI Kits', 'Source Code', 'Graphics', 'Illustrations', 'E-books', 'Presentations'];
const sellers = [['seed-seller-1', 'Nova Studio'], ['seed-seller-2', 'PixelForge'], ['seed-seller-3', 'Inkwell']];
const docs = Array.from({ length: 12 }, (_, i) => { const c = cats[i % 7], [sid, sn] = sellers[i % 3]; return {
  name: `${c} Pack ${i + 1}`, category: c, shortDescription: `A polished ${c.toLowerCase()} bundle.`, description: `Professionally crafted ${c.toLowerCase()} with lifetime updates and full documentation.`,
  thumbnail: `https://picsum.photos/seed/pm${i}/600/450`, previews: [1, 2, 3].map((n) => `https://picsum.photos/seed/pm${i}${n}/600/450`),
  price: 10 + i * 4, discountPrice: i % 3 === 0 ? 8 + i * 3 : null, tags: [c.split(' ')[0].toLowerCase(), 'creative'], fileType: ['zip', 'psd', 'fig', 'pdf'][i % 4], fileSize: `${5 + i * 3} MB`,
  fileKey: `seed/placeholder-${i}.zip`, status: 'approved', sellerId: sid, sellerName: sn, sellerImage: `https://i.pravatar.cc/100?img=${(i % 3) + 10}`,
  totalSales: (i * 7) % 23, avgRating: 0, reviewCount: 0, createdAt: new Date(Date.now() - i * 864e5), updatedAt: new Date() }; });
const { insertedIds } = await db.collection('products').insertMany(docs);
const names = ['Ayesha K.', 'Rafi H.', 'Mina S.', 'Tanvir A.'];
for (let i = 0; i < 4; i++) {
  const pid = String(insertedIds[i]), rating = 4 + (i % 2);
  await db.collection('reviews').insertOne({ productId: pid, productName: docs[i].name, sellerId: docs[i].sellerId, buyerId: `seed-buyer-${i}`, reviewerName: names[i], rating, comment: 'Great quality and easy to customize. Highly recommended!', createdAt: new Date() });
  await db.collection('products').updateOne({ _id: insertedIds[i] }, { $set: { avgRating: rating, reviewCount: 1 } });
}
console.log('Seeded'); process.exit(0);
