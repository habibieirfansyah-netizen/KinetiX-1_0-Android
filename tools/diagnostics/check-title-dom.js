const fs = require('fs');
const html = fs.readFileSync('KinetiX.html', 'utf8');

console.log('=== HTML #profile-title-picker ===');
const pIdx = html.indexOf('id="profile-title-picker"');
if (pIdx >= 0) console.log(html.slice(Math.max(0, pIdx - 400), pIdx + 600));

console.log('\n=== HTML #profile-home-titles ===');
const hIdx = html.indexOf('id="profile-home-titles"');
if (hIdx >= 0) console.log(html.slice(Math.max(0, hIdx - 300), hIdx + 500));

console.log('\n=== JS RENDER titlePicker ===');
const jsIdx = html.indexOf("document.getElementById('profile-title-picker')");
if (jsIdx >= 0) console.log(html.slice(jsIdx, jsIdx + 2200));
