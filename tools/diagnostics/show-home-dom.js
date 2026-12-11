const fs = require('fs');
const html = fs.readFileSync('KinetiX.html', 'utf8');
const lines = html.split(/\r?\n/);

const homeIdx = lines.findIndex(l => l.includes('id="view-home"'));
console.log('=== HEADER & VIEW-HOME (35 baris sebelum s/d 70 baris sesudah) ===');
for (let i = Math.max(0, homeIdx - 35); i < Math.min(lines.length, homeIdx + 70); i++) {
  console.log(`${i + 1}: ${lines[i]}`);
}
