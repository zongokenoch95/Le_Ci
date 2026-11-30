import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import pg from 'pg';

let cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || '').trim();
let apiKey = String(process.env.CLOUDINARY_API_KEY || '').trim();
let apiSecret = String(process.env.CLOUDINARY_API_SECRET || '').trim();
const rawCloudinaryUrl = String(process.env.CLOUDINARY_URL || '').trim();
if ((!cloudName || !apiKey || !apiSecret) && rawCloudinaryUrl.startsWith('cloudinary://')) {
  try {
    const parsed = new URL(rawCloudinaryUrl);
    cloudName = cloudName || parsed.hostname || '';
    apiKey = apiKey || decodeURIComponent(parsed.username || '');
    apiSecret = apiSecret || decodeURIComponent(parsed.password || '');
  } catch {}
}
const baseFolder =
  String(process.env.CLOUDINARY_FOLDER || 'le-ci')
    .trim()
    .replace(/^\/+|\/+$/g, '') || 'le-ci';

if (!cloudName || !apiKey || !apiSecret) {
  console.error('❌ Renseignez d’abord CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY et CLOUDINARY_API_SECRET dans .env');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres@127.0.0.1:5432/le_ci',
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false
});

function optimizeCloudinaryUrl(url) {
  const clean = String(url || '').trim();
  if (!clean.includes('res.cloudinary.com') || !clean.includes('/image/upload/')) return clean;
  if (clean.includes('/image/upload/f_auto')) return clean;
  return clean.replace('/image/upload/', '/image/upload/f_auto,q_auto,c_limit,w_1200/');
}

async function uploadToCloudinary(fileInput, { folder, publicId }) {
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { folder, ...(publicId ? { public_id: publicId } : {}), timestamp };
  const paramStr = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  const signature = crypto.createHash('sha1').update(`${paramStr}${apiSecret}`).digest('hex');

  const form = new FormData();
  form.append('file', fileInput);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('signature', signature);
  form.append('folder', folder);
  if (publicId) form.append('public_id', publicId);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form
  });
  const data = await res.json();
  if (!res.ok || !data?.secure_url) {
    throw new Error(data?.error?.message || `HTTP ${res.status}`);
  }
  return optimizeCloudinaryUrl(data.secure_url);
}

const publicDir = path.resolve(process.cwd(), 'public');
const cacheBySource = new Map();

async function migrateSource(src, fallbackName) {
  const clean = String(src || '').trim();
  if (!clean || clean.includes('res.cloudinary.com')) return clean;
  if (cacheBySource.has(clean)) return cacheBySource.get(clean);

  const folder = `${baseFolder}/products`;

  if (clean.startsWith('/products/') || clean.startsWith('/img/')) {
    const diskPath = path.join(publicDir, clean.replace(/^\/+/, ''));
    if (!fs.existsSync(diskPath)) return clean;
    const buf = fs.readFileSync(diskPath);
    const ext = path.extname(diskPath).toLowerCase().replace('.', '') || 'jpeg';
    const blob = new Blob([buf], { type: `image/${ext === 'jpg' ? 'jpeg' : ext}` });
    const slug = path.basename(diskPath, path.extname(diskPath)).replace(/[^a-zA-Z0-9_-]/g, '_');
    const url = await uploadToCloudinary(blob, { folder, publicId: slug });
    cacheBySource.set(clean, url);
    return url;
  }

  if (clean.startsWith('data:image/')) {
    const url = await uploadToCloudinary(clean, { folder, publicId: fallbackName });
    cacheBySource.set(clean, url);
    return url;
  }

  return clean;
}

try {
  const { rows } = await pool.query('SELECT id, name, image, images_json FROM products ORDER BY id ASC');
  let updatedCount = 0;

  for (const row of rows) {
    let list = [];
    try {
      const parsed = JSON.parse(row.images_json || '[]');
      if (Array.isArray(parsed)) list = parsed;
    } catch {}
    if (row.image && !list.includes(row.image)) list.unshift(row.image);

    const nextList = [];
    for (let i = 0; i < list.length; i++) {
      const migrated = await migrateSource(list[i], `prod_${row.id}_${i + 1}`);
      if (migrated && !nextList.includes(migrated)) nextList.push(migrated);
    }

    if (nextList.length > 0) {
      const changed = nextList[0] !== row.image || JSON.stringify(nextList) !== (row.images_json || '[]');
      if (changed) {
        await pool.query(
          'UPDATE products SET image = $1, images_json = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
          [nextList[0], JSON.stringify(nextList), row.id]
        );
        updatedCount += 1;
        console.log(`✅ #${row.id} (${row.name}) → ${nextList.length} image(s) sur Cloudinary`);
      }
    }
  }

  console.log(`\n🎉 Migration terminée : ${updatedCount} produit(s) mis à jour vers Cloudinary.`);
} finally {
  await pool.end();
}
