/* Run with node tools/build-anatomy.js. Each cubic is drawn relative to the
   midline of one figure. Mirror the same landmarks for left and right. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const front = 130, back = 390;
const outline = [
  [0,12], [15,12,23,22,22,40], [26,39,24,51,20,53],
  [19,59,15,63,13,66], [12,73,13,77,18,79],
  [28,84,37,85,48,88], [63,89,72,100,73,118],
  [73,128,78,132,80,142], [82,151,81,157,85,166],
  [93,179,94,196,98,211], [100,219,102,226,105,229],
  [109,233,116,244,115,249], [113,251,109,245,106,242],
  [105,251,111,265,108,268], [106,270,104,262,102,255],
  [103,264,105,274,101,273], [99,273,97,262,96,257],
  [96,264,98,272,95,271], [92,270,91,259,90,255],
  [90,260,91,265,89,264], [86,261,85,250,86,242],
  [87,235,87,231,84,224], [78,210,68,198,67,182],
  [66,169,56,158,54,143], [49,154,47,167,43,181],
  [39,196,43,204,46,218], [52,239,55,263,51,286],
  [49,305,42,321,42,337], [43,348,48,361,47,377],
  [47,396,38,423,38,441], [38,452,42,454,41,460],
  [44,468,56,477,54,483], [52,488,33,491,27,487],
  [22,483,25,474,24,467], [22,460,25,455,23,444],
  [21,426,11,405,11,386], [11,371,16,357,13,345],
  [11,334,10,324,8,315], [4,294,6,270,2,253], [1,250,1,250,0,250]
];
function silhouette(center) {
  const [start, ...curves] = outline;
  const commands = ['M ' + center + ' ' + start[1]];
  for (const [x,y,a,b,u,v] of curves) commands.push('C',center+x,y,center+a,b,center+u,v);
  for (let i=curves.length-1; i>=0; i--) {
    const [x,y,a,b] = curves[i];
    const [u,v] = outline[i].slice(-2);
    commands.push('C',center-a,b,center-x,y,center-u,v);
  }
  return commands.join(' ') + ' Z';
}
function pair(center, ...shapes) {
  return shapes.flatMap(shape => [-1,1].map(side =>
    shape.replace(/(\d+) (\d+)/g, (_,x,y) => (center+side*Number(x))+' '+y)));
}
const body = {
  frontBody: [silhouette(front)], backBody: [silhouette(back)],
  internalLines: [
    'M 117 66 Q 130 79 143 66', 'M 130 94 L 130 137', 'M 390 76 L 390 210',
    ...pair(front,'M 13 72 Q 15 83 4 94 Q 22 88 41 92','M 42 201 Q 17 217 5 240',
      'M 16 336 Q 26 348 38 337','M 27 452 Q 30 462 38 465'),
    ...pair(back,'M 14 65 Q 10 71 0 71','M 15 347 Q 26 339 40 346','M 24 467 Q 31 460 42 465')
  ],
  neutral: [ ...pair(front,'M 68 175 Q 76 179 83 169 C 95 188 91 205 98 225 Q 83 209 76 195 Z',
    'M 15 334 Q 27 340 39 332 Q 34 357 24 353 Q 18 347 15 334 Z',
    'M 6 225 Q 21 218 40 211 Q 22 234 5 262 Z'),
    ...pair(back,'M 69 177 Q 77 182 85 170 Q 94 193 98 223 Q 77 205 69 177 Z',
    'M 19 402 Q 28 414 40 399 Q 32 430 33 450 Q 30 459 27 447 Z') ]
};
const muscles = {
  chest: pair(front,'M 3 101 C 14 96 31 91 41 96 C 47 101 49 115 55 122 C 47 126 44 136 28 138 C 15 139 4 135 3 129 Q 1 116 3 101 Z'),
  shoulders: [
    ...pair(front,'M 42 91 C 60 88 72 102 71 126 Q 58 125 52 114 Q 49 101 42 91 Z'),
    ...pair(back,'M 42 91 C 60 88 71 101 71 126 Q 60 123 51 112 Q 43 103 42 91 Z')
  ],
  biceps: pair(front,'M 56 121 Q 62 128 70 129 C 77 137 79 153 78 165 C 62 162 56 149 56 121 Z',
    'M 55 143 Q 60 160 72 166 L 68 174 Q 60 164 55 143 Z'),
  triceps: pair(back,'M 56 120 C 64 125 68 129 68 139 Q 66 153 73 168 Q 60 160 56 140 Z',
    'M 69 128 C 80 137 78 157 82 168 Q 75 172 71 157 Q 68 145 69 128 Z'),
  core: pair(front,'M 3 140 Q 12 143 22 140 L 20 154 Q 9 158 3 154 Z',
    'M 3 158 Q 12 160 20 157 L 19 172 Q 9 176 3 171 Z',
    'M 3 175 Q 11 179 19 175 L 18 190 Q 8 194 3 189 Z',
    'M 3 193 Q 11 196 18 193 Q 17 214 5 224 Q 2 219 3 193 Z',
    'M 25 142 Q 40 139 50 131 Q 46 152 23 167 Z',
    'M 23 172 Q 34 161 44 155 C 39 172 37 184 40 199 L 20 212 Z'),
  back: pair(back,'M 2 74 C 17 83 24 86 41 91 Q 20 106 13 133 L 2 151 Z',
    'M 44 94 Q 29 104 20 128 Q 40 128 53 114 Z',
    'M 53 119 Q 34 133 19 133 C 11 149 8 168 6 183 Q 22 169 40 164 Z',
    'M 4 190 Q 23 172 39 169 Q 35 190 42 206 Q 21 202 4 219 Z'),
  quads: pair(front,'M 44 221 C 52 251 54 286 40 321 Q 34 303 37 271 Q 40 244 44 221 Z',
    'M 37 222 C 42 253 30 294 28 322 C 13 292 20 241 37 222 Z',
    'M 18 251 C 11 284 23 308 24 324 Q 14 341 12 320 Q 5 277 18 251 Z',
    'M 30 324 Q 32 306 35 300 Q 41 316 38 326 Q 35 332 30 324 Z'),
  glutes: pair(back,'M 4 226 C 15 213 36 204 43 216 Q 54 240 49 260 C 35 273 10 263 4 250 Z'),
  hamstrings: pair(back,'M 9 259 Q 19 267 28 268 C 24 292 26 314 15 334 Q 8 308 9 259 Z',
    'M 31 269 Q 41 269 50 262 Q 49 299 40 331 C 27 315 28 289 31 269 Z'),
  calves: [...pair(front,'M 39 348 Q 51 373 35 420 L 31 445 Q 28 408 29 379 Q 30 358 39 348 Z',
    'M 22 354 Q 28 368 22 407 Q 9 379 22 354 Z'),
    ...pair(back,'M 27 349 C 12 350 11 387 21 402 Q 33 401 27 349 Z',
    'M 31 349 Q 48 355 43 387 Q 39 401 32 397 Q 28 366 31 349 Z')]
};
const groups = {
  'mannequin-base': [], 'muscle-full-body': Object.keys(muscles),
  'muscle-arms': ['biceps','triceps'],
  'muscle-legs': ['quads','glutes','hamstrings','calves'],
  'muscle-upper-body': ['chest','shoulders','biceps','triceps','back'],
  'muscle-lower-body': ['core','quads','glutes','hamstrings','calves']
};
for (const key of Object.keys(muscles)) groups['muscle-'+key] = [key];
function render(active) {
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 510" width="520" height="510">',
    '<defs>',
    '<linearGradient id="base" x2="0" y2="1"><stop stop-color="#252C34"/><stop offset="1" stop-color="#12171B"/></linearGradient>',
    '<radialGradient id="hit" cy="38%" r="70%"><stop stop-color="#E5FF70"/><stop offset="1" stop-color="#B4E600"/></radialGradient>',
    '<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>',
    '</defs>', '<g id="mannequin-silhouette" fill="url(#base)" stroke="#939B9F" stroke-width="1.5" stroke-linejoin="round">'];
  for (const d of [...body.frontBody,...body.backBody]) lines.push('  <path d="'+d+'"/>');
  lines.push('</g>','<g stroke="#FFFFFF" stroke-opacity=".20" fill="none">');
  for (const d of body.internalLines) lines.push('  <path d="'+d+'"/>');
  lines.push('</g>','<g fill="#FFFFFF" opacity=".09">');
  for (const d of body.neutral) lines.push('  <path d="'+d+'"/>');
  lines.push('</g>');
  for (const [key,paths] of Object.entries(muscles)) {
    const style = active.includes(key) ? 'fill="url(#hit)" filter="url(#glow)"' : 'fill="#FFFFFF" fill-opacity=".135"';
    lines.push('<g id="muscle-'+key+'" '+style+'>');
    for (const d of paths) lines.push('  <path d="'+d+'"/>');
    lines.push('</g>');
  }
  return lines.join('\n')+'\n</svg>\n';
}
for (const [name,keys] of Object.entries(groups)) {
  const file = path.join(root,'assets','anatomy',name+'.svg');
  fs.writeFileSync(file,render(keys));
}
const source = path.join(root,'KinetiX.html');
const html = fs.readFileSync(source,'utf8');
const updated = html.replace(/^( +)ANATOMY_(BODY|MUSCLES): .*,$/gm,
  (_,indent,key) => indent+'ANATOMY_'+key+': '+JSON.stringify(key==='BODY'?body:muscles)+',');
fs.writeFileSync(source,updated);
