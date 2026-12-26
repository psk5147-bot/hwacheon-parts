// 로컬 전용: 스토어 상세의 '함께 보면 좋은 상품' 짝(상품 → 연결 상품 1~3개)을 스토어 작업 폴더의 def.mjs에서 읽어 data/related.json으로 옮긴다(2026-12-26).
// GitHub 자동 빌드는 이 맥의 파일을 못 읽으므로, 짝이 바뀌면(새 상품 등록 등) 이 스크립트를 돌려 data/related.json을 갱신하고 커밋한다.
// 사용: node related-sync.mjs [def.mjs 경로]   → 그 뒤 node build.mjs && node build-en.mjs 후 커밋·푸시.
// build.mjs는 이 목록에서 '지금 판매 중이고 상품 페이지가 있는 신품'만 골라 상품 페이지에 보여 준다(팔리면 자동으로 빠짐, 중고는 연결하지 않음, 남는 게 없으면 칸 자체를 안 만듦).
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const DEF = process.argv[2] || '/Users/mohoro/.aside/u/0/integrations/store-ops/2026-12-26-related-links/def.mjs';
const { L = {}, T = {} } = await import(pathToFileURL(DEF).href);
const sid = s => String(s).trim();
const links = {}, names = {};
for (const [k, v] of Object.entries(L)) {
  const to = [...new Set((Array.isArray(v) && Array.isArray(v[0]) ? v[0] : []).map(sid))].filter(x => /^\d+$/.test(x) && x !== sid(k));
  if (/^\d+$/.test(sid(k)) && to.length) links[sid(k)] = to;
}
const targets = new Set(Object.values(links).flat());
for (const [k, v] of Object.entries(T)) if (targets.has(sid(k)) && Array.isArray(v) && v[0]) names[sid(k)] = [String(v[0]).trim(), String(v[1] || '').trim()];
const out = { note: "상품 페이지 '함께 보면 좋은 상품' 짝. links: 상품번호 → 연결 상품번호들, names: 연결 상품의 [짧은 이름, 한 줄 설명]. related-sync.mjs가 만든다(직접 고치지 말 것).", links, names };
fs.writeFileSync('data/related.json', JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ pages: Object.keys(links).length, links: Object.values(links).flat().length, targets: targets.size, names: Object.keys(names).length, noName: [...targets].filter(x => !names[x]) }));
