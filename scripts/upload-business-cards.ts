import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { Storage } from '@google-cloud/storage';
import { randomUUID } from 'crypto';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

const objectStorageClient = new Storage({
  credentials: {
    audience: "replit",
    subject_token_type: "access_token",
    token_url: `${REPLIT_SIDECAR_ENDPOINT}/token`,
    type: "external_account",
    credential_source: {
      url: `${REPLIT_SIDECAR_ENDPOINT}/credential`,
      format: { type: "json", subject_token_field_name: "access_token" },
    },
    universe_domain: "googleapis.com",
  },
  projectId: "",
});

async function uploadCard(filePath: string, originalName: string) {
  const privateObjectDir = process.env.PRIVATE_OBJECT_DIR || '';
  const objectId = randomUUID();
  const fileName = `${objectId}.png`;
  const fullPath = `${privateObjectDir}/artwork/${fileName}`;

  const pathParts = fullPath.startsWith('/') ? fullPath.slice(1).split('/') : fullPath.split('/');
  const bucketName = pathParts[0];
  const objectName = pathParts.slice(1).join('/');

  const bucket = objectStorageClient.bucket(bucketName);
  const file = bucket.file(objectName);

  const fileBuffer = fs.readFileSync(filePath);
  await file.save(fileBuffer, {
    contentType: 'image/png',
    metadata: { originalName, uploadedBy: 'admin' },
  });

  const url = `/objects/artwork/${fileName}`;
  console.log(`Uploaded ${originalName} -> ${url}`);
  return { url, originalName };
}

async function main() {
  const frontPath = path.resolve(__dirname, '../attached_assets/generated_images/business-card-front.png');
  const backPath = path.resolve(__dirname, '../attached_assets/generated_images/business-card-back.png');

  const front = await uploadCard(frontPath, 'NPS-Business-Card-Front.png');
  const back = await uploadCard(backPath, 'NPS-Business-Card-Back.png');

  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  for (const card of [front, back]) {
    await client.query(
      `INSERT INTO order_design_files (id, order_id, file_name, object_path, notes, created_at)
       VALUES (gen_random_uuid(), 'shop-assets', $1, $2, 'Business Card Design', NOW())`,
      [card.originalName, card.url]
    );
    console.log(`DB record created for ${card.originalName}`);
  }

  await client.end();
  console.log('Done! Business cards are now available in admin artwork page.');
}

main().catch(console.error);
