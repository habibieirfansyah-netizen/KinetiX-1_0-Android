const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

// 1. Salin KinetiX.html ke www/index.html
const source = path.join(__dirname, 'KinetiX.html');
const web = path.join(__dirname, 'www');
fs.mkdirSync(web, { recursive: true });
fs.copyFileSync(source, path.join(web, 'index.html'));
const privacySrc = path.join(__dirname, 'privacy-policy.html');
if (fs.existsSync(privacySrc)) {
  fs.copyFileSync(privacySrc, path.join(web, 'privacy-policy.html'));
}
const ocrSrc = path.join(__dirname, 'assets', 'ocr');
if (fs.existsSync(ocrSrc)) {
  fs.cpSync(ocrSrc, path.join(web, 'assets', 'ocr'), { recursive: true });
  console.log('Modul OCR lazy-load disalin ke www/assets/ocr.');
}
const anatomySrc = path.join(__dirname, 'assets', 'anatomy');
if (fs.existsSync(anatomySrc)) {
  fs.cpSync(anatomySrc, path.join(web, 'assets', 'anatomy'), { recursive: true });
  console.log('Aset SVG manekin anatomi disalin ke www/assets/anatomy.');
}
console.log('KinetiX.html siap di www/index.html.');

// 2. Bangkitkan aset ikon launcher KinetiX (Adaptive Vector + Legacy PNG)
const resDir = path.join(__dirname, 'android', 'app', 'src', 'main', 'res');

function writeTextFile(relPath, content) {
  const fullPath = path.join(resDir, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}

// Konfigurasi Adaptive Icon (Android 8.0+)
const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background"/>
    <foreground android:drawable="@drawable/ic_launcher_foreground"/>
</adaptive-icon>
`;

const backgroundColorXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#000000</color>
</resources>
`;

const backgroundDrawableXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#000000"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`;

// Geometri vektor presisi KX↗ dalam safe-zone 66dp (canvas 108x108dp)
const foregroundDrawableXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path android:fillColor="#FFFFFF" android:pathData="M 26.00,40.21 L 33.13,40.21 L 33.13,67.79 L 26.00,67.79 Z" />
    <path android:fillColor="#FFFFFF" android:pathData="M 41.63,40.21 L 50.14,40.21 L 33.13,62.02 L 33.13,51.11 Z" />
    <path android:fillColor="#FFFFFF" android:pathData="M 39.38,54.00 L 50.14,67.79 L 41.63,67.79 L 35.13,59.45 Z" />
    <path android:fillColor="#FFFFFF" android:pathData="M 51.98,40.21 L 60.48,40.21 L 66.07,47.37 L 61.82,52.82 Z" />
    <path android:fillColor="#FFFFFF" android:pathData="M 67.91,60.63 L 72.16,55.18 L 82.00,67.79 L 73.49,67.79 Z" />
    <path android:fillColor="#FFFFFF" android:pathData="M 51.98,67.79 L 70.92,43.51 L 66.69,40.21 L 82.00,40.21 L 82.00,53.31 L 75.64,48.35 L 60.48,67.79 Z" />
</vector>
`;

writeTextFile('mipmap-anydpi-v26/ic_launcher.xml', adaptiveXml);
writeTextFile('mipmap-anydpi-v26/ic_launcher_round.xml', adaptiveXml);
writeTextFile('values/ic_launcher_background.xml', backgroundColorXml);
writeTextFile('drawable/ic_launcher_background.xml', backgroundDrawableXml);
writeTextFile('drawable-v24/ic_launcher_foreground.xml', foregroundDrawableXml);

// Poligon ternormalisasi (koordinat 0..1000, pusat di 500, 481.5)
const polygons = [
  [[166,335.47],[251.01,335.47],[251.01,664.53],[166,664.53]],
  [[352.47,335.47],[453.93,335.47],[251.01,595.62],[251.01,465.54]],
  [[325.6,500],[453.93,664.53],[352.47,664.53],[274.87,565.04]],
  [[475.87,335.47],[577.33,335.47],[643.97,420.9],[593.23,485.93]],
  [[665.9,579.1],[716.63,514.07],[834,664.53],[732.54,664.53]],
  [[475.87,664.53],[701.84,374.83],[651.37,335.47],[834,335.47],[834,491.77],[758.19,432.65],[577.33,664.53]]
];

function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = ((yi > py) !== (yj > py)) &&
      (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function insideRoundRect(nx, ny, halfSize, radius) {
  const dx = Math.max(Math.abs(nx) - (halfSize - radius), 0);
  const dy = Math.max(Math.abs(ny) - (halfSize - radius), 0);
  return (dx * dx + dy * dy) <= (radius * radius);
}

// Encoder PNG murni tanpa dependensi eksternal
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable[n] = c;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function renderIconPng(size, shape, logoRatio) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const sub = 4; // 4x4 supersampling anti-aliasing
  const invSub = 1 / sub;
  const samples = sub * sub;
  const scale = (size * logoRatio) / 668;
  const center = size / 2;

  for (let y = 0; y < size; y++) {
    const rowOffset = y * (1 + size * 4);
    raw[rowOffset] = 0;
    for (let x = 0; x < size; x++) {
      let bgHits = 0;
      let fgHits = 0;

      for (let sy = 0; sy < sub; sy++) {
        for (let sx = 0; sx < sub; sx++) {
          const px = x + (sx + 0.5) * invSub;
          const py = y + (sy + 0.5) * invSub;
          const nx = px - center;
          const ny = py - center;

          let inBg = false;
          if (shape === 'squircle') {
            inBg = insideRoundRect(nx, ny, size * 0.46, size * 0.21);
          } else if (shape === 'circle') {
            inBg = (nx * nx + ny * ny) <= Math.pow(size * 0.46, 2);
          }
          if (inBg) bgHits++;

          const lx = 500 + nx / scale;
          const ly = 500 + ny / scale;
          for (let p = 0; p < polygons.length; p++) {
            if (pointInPoly(lx, ly, polygons[p])) {
              fgHits++;
              break;
            }
          }
        }
      }

      const pxOffset = rowOffset + 1 + x * 4;
      if (shape === 'transparent') {
        raw[pxOffset] = 255;
        raw[pxOffset + 1] = 255;
        raw[pxOffset + 2] = 255;
        raw[pxOffset + 3] = Math.round((fgHits / samples) * 255);
      } else {
        const bgAlpha = bgHits / samples;
        const fgRatio = bgHits > 0 ? Math.min(fgHits / bgHits, 1) : 0;
        const lum = Math.round(fgRatio * 255);
        raw[pxOffset] = lum;
        raw[pxOffset + 1] = lum;
        raw[pxOffset + 2] = lum;
        raw[pxOffset + 3] = Math.round(bgAlpha * 255);
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

const densities = [
  { name: 'mdpi', legacy: 48, fg: 108 },
  { name: 'hdpi', legacy: 72, fg: 162 },
  { name: 'xhdpi', legacy: 96, fg: 216 },
  { name: 'xxhdpi', legacy: 144, fg: 324 },
  { name: 'xxxhdpi', legacy: 192, fg: 432 }
];

for (const d of densities) {
  const dir = path.join(resDir, `mipmap-${d.name}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'ic_launcher.png'), renderIconPng(d.legacy, 'squircle', 0.56));
  fs.writeFileSync(path.join(dir, 'ic_launcher_round.png'), renderIconPng(d.legacy, 'circle', 0.52));
  fs.writeFileSync(path.join(dir, 'ic_launcher_foreground.png'), renderIconPng(d.fg, 'transparent', 56 / 108));
}

fs.mkdirSync(path.join(resDir, 'drawable'), { recursive: true });
fs.writeFileSync(path.join(resDir, 'drawable', 'ic_splash_kinetix.xml'), "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<vector xmlns:android=\"http://schemas.android.com/apk/res/android\"\n    android:width=\"288dp\"\n    android:height=\"288dp\"\n    android:viewportWidth=\"288\"\n    android:viewportHeight=\"288\">\n    <path android:fillColor=\"#000000\" android:pathData=\"M 106.88,78 H 181.12 A 28.88,28.88 0 0 1 210,106.88 V 181.12 A 28.88,28.88 0 0 1 181.12,210 H 106.88 A 28.88,28.88 0 0 1 78,181.12 V 106.88 A 28.88,28.88 0 0 1 106.88,78 Z\" />\n    <path android:fillColor=\"#FFFFFF\" android:pathData=\"M 100.04,122.34 L 111.23,122.34 L 111.23,165.66 L 100.04,165.66 Z\" />\n    <path android:fillColor=\"#FFFFFF\" android:pathData=\"M 124.58,122.34 L 137.94,122.34 L 111.23,156.59 L 111.23,139.46 Z\" />\n    <path android:fillColor=\"#FFFFFF\" android:pathData=\"M 121.04,144.00 L 137.94,165.66 L 124.58,165.66 L 114.37,152.56 Z\" />\n    <path android:fillColor=\"#FFFFFF\" android:pathData=\"M 140.82,122.34 L 154.18,122.34 L 162.95,133.59 L 156.27,142.15 Z\" />\n    <path android:fillColor=\"#FFFFFF\" android:pathData=\"M 165.84,154.41 L 172.51,145.85 L 187.96,165.66 L 174.61,165.66 Z\" />\n    <path android:fillColor=\"#FFFFFF\" android:pathData=\"M 140.82,165.66 L 170.57,127.53 L 163.92,122.34 L 187.96,122.34 L 187.96,142.92 L 177.98,135.14 L 154.18,165.66 Z\" />\n</vector>\n", 'utf8');
console.log('Ikon launcher KinetiX (XML + PNG semua resolusi) berhasil diperbarui.');

// #STAGE2_DATA_SYNC
(function syncModularDataFiles() {
  const fsSync = require('fs');
  const pathSync = require('path');
  const srcDataDir = pathSync.join(__dirname, 'src', 'data');
  if (!fsSync.existsSync(srcDataDir)) return;
  const targets = [
    pathSync.join(__dirname, 'www', 'data'),
    pathSync.join(__dirname, 'data')
  ];
  for (const destDir of targets) {
    fsSync.mkdirSync(destDir, { recursive: true });
    for (const file of fsSync.readdirSync(srcDataDir)) {
      fsSync.copyFileSync(pathSync.join(srcDataDir, file), pathSync.join(destDir, file));
    }
  }
  console.log('Data modular disalin ke www/data dan data/.');
})();

// #STAGE3_CORE_SYNC
(function syncCoreModules() {
  const fsCore = require('fs');
  const pathCore = require('path');
  const srcCore = pathCore.join(__dirname, 'src', 'core');
  if (!fsCore.existsSync(srcCore)) return;
  const parts = ['strength-engine.js', 'biometric-engine.js', 'nutrition-engine.js']
    .map(f => pathCore.join(srcCore, f))
    .filter(p => fsCore.existsSync(p))
    .map(p => fsCore.readFileSync(p, 'utf8'));
  if (!parts.length) return;
  const bundle = '/* Auto-generated by siapkan-apk.js */\n' + parts.join('\n') + '\n';
  for (const destDir of [pathCore.join(__dirname, 'www', 'core'), pathCore.join(__dirname, 'core')]) {
    fsCore.mkdirSync(destDir, { recursive: true });
    fsCore.writeFileSync(pathCore.join(destDir, 'kinetix-core.js'), bundle, 'utf8');
  }
  console.log('Modul kalkulasi core disalin ke www/core/kinetix-core.js dan core/kinetix-core.js.');
})();
