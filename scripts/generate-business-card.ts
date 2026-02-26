import { createCanvas, loadImage } from 'canvas';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WIDTH = 1050;
const HEIGHT = 600;
const BG_COLOR = '#111111';
const BRAND_BLUE = '#4A90D9';
const WHITE = '#FFFFFF';
const LIGHT_GRAY = '#AAAAAA';

async function generateFront() {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const logoPath = path.resolve(__dirname, '../attached_assets/Untitled-18_1765993529377.png');
  const logo = await loadImage(logoPath);

  const logoSize = 280;
  const logoX = (WIDTH - logoSize) / 2;
  const logoY = (HEIGHT - logoSize) / 2 - 10;
  ctx.drawImage(logo, logoX, logoY, logoSize, logoSize);

  const buffer = canvas.toBuffer('image/png');
  const outPath = path.resolve(__dirname, '../attached_assets/generated_images/business-card-front.png');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buffer);
  console.log('Front card saved:', outPath);
  return outPath;
}

async function generateBack() {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = BRAND_BLUE;
  ctx.fillRect(0, 0, WIDTH, 4);

  ctx.textAlign = 'center';

  ctx.fillStyle = WHITE;
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText('NEIGHBORHOOD', WIDTH / 2, 140);
  ctx.fillText('PRINT SHOP', WIDTH / 2, 185);

  ctx.strokeStyle = BRAND_BLUE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(WIDTH / 2 - 80, 210);
  ctx.lineTo(WIDTH / 2 + 80, 210);
  ctx.stroke();

  ctx.fillStyle = WHITE;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Logan Thompson', WIDTH / 2, 270);

  ctx.fillStyle = BRAND_BLUE;
  ctx.font = '18px sans-serif';
  ctx.fillText('Director', WIDTH / 2, 300);

  ctx.fillStyle = LIGHT_GRAY;
  ctx.font = '18px sans-serif';
  const lineHeight = 32;
  let y = 365;
  ctx.fillText('(704) 286-6505', WIDTH / 2, y);
  y += lineHeight;
  ctx.fillText('support@neighborhoodclt.com', WIDTH / 2, y);
  y += lineHeight;
  ctx.fillText('www.neighborhoodclt.com', WIDTH / 2, y);

  ctx.fillStyle = BRAND_BLUE;
  ctx.fillRect(0, HEIGHT - 4, WIDTH, 4);

  const buffer = canvas.toBuffer('image/png');
  const outPath = path.resolve(__dirname, '../attached_assets/generated_images/business-card-back.png');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buffer);
  console.log('Back card saved:', outPath);
  return outPath;
}

async function main() {
  const frontPath = await generateFront();
  const backPath = await generateBack();
  console.log('Business cards generated successfully!');
  console.log('Front:', frontPath);
  console.log('Back:', backPath);
}

main().catch(console.error);
