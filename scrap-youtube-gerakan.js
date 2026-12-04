const fs = require('fs');
const https = require('https');
const path = require('path');
const vm = require('vm');

const HTML_PATH = path.join(__dirname, 'KinetiX.html');
const OUT_JSON = path.join(__dirname, 'youtube-gerakan.json');
const APPLY_TO_HTML = process.argv.includes('--apply');
const DELAY_MS = 900;

const YT_KEYS = ['youtubeId', 'ytId', 'videoId', 'youtube', 'yt', 'videoUrl', 'youtubeUrl', 'url', 'link'];

function getExistingYtValue(ex) {
  for (const k of YT_KEYS) {
    const val = ex[k];
    if (typeof val === 'string' && val.trim() !== '') {
      if (k !== 'url' && k !== 'link') return { key: k, value: val.trim() };
      if (/youtu\.?be/i.test(val)) return { key: k, value: val.trim() };
    }
  }
  return null;
}

function extractYtId(val) {
  if (!val) return '';
  const m = String(val).match(/(?:v=|youtu\.be\/|embed\/|shorts\/|^)([a-zA-Z0-9_-]{11})(?:[?&/]|$)/);
  return m ? m[1] : '';
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function fetchHtml(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(fetchHtml(res.headers.location));
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.setTimeout(15000, () => req.destroy(new Error('Request timeout')));
  });
}

function parseYtInitialData(pageHtml) {
  const m = pageHtml.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
  if (!m) return [];
  try {
    const data = JSON.parse(m[1]);
    const sections = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
    const results = [];
    for (const sec of sections) {
      const items = sec?.itemSectionRenderer?.contents || [];
      for (const item of items) {
        const vr = item.videoRenderer;
        if (!vr || !vr.videoId) continue;
        const title = vr.title?.runs?.map(r => r.text).join('') || '';
        const channel = vr.ownerText?.runs?.map(r => r.text).join('') || '';
        const lengthText = vr.lengthText?.simpleText || '';
        if (/shorts/i.test(title) || lengthText === 'SHORTS') continue;
        results.push({
          videoId: vr.videoId,
          title,
          channel,
          duration: lengthText,
          url: `https://www.youtube.com/watch?v=${vr.videoId}`,
          embedUrl: `https://www.youtube.com/embed/${vr.videoId}`
        });
      }
    }
    return results;
  } catch (_) {
    return [];
  }
}

async function searchYoutubeExercise(exerciseName) {
  const query = encodeURIComponent(`${exerciseName} proper form exercise tutorial`);
  const pageHtml = await fetchHtml(`https://www.youtube.com/results?search_query=${query}`);
  const videos = parseYtInitialData(pageHtml);
  if (videos.length > 0) return videos[0];

  const idMatch = pageHtml.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
  if (idMatch) {
    return {
      videoId: idMatch[1],
      title: `${exerciseName} Tutorial`,
      channel: 'YouTube',
      duration: '',
      url: `https://www.youtube.com/watch?v=${idMatch[1]}`,
      embedUrl: `https://www.youtube.com/embed/${idMatch[1]}`
    };
  }
  return null;
}

function extractBalanced(src, startIdx) {
  let depth = 0, quote = null, esc = false;
  for (let i = startIdx; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (esc) { esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) return { literal: src.slice(startIdx, i + 1), endIdx: i + 1 };
    }
  }
  return null;
}

(async () => {
  let html = fs.readFileSync(HTML_PATH, 'utf8');
  const scriptMatches = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  let targetBlock = null;

  for (const sm of scriptMatches) {
    const scriptBody = sm[1];
    const scriptOffset = sm.index + sm[0].indexOf(scriptBody);
    const declRe = /\b(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*(\[)/g;
    let m;
    while ((m = declRe.exec(scriptBody)) !== null) {
      const arrStart = m.index + m[0].length - 1;
      const found = extractBalanced(scriptBody, arrStart);
      if (!found || found.literal.length < 500 || /\bfunction\b|=>|document\.|window\./.test(found.literal)) continue;
      try {
        const parsed = new Function('return (' + found.literal + ')')();
        if (Array.isArray(parsed) && parsed.length >= 50 && parsed[0]?.name) {
          if (!targetBlock || parsed.length > targetBlock.data.length) {
            targetBlock = {
              varName: m[1],
              data: parsed,
              absStart: scriptOffset + arrStart,
              absEnd: scriptOffset + found.endIdx
            };
          }
        }
      } catch (_) {}
    }
  }

  if (!targetBlock) throw new Error('Database gerakan di KinetiX.html tidak ditemukan.');

  const list = targetBlock.data;
  // Deteksi schema properti YouTube yang digunakan pada gerakan yang sudah memiliki link
  let detectedIdKey = 'youtubeId';
  let detectedUrlKey = 'videoUrl';
  for (const ex of list) {
    const existing = getExistingYtValue(ex);
    if (existing) {
      if (/^https?:\/\//i.test(existing.value)) detectedUrlKey = existing.key;
      else detectedIdKey = existing.key;
    }
  }

  const existingMap = fs.existsSync(OUT_JSON) ? JSON.parse(fs.readFileSync(OUT_JSON, 'utf8')) : {};
  let preservedCount = 0;

  for (let i = 0; i < list.length; i++) {
    const ex = list[i];
    const alreadyInHtml = getExistingYtValue(ex);
    if (alreadyInHtml) {
      preservedCount++;
      const id = extractYtId(alreadyInHtml.value);
      existingMap[ex.name] = {
        videoId: id || alreadyInHtml.value,
        url: /^https?:\/\//i.test(alreadyInHtml.value) ? alreadyInHtml.value : `https://www.youtube.com/watch?v=${id}`,
        preservedFromHtml: true
      };
      console.log(`[${i + 1}/${list.length}] DIPERTAHANKAN (${alreadyInHtml.key}): ${ex.name} -> ${alreadyInHtml.value}`);
      continue;
    }

    if (existingMap[ex.name]?.videoId) {
      console.log(`[${i + 1}/${list.length}] CACHE JSON: ${ex.name} -> ${existingMap[ex.name].videoId}`);
      continue;
    }

    try {
      const hit = await searchYoutubeExercise(ex.name);
      if (hit) {
        existingMap[ex.name] = hit;
        console.log(`[${i + 1}/${list.length}] BARU: ${ex.name} -> ${hit.videoId} (${hit.channel})`);
      } else {
        console.log(`[${i + 1}/${list.length}] KOSONG: ${ex.name}`);
      }
      fs.writeFileSync(OUT_JSON, JSON.stringify(existingMap, null, 2), 'utf8');
    } catch (err) {
      console.log(`[${i + 1}/${list.length}] GAGAL: ${ex.name} (${err.message})`);
    }
    await sleep(DELAY_MS);
  }

  fs.writeFileSync(OUT_JSON, JSON.stringify(existingMap, null, 2), 'utf8');
  console.log(`\nSelesai! ${preservedCount} link YouTube lama tetap dipertahankan.`);

  if (APPLY_TO_HTML) {
    let injected = 0;
    for (const ex of list) {
      // Jangan pernah ubah gerakan yang sudah memiliki link YouTube di KinetiX.html
      if (getExistingYtValue(ex)) continue;
      const hit = existingMap[ex.name];
      if (!hit || !hit.videoId) continue;
      if (detectedIdKey in ex) ex[detectedIdKey] = hit.videoId;
      if (detectedUrlKey in ex) ex[detectedUrlKey] = hit.url;
      if (!(detectedIdKey in ex) && !(detectedUrlKey in ex)) {
        ex[detectedIdKey] = hit.videoId;
        ex[detectedUrlKey] = hit.url;
      }
      injected++;
    }
    html = html.slice(0, targetBlock.absStart) + JSON.stringify(list, null, 2) + html.slice(targetBlock.absEnd);
    const recheckScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
    recheckScripts.forEach((s, idx) => new vm.Script(s[1], { filename: 'script_' + (idx + 1) }));
    fs.writeFileSync(HTML_PATH, html, 'utf8');
    console.log(`Berhasil mengisi ${injected} gerakan baru tanpa mengubah ${preservedCount} gerakan yang sudah ber-link.`);
  }
})();
