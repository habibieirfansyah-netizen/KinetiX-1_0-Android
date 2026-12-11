const fs = require('fs');
const html = fs.readFileSync('KinetiX.html', 'utf8');

console.log('=== FUNGSI PENYIMPANAN STATE (localStorage.setItem) ===');
const lines = html.split(/\r?\n/);
lines.forEach((line, i) => {
  if (line.includes('localStorage.setItem') || line.includes("App.switchTab(State.activeTab")) {
    console.log(`Line ${i + 1}: ${line.trim()}`);
    for (let j = Math.max(0, i - 3); j <= Math.min(lines.length - 1, i + 3); j++) {
      console.log(`   ${j + 1}: ${lines[j]}`);
    }
    console.log('---');
  }
});
