const fs = require('fs');
const html = fs.readFileSync('KinetiX.html', 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)];
console.log('Total blok <script>:', scripts.length);
scripts.forEach((m, i) => {
  const firstLine = (m[0].split(/\r?\n/)[1] || m[0].slice(0, 60)).trim();
  console.log(`#${i + 1} (${m[0].length} chars): ${firstLine}`);
});
