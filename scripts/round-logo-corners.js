const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const dir = path.join(
  'e:',
  'saas projects',
  'Micro Subscription Tracker',
  'microsubtracker',
  'assets',
  'images'
);

// iOS-like continuous corner (~22.37% of side)
const RADIUS_RATIO = 0.2237;

async function roundFile(name) {
  const input = path.join(dir, name);
  const backup = path.join(dir, name.replace('.png', '.square-backup.png'));
  if (!fs.existsSync(backup)) {
    fs.copyFileSync(input, backup);
  }

  // Always round from the square backup so re-runs stay clean
  const source = backup;
  const meta = await sharp(source).metadata();
  const w = meta.width;
  const h = meta.height;
  const r = Math.round(Math.min(w, h) * RADIUS_RATIO);

  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
      `<rect x="0" y="0" width="${w}" height="${h}" rx="${r}" ry="${r}" fill="#fff"/>` +
      `</svg>`
  );

  const tmp = path.join(dir, `${name}.tmp`);
  await sharp(source)
    .ensureAlpha()
    .composite([{ input: svg, blend: 'dest-in' }])
    .png()
    .toFile(tmp);

  fs.renameSync(tmp, input);
  console.log(`${name}: ${w}x${h}, rx=${r}`);
}

(async () => {
  for (const file of ['icon.png', 'splash-icon.png', 'app-logo.png', 'favicon.png']) {
    await roundFile(file);
  }
  console.log('done');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
