import crypto from 'crypto';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { HttpError } from '../../utils/http.js';

const s3 = () => new S3Client({
  region: process.env.S3_REGION,
  ...(process.env.S3_ENDPOINT && { endpoint: process.env.S3_ENDPOINT, forcePathStyle: true }),
  requestChecksumCalculation: 'WHEN_REQUIRED',
});
const ALLOWED = ['zip', 'rar', 'pdf', 'psd', 'ai', 'fig', 'sketch', 'xd', 'epub', 'pptx', 'svg', 'png', 'jpg'], MAX = 50 * 1024 * 1024; // 50 MB (Supabase Free limit)
export async function uploadUrl(user, { name, size }) {
  const ext = String(name || '').split('.').pop().toLowerCase();
  if (!ALLOWED.includes(ext)) throw new HttpError(400, `File type .${ext} is not allowed`);
  if (!(size > 0 && size <= MAX)) throw new HttpError(400, 'File must be under 50 MB');
  const key = `products/${user.id}/${crypto.randomUUID()}.${ext}`;
  return { key, fileType: ext, url: await getSignedUrl(s3(), new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }), { expiresIn: 300 }) };
}
export const signedDownload = (key) => getSignedUrl(s3(), new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }), { expiresIn: 120 });