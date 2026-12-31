// 상품 사진 자리 잡기(2026-12-31): 상품 사진 칸(.gal)과 설명 속 안내 사진(.dimg)의 <img>에 실제 사진 크기를 적어,
// 사진이 늦게 떠도 아래 글이 밀리지 않게 한다. 화면 크기는 css(width + height:auto)가 정하고 여기 숫자는 비율로만 쓰인다.
// 크기는 data/image-sizes.json에 저장(커밋 대상). 처음 보는 사진만 받아 재고, 못 재면 크기를 안 적는다(전과 같은 모습).
import fs from 'node:fs/promises';
const keyOf = u => u.replace(/&amp;/g, '&').replace(/\?type=.*$/, '');
let db = null, file = '', fails = 0;
function dims(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.length > 10 && b.toString('latin1', 0, 3) === 'GIF') return [b.readUInt16LE(6), b.readUInt16LE(8)];
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) for (let p = 2; p + 9 < b.length;) {
    if (b[p] !== 0xff) { p++; continue; }
    const m = b[p + 1];
    if (m === 0xff) { p++; continue; }
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { p += 2; continue; }
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(p + 7), b.readUInt16BE(p + 5)];
    p += 2 + b.readUInt16BE(p + 2);
  }
  return null;
}
async function measure(u) {
  if (fails >= 5) return; // 사진 서버가 안 열리면 더 기다리지 않는다
  try {
    const r = await fetch(`${u}?type=w640`, { signal: AbortSignal.timeout(8000) });
    const d = r.ok ? dims(Buffer.from(await r.arrayBuffer())) : null;
    if (d && d[0] > 0 && d[1] > 0) db[u] = d; else fails++;
  } catch { fails++; }
}
export async function sizeImgs(OUT, html) {
  const BOX = /<(div|p) class="(?:gal|dimg)">[^]*?<\/\1>/g, IMG = /<img (?![^>]*\bwidth=)([^>]*?\bsrc="(https:\/\/shop-phinf\.pstatic\.net\/[^"]+)"[^>]*>)/g;
  const boxes = html.match(BOX); if (!boxes) return html;
  if (!db) { file = `${OUT}/data/image-sizes.json`; try { db = JSON.parse(await fs.readFile(file, 'utf8')); } catch { db = {}; } }
  const need = [...new Set(boxes.flatMap(b => [...b.matchAll(IMG)].map(m => keyOf(m[2]))))].filter(u => !db[u]);
  if (need.length) {
    const n0 = Object.keys(db).length;
    await Promise.all(need.map(measure));
    if (Object.keys(db).length !== n0) await fs.writeFile(file, `{\n${Object.keys(db).sort().map(u => `${JSON.stringify(u)}: ${JSON.stringify(db[u])}`).join(',\n')}\n}\n`);
  }
  // 크기는 반드시 <img 바로 뒤에 적는다(lastmod.mjs가 이 자리의 크기는 내용 변화로 세지 않는다)
  return html.replace(BOX, b => b.replace(IMG, (m, rest, src) => { const d = db[keyOf(src)]; return d ? `<img width="${d[0]}" height="${d[1]}" ${rest}` : m; }));
}
