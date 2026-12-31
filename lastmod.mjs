// 사이트맵 lastmod(2026-12-29): 페이지 내용이 실제로 바뀐 날만 날짜가 바뀐다. 전에는 빌드할 때마다 모든 페이지가 그날 날짜였다.
// 내용 = 제목 + 검색 설명 + 구조화 데이터 + 본문(<main>). 머리·바닥글, 스타일, 날짜 글자만 바뀐 것은 세지 않는다.
// 지문과 날짜는 data/lastmod.json에 저장하고 커밋한다(자동 빌드의 git add -A에 함께 들어감). 이 파일을 지우면 전부 오늘 날짜로 다시 시작한다.
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
const BASE = 'https://hwacheonetc.com/';
const fileOf = url => { const p = url.slice(BASE.length); return p === '' || p.endsWith('/') ? `${p}index.html` : p; };
export function contentHash(html) {
  const pick = re => (html.match(re) || []).join('\n');
  const s = [pick(/<title>[\s\S]*?<\/title>/), pick(/<meta name="description"[^>]*>/), pick(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g),
    pick(/<main>[\s\S]*<\/main>/).replace(/<img width="\d+" height="\d+" /g, '<img ').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, '').replace(/ (?:class|style|loading|fetchpriority|data-ev)="[^"]*"/g, '')].join('\n');
  return createHash('sha1').update(s.replace(/20\d\d-\d\d-\d\d/g, 'D').replace(/\s+/g, ' ')).digest('hex').slice(0, 16);
}
// urls의 <url> 줄을 돌려준다. keep(남길 다른 주소 목록)을 주면 urls와 keep에 없는(사이트맵에서 빠진) 기록을 지운다.
export async function sitemapRows(OUT, urls, DATE, keep = null) {
  const F = `${OUT}/data/lastmod.json`;
  let db = {}; try { db = JSON.parse(await fs.readFile(F, 'utf8')); } catch { db = {}; }
  const rows = [];
  for (const u of urls) {
    const h = contentHash(await fs.readFile(`${OUT}/${fileOf(u)}`, 'utf8'));
    if (!db[u] || db[u][0] !== h) db[u] = [h, DATE];
    rows.push(`<url><loc>${u}</loc><lastmod>${db[u][1]}</lastmod></url>`);
  }
  if (keep) { const ok = new Set([...urls, ...keep]); for (const u of Object.keys(db)) if (!ok.has(u)) delete db[u]; }
  await fs.writeFile(F, `{\n${Object.keys(db).sort().map(u => `${JSON.stringify(u)}: ${JSON.stringify(db[u])}`).join(',\n')}\n}\n`);
  return rows;
}
