// 로컬 전용: 카탈로그에 있는데 images.json / data/products.json 에 없는 신규 상품의 사진·상세를 네이버 커머스 API로 채운다.
// (스마트스토어 페이지 스크래핑(og:image)은 자동요청에 429 에러페이지를 줘서 신규 상품 사진이 빠졌던 문제의 근본 대책)
// 사용: node fill-images.mjs   → 그 뒤 node build.mjs && node build-en.mjs 후 커밋·푸시. 상품 신규 등록/사진 변경 때마다 실행.
// 2026-12-15: 이미 들어간 상품도 스토어 사진(대표→추가 순, 최대 10장)을 다시 읽어 바뀌었으면 사진만 바꾼다(상세 글은 그대로).
//             신규 상품만 채우려면 node fill-images.mjs --new-only
import fs from 'node:fs';
const { H, B } = await import('/Users/mohoro/.aside/u/0/integrations/store-ops/chip_api.mjs');
const SRC = 'https://chatbot-tawny-six-65.vercel.app/api/sync-products';
const j = await (await fetch(SRC)).json();
const ids = String(j.products || '').split('\n').map(s => (s.match(/products\/(\d+)/) || [])[1]).filter(Boolean);
const images = JSON.parse(fs.readFileSync('images.json', 'utf8'));
const prods = JSON.parse(fs.readFileSync('data/products.json', 'utf8'));
// partial: 사진·상세 없이 임시로 넣어 둔 상품(예: 블로그·사장님 전달 내용만 있는 것). 스토어 사진·상세로 채우고 임시 표시를 지운다.
const have = new Set(prods.filter(p => !p.partial && p.images?.length).map(p => p.id));
const ent = s => s.replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
const strip = h => ent(h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>|<\/h\d>|<\/tr>/gi, '\n').replace(/<\/t[dh]>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
let n = 0;
// 옵션에 따라 값이 달라지는 상품 표시용(data/option-prices.json). 홈페이지는 기본가 뒤에 '부터 (기종별 상이)'를 붙인다.
let optOld = {}; try { optOld = JSON.parse(fs.readFileSync('data/option-prices.json', 'utf8')); } catch { optOld = {}; }
const optNew = {}, optSeen = new Set();
const optOf = o => { const oi = o.detailAttribute?.optionInfo || {}; const ops = [...(oi.optionCombinations || []), ...(oi.optionStandards || [])].filter(x => x.usable !== false); const ps = ops.map(x => x.price || 0); if (!ps.some(p => p !== 0)) return null; const g = Object.values(oi.optionCombinationGroupNames || {}).join(' '); return { by: /기종/.test(g) ? '기종별' : /모델/.test(g) ? '모델별' : /타입|종류/.test(g) ? '타입별' : /사이즈|규격|거리|길이|용량/.test(g) ? '규격별' : '옵션별', min: Math.min(...ps), max: Math.max(...ps), n: ops.length }; };
const NEW_ONLY = process.argv.includes('--new-only');
let changed = 0;
for (const id of [...new Set(ids)]) {
  const filled = images[id] && have.has(id);
  if (filled && NEW_ONLY) continue;
  if (filled) await new Promise(res => setTimeout(res, 400)); // API에 몰아서 요청하지 않게
  let r; // 네이버 API 429(요청 많음)면 잠깐 쉬고 다시 시도
  for (let t = 0; t < 5; t++) { r = await fetch(`${B}/v2/products/channel-products/${id}`, { headers: H }); if (r.status !== 429) break; await new Promise(res => setTimeout(res, 1500 * (t + 1))); }
  if (!r.ok) { console.log('skip', id, r.status); continue; }
  const o = (await r.json()).originProduct; if (!o) continue;
  { const v = optOf(o); optSeen.add(id); if (v) optNew[id] = v; }
  const urls = [o.images?.representativeImage?.url, ...(o.images?.optionalImages || []).map(x => x.url)].filter(Boolean);
  if (!urls.length) continue;
  const imgs = [...new Set(urls.map(u => u.replace(/\?type=.*$/, '')))].slice(0, 10);
  if (filled) { // 사진 다시 읽기: 순서·장수가 바뀐 경우만 바꾼다
    const cur = prods.find(p => p.id === id);
    if (JSON.stringify(cur.images) !== JSON.stringify(imgs)) { cur.images = imgs; images[id] = imgs[0] + '?type=m510'; changed++; console.log('photos', id, imgs.length, 'imgs'); }
    continue;
  }
  if (!images[id]) images[id] = imgs[0] + '?type=m510';
  if (!have.has(id)) {
    const ns = o.detailAttribute?.naverShoppingSearchInfo || {};
    let t = strip(o.detailContent || '').split('\n').map(l => l.trim()).filter(l => l && !/041-552-5147/.test(l) && l !== '함께 보면 좋은 상품').join('\n').slice(0, 4500); // 스토어 상세 끝의 '함께 보면 좋은 상품' 제목 줄은 뺀다(홈페이지는 build.mjs가 같은 칸을 따로 만든다, 2026-12-26)
    const e = { id, origin: String(r.headers.get('x-origin') || ''), condition: o.saleType === 'OLD' ? 'used' : 'new', brand: (ns.brandName || '').replace(/\(주\)/, '').trim() || null, manufacturer: (ns.manufacturerName || '').replace(/\(주\)/, '').trim() || null, year: null, images: imgs, text: t, specs: [], tags: (o.detailAttribute?.seoInfo?.sellerTags || []).map(x => x.text), stock: o.stockQuantity };
    const old = prods.find(p => p.id === id);
    if (old) { // 임시 항목: 스토어 사진·상세로 바꾸되, 직접 넣은 사양·연식·소재지/인도 줄은 남긴다
      const keep = (old.text || '').split('\n').filter(l => /소재지|상차|운송비/.test(l) && !t.includes(l.trim()));
      if (keep.length && !/소재지/.test(t)) e.text = (t + '\n' + keep.join('\n')).trim();
      if (old.specs?.length) e.specs = old.specs; if (old.year) e.year = old.year;
      e.brand = e.brand || old.brand; e.manufacturer = e.manufacturer || old.manufacturer; if (!e.tags.length) e.tags = old.tags || [];
      for (const k of Object.keys(old)) delete old[k]; Object.assign(old, e);
    } else prods.push(e);
  }
  n++; console.log('filled', id, imgs.length, 'imgs');
}
fs.writeFileSync('images.json', JSON.stringify(images));
fs.writeFileSync('data/products.json', JSON.stringify(prods));
{ // 이번에 읽은 상품은 새 값으로, 못 읽은 상품(오류·--new-only)은 전 값 그대로 둔다
  const out = {}; for (const id of [...new Set([...Object.keys(optOld), ...Object.keys(optNew)])].sort()) { const v = optSeen.has(id) ? optNew[id] : optOld[id]; if (v) out[id] = v; }
  fs.writeFileSync('data/option-prices.json', JSON.stringify(out, null, 1) + '\n');
}
console.log('done', n, 'filled,', changed, 'photo updates');
