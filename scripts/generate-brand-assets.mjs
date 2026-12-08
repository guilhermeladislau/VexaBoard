import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const APP_DIR = path.join(ROOT, 'app');

const MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" fill="none">
  <defs>
    <linearGradient id="vb-bg" x1="48" y1="32" x2="464" y2="480" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="52%" stop-color="#1e3a8a"/>
      <stop offset="100%" stop-color="#1d4ed8"/>
    </linearGradient>
    <linearGradient id="vb-teal" x1="256" y1="128" x2="392" y2="384" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2dd4bf"/>
      <stop offset="100%" stop-color="#0d9488"/>
    </linearGradient>
    <linearGradient id="vb-white" x1="120" y1="128" x2="276" y2="384" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#dbeafe"/>
    </linearGradient>
  </defs>
  <rect x="16" y="16" width="480" height="480" rx="112" fill="url(#vb-bg)"/>
  <rect x="52" y="52" width="408" height="408" rx="80" stroke="#93c5fd" stroke-opacity="0.22" stroke-width="6"/>
  <!-- Left wing of the VexaBoard geometric V prism -->
  <path d="M126 142C122 132 129 122 140 122H192C199 122 205 126 208 133L268 286L238 378C234 387 221 387 217 378L126 142Z" fill="url(#vb-white)"/>
  <!-- Right wing of the VexaBoard geometric V prism -->
  <path d="M386 142C390 132 383 122 372 122H320C313 122 307 126 304 133L244 286L274 378C278 387 291 387 295 378L386 142Z" fill="url(#vb-teal)"/>
  <!-- Apex keystone join -->
  <path d="M225 362L256 286L287 362L269 390C263 398 249 398 243 390L225 362Z" fill="#f8fafc"/>
  <!-- Interactive node indicator -->
  <circle cx="384" cy="364" r="24" fill="#38bdf8"/>
</svg>
`;

const HORIZONTAL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 148" width="680" height="148" fill="none">
  <defs>
    <linearGradient id="vbh-bg" x1="12" y1="8" x2="124" y2="140" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="52%" stop-color="#1e3a8a"/>
      <stop offset="100%" stop-color="#1d4ed8"/>
    </linearGradient>
    <linearGradient id="vbh-teal" x1="72" y1="36" x2="108" y2="112" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2dd4bf"/>
      <stop offset="100%" stop-color="#0d9488"/>
    </linearGradient>
  </defs>
  <g transform="translate(8 14)">
    <rect x="0" y="0" width="120" height="120" rx="28" fill="url(#vbh-bg)"/>
    <rect x="10" y="10" width="100" height="100" rx="20" stroke="#93c5fd" stroke-opacity="0.24" stroke-width="2"/>
    <path d="M28 34C27 31 29 28 32 28H46C48 28 50 29 51 31L66 71L58 95C57 98 53 98 52 95L28 34Z" fill="#ffffff"/>
    <path d="M92 34C93 31 91 28 88 28H74C72 28 70 29 69 31L54 71L62 95C63 98 67 98 68 95L92 34Z" fill="url(#vbh-teal)"/>
    <path d="M53 91L60 72L67 91L63 98C61.5 100 58.5 100 57 98L53 91Z" fill="#f8fafc"/>
    <circle cx="91" cy="87" r="6" fill="#38bdf8"/>
  </g>
  <text x="152" y="96" font-family="Inter, 'Segoe UI', system-ui, -apple-system, sans-serif" font-size="76" font-weight="800" letter-spacing="-2.4">
    <tspan fill="#2563eb">Vexa</tspan><tspan fill="#0d9488">Board</tspan>
  </text>
</svg>
`;

const OG_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" fill="none">
  <defs>
    <linearGradient id="og-bg" x1="0" y1="0" x2="1200" y2="630" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0b1120"/>
      <stop offset="55%" stop-color="#172554"/>
      <stop offset="100%" stop-color="#0f766e"/>
    </linearGradient>
    <linearGradient id="og-teal" x1="170" y1="190" x2="250" y2="330" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2dd4bf"/>
      <stop offset="100%" stop-color="#14b8a6"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#og-bg)"/>
  <rect x="44" y="44" width="1112" height="542" rx="32" stroke="#93c5fd" stroke-opacity="0.2" stroke-width="2"/>
  <g transform="translate(110 185)">
    <rect x="0" y="0" width="176" height="176" rx="42" fill="#0f172a" stroke="#60a5fa" stroke-opacity="0.4" stroke-width="3"/>
    <path d="M40 50C38 45 41 40 46 40H67C70 40 73 42 74 45L96 105L85 139C83 144 77 144 75 139L40 50Z" fill="#ffffff"/>
    <path d="M136 50C138 45 135 40 130 40H109C106 40 103 42 102 45L80 105L91 139C93 144 99 144 101 139L136 50Z" fill="url(#og-teal)"/>
    <path d="M78 133L88 106L98 133L92 143C90 146 86 146 84 143L78 133Z" fill="#f8fafc"/>
    <circle cx="134" cy="128" r="9" fill="#38bdf8"/>
  </g>
  <text x="330" y="272" font-family="Inter, 'Segoe UI', system-ui, -apple-system, sans-serif" font-size="96" font-weight="800" letter-spacing="-3" fill="#ffffff">
    Vexa<tspan fill="#2dd4bf">Board</tspan>
  </text>
  <text x="334" y="346" font-family="Inter, 'Segoe UI', system-ui, -apple-system, sans-serif" font-size="34" font-weight="500" fill="#cbd5e1">
    Salas de Aula Interativas com IA
  </text>
  <text x="334" y="402" font-family="Inter, 'Segoe UI', system-ui, -apple-system, sans-serif" font-size="24" font-weight="400" fill="#94a3b8">
    Portal open-source multiusuário • Traga sua própria chave (BYOK)
  </text>
</svg>
`;

/** Wrap a 32x32 PNG buffer inside a standard single-image ICO container. */
function pngToIco(pngBuffer, size = 32) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = ICO
  header.writeUInt16LE(1, 4); // count = 1

  const entry = Buffer.alloc(16);
  entry.writeUInt8(size >= 256 ? 0 : size, 0); // width
  entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
  entry.writeUInt8(0, 2); // color palette
  entry.writeUInt8(0, 3); // reserved
  entry.writeUInt16LE(1, 4); // color planes
  entry.writeUInt16LE(32, 6); // bits per pixel
  entry.writeUInt32LE(pngBuffer.length, 8); // image size
  entry.writeUInt32LE(22, 12); // offset = 6 + 16

  return Buffer.concat([header, entry, pngBuffer]);
}

async function main() {
  fs.writeFileSync(path.join(PUBLIC_DIR, 'vexaboard-mark.svg'), MARK_SVG, 'utf8');
  fs.writeFileSync(path.join(PUBLIC_DIR, 'vexaboard-logo-horizontal.svg'), HORIZONTAL_SVG, 'utf8');
  fs.writeFileSync(path.join(APP_DIR, 'icon.svg'), MARK_SVG, 'utf8');

  const markBuf = Buffer.from(MARK_SVG);
  const horizontalBuf = Buffer.from(HORIZONTAL_SVG);
  const ogBuf = Buffer.from(OG_SVG);

  await sharp(markBuf)
    .resize(512, 512)
    .png({ compressionLevel: 9 })
    .toFile(path.join(PUBLIC_DIR, 'vexaboard-mark.png'));

  await sharp(horizontalBuf)
    .resize(680, 148)
    .png({ compressionLevel: 9 })
    .toFile(path.join(PUBLIC_DIR, 'vexaboard-logo-horizontal.png'));

  await sharp(horizontalBuf)
    .resize(520, 113)
    .png({ compressionLevel: 9 })
    .toFile(path.join(PUBLIC_DIR, 'vexaboard-share-logo.png'));

  await sharp(ogBuf)
    .resize(1200, 630)
    .png({ compressionLevel: 9 })
    .toFile(path.join(PUBLIC_DIR, 'vexaboard-og.png'));

  await sharp(markBuf)
    .resize(180, 180)
    .png({ compressionLevel: 9 })
    .toFile(path.join(APP_DIR, 'apple-icon.png'));

  const faviconPng = await sharp(markBuf)
    .resize(32, 32)
    .png({ compressionLevel: 9 })
    .toBuffer();
  fs.writeFileSync(path.join(APP_DIR, 'favicon.ico'), pngToIco(faviconPng, 32));

  console.log('Generated VexaBoard brand assets successfully.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
