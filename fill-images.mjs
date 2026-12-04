// 로컬 전용: 카탈로그에 있는데 images.json / data/products.json 에 없는 신규 상품의 사진·상세를 네이버 커머스 API로 채운다.
// (스마트스토어 페이지 스크래핑(og:image)은 자동요청에 429 에러페이지를 줘서 신규 상품 사진이 빠졌던 문제의 근본 대책)
// 사용: node fill-images.mjs   → 그 뒤 node build.mjs && node build-en.mjs 후 커밋·푸시. 상품 신규 등록/사진 변경 때마다 실행.
import fs from 'node:fs';
const { H, B } = await import('/Users/mohoro/.aside/u/0/integrations/store-ops/chip_api.mjs');
const SRC = 'https://chatbot-tawny-six-65.vercel.app/api/sync-products';
const j = await (await fetch(SRC)).json();
const ids = String(j.products || '').split('\n').map(s => (s.match(/products\/(\d+)/) || [])[1]).filter(Boolean);
const images = JSON.parse(fs.readFileSync('images.json', 'utf8'));
const prods = JSON.parse(fs.readFileSync('data/products.json', 'utf8'));
const have = new Set(prods.map(p => p.id));
const ent = s => s.replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
const strip = h => ent(h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>|<\/h\d>|<\/tr>/gi, '\n').replace(/<\/t[dh]>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
let n = 0;
for (const id of [...new Set(ids)]) {
  if (images[id] && have.has(id)) continue;
  const r = await fetch(`${B}/v2/products/channel-products/${id}`, { headers: H });
  if (!r.ok) { console.log('skip', id, r.status); continue; }
  const o = (await r.json()).originProduct; if (!o) continue;
  const urls = [o.images?.representativeImage?.url, ...(o.images?.optionalImages || []).map(x => x.url)].filter(Boolean);
  if (!urls.length) continue;
  const imgs = [...new Set(urls.map(u => u.replace(/\?type=.*$/, '')))].slice(0, 8);
  if (!images[id]) images[id] = imgs[0] + '?type=m510';
  if (!have.has(id)) {
    const ns = o.detailAttribute?.naverShoppingSearchInfo || {};
    let t = strip(o.detailContent || '').split('\n').map(l => l.trim()).filter(l => l && !/041-552-5147/.test(l)).join('\n').slice(0, 4500);
    prods.push({ id, origin: String(r.headers.get('x-origin') || ''), condition: o.saleType === 'OLD' ? 'used' : 'new', brand: (ns.brandName || '').replace(/\(주\)/, '').trim() || null, manufacturer: (ns.manufacturerName || '').replace(/\(주\)/, '').trim() || null, year: null, images: imgs, text: t, specs: [], tags: (o.detailAttribute?.seoInfo?.sellerTags || []).map(x => x.text), stock: o.stockQuantity });
  }
  n++; console.log('filled', id, imgs.length, 'imgs');
}
fs.writeFileSync('images.json', JSON.stringify(images));
fs.writeFileSync('data/products.json', JSON.stringify(prods));
console.log('done', n);
