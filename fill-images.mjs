// 로컬 전용: 카탈로그에 있는데 images.json / data/products.json 에 없는 신규 상품의 사진·상세를 네이버 커머스 API로 채운다.
// (스마트스토어 페이지 스크래핑(og:image)은 자동요청에 429 에러페이지를 줘서 신규 상품 사진이 빠졌던 문제의 근본 대책)
// 사용: node fill-images.mjs   → 그 뒤 node build.mjs && node build-en.mjs 후 커밋·푸시. 상품 신규 등록/사진 변경 때마다 실행.
// 2026-12-15: 이미 들어간 상품도 스토어 사진(대표→추가 순, 최대 10장)을 다시 읽어 바뀌었으면 사진만 바꾼다(상세 글은 그대로).
//             신규 상품만 채우려면 node fill-images.mjs --new-only
// 2026-12-26: --text 를 붙이면 이미 들어간 상품의 글도 스토어 글이 바뀐 경우에 따라 바꾼다(사진은 --new-only 와 같이 쓰면 건드리지 않음).
//             · 홈페이지 글을 손으로 고친 상품(지난번 맞춘 뒤 달라진 상품)은 덮어쓰지 않고 data/text-sync.json 의 hold 에 적는다
//             · 스토어 글에 없어도 홈페이지에 남길 줄은 data/text-keep.json 에 적는다(예: 네이버 톡톡 주소)
//             · --text-force 는 맞춘 기록이 없는 상품도 스토어 글로 바꾼다(hold 에 적힌 상품은 빼고). 손으로 한 번에 맞출 때만 쓴다
//             매시 자동 작업(site-fill.sh)이 하루 한 번 --new-only --text 로 돌린다
import fs from 'node:fs';
import crypto from 'node:crypto';
const { H, B } = await import('/Users/mohoro/.aside/u/0/integrations/store-ops/chip_api.mjs');
const SRC = 'https://chatbot-tawny-six-65.vercel.app/api/sync-products';
const j = await (await fetch(SRC)).json();
const ids = String(j.products || '').split('\n').map(s => (s.match(/products\/(\d+)/) || [])[1]).filter(Boolean);
const images = JSON.parse(fs.readFileSync('images.json', 'utf8'));
const prods = JSON.parse(fs.readFileSync('data/products.json', 'utf8'));
// partial: 사진·상세 없이 임시로 넣어 둔 상품(예: 블로그·사장님 전달 내용만 있는 것). 스토어 사진·상세로 채우고 임시 표시를 지운다.
const have = new Set(prods.filter(p => !p.partial && p.images?.length).map(p => p.id));
const ent = s => s.replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
// 2026-12-26: 스토어 상세의 '항목·값' 두 칸 상자를 한 줄로 붙인다. 스토어 상세는 <table>을 못 써서 표를 div 두 칸으로 만드는데,
// 그대로 두면 아래 strip이 </div>마다 줄을 바꿔 항목과 값이 다른 줄로 떨어지고 홈페이지에서 표가 줄줄이 풀려 보였다.
//  · 가로 두 칸(display:flex, 앞 칸만 굵게) → '항목: 값'     · 작은 글씨 항목 아래 본문 크기 값(둘 중 한 칸만 굵게) → '항목: 값'
//  · 번호 동그라미 + 글(가로 두 칸, 앞 칸이 숫자) → '1. 글'   · 굵은 제목 아래 금액만 있는 칸 → '제목 금액'(사양표에 값으로 들어가지 않게 쌍점을 안 붙인다)
// 문장으로 된 설명 상자, 제목+설명 상자, 영문 머리글+제목은 그대로 둔다. 이런 상자가 없는 상세는 결과가 전과 똑같다.
const joinCards = html => {
  const VOID = /^(img|br|hr|input|meta|link|source|col|wbr)$/, BLOCK = /^(p|div|li|ul|ol|table|tbody|thead|tr|td|th|h[1-6]|img)$/;
  const sty = n => ((n.attrs.match(/style\s*=\s*"([^"]*)"/i) || [])[1] || '').replace(/\s+/g, '').toLowerCase();
  const fsz = s => parseFloat((s.match(/(?:^|;)font-size:([\d.]+)px/) || [])[1]) || 0, bold = s => /(?:^|;)font-weight:(bold|[6-9]00)/.test(s);
  const txt = n => html.slice(n.is, n.ie).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const hits = [], st = [{ tag: '', kids: [] }], re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g; let m;
  const done = n => {
    if (n.tag !== 'div' || n.kids.length !== 2 || n.kids.some(k => !/^(div|p)$/.test(k.tag) || k.hb)) return;
    const [a, b] = n.kids; if ((html.slice(n.is, a.s) + html.slice(a.e, b.s) + html.slice(b.e, n.ie)).replace(/<!--[\s\S]*?-->/g, '').trim()) return; // 두 칸 밖에 글이 있으면 표가 아니다
    const L = txt(a), V = txt(b), Ld = ent(L).replace(/&#\w+;/g, '?'); if (!L || !V) return;
    const s = sty(n), sa = sty(a), sb = sty(b), row = /display:flex/.test(s) && !/flex-direction:column/.test(s);
    let line = '';
    if (row && /^\d{1,2}$/.test(Ld)) line = `${L}. ${V}`;
    else if (Ld.length > 20 || /[.!?:]$|(니다|세요|[어아해예에]요)$|^[(\[※■★·\-]/.test(Ld)) return; // 문장·안내 글은 항목 이름이 아니다
    else if (row ? bold(sa) && !bold(sb) : fsz(sa) && fsz(sa) < fsz(sb) && fsz(sb) <= 16 && bold(sa) !== bold(sb)) line = `${L}: ${V}`;
    else if (!row && bold(sa) && !bold(sb) && /^[\d,]+원(\s*\([^)]*\))?$/.test(ent(V))) line = `${L} ${V}`;
    if (line) hits.push([n.is, n.ie, line]);
  };
  while ((m = re.exec(html))) {
    const tag = m[2].toLowerCase();
    if (m[1]) { let k = st.length - 1; while (k > 0 && st[k].tag !== tag) k--; if (!k) continue;
      while (st.length > k) { const n = st.pop(); n.ie = m.index; n.e = st.length === k ? re.lastIndex : m.index; done(n); } continue; }
    const n = { tag, attrs: m[3], kids: [], s: m.index, is: re.lastIndex, ie: re.lastIndex, e: re.lastIndex };
    if (BLOCK.test(tag)) for (const a of st) a.hb = true;
    st[st.length - 1].kids.push(n); if (!VOID.test(tag) && !/\/\s*$/.test(m[3])) st.push(n);
  }
  let out = '', pos = 0; for (const [s, e, line] of hits.sort((x, y) => x[0] - y[0])) { out += html.slice(pos, s) + line; pos = e; } return out + html.slice(pos);
};
// 2026-12-26(2): 스토어 요약·사양·소재지 상자의 이름표 칸(<span style="display:inline-block;min-width:110px;font-weight:bold">소재지</span> 아산매장)을
// '소재지: 아산매장'으로 붙인다. 그대로 두면 '소재지 아산매장'처럼 이름과 값이 붙어 읽혔다. 빈 글자(폭 없는 공백)만 있는 줄도 지운다.
const labelRows = h => h.replace(/<span\s+style="[^"]*display:\s*inline-block[^"]*min-width[^"]*"[^>]*>\s*([^<>]{1,24}?)\s*<\/span>\s*(?=[^\s<])/gi, '$1: ');
const strip = h => ent(joinCards(labelRows(h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, ''))).replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>|<\/h\d>|<\/tr>/gi, '\n').replace(/<\/t[dh]>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/[\u200B\uFEFF]/g, '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
// 2026-12-26(2): 전화번호가 든 줄을 통째로 버리던 것을, 연락처만 적힌 줄(홈페이지는 문의 칸이 따로 있음)만 버리게 고침.
// '원하는 사이즈 제작 가능 (화천이티씨 041-…)'처럼 내용이 같이 적힌 줄이 같이 사라지던 문제. 괄호 안 띄어쓰기만 다듬는다.
const pureContact = l => /041-552-5147|010-5424-6147/.test(l) && l.replace(/041-552-5147|010-5424-6147/g, '').replace(/화천이티씨|모바일|네이버\s*톡톡|기종\s*확인·견적|문의|전화/g, '').replace(/[\s:：\/·()\-.,]/g, '').length <= 1;
const tidyTel = l => l.replace(/^(?:문의\s*[:：]?\s*)?화천이티씨\s*041-552-5147\s*\/\s*모바일\s*010-5424-6147\s+(?=\S)/, '').replace(/\(\s+(?=화천이티씨)/g, '(').replace(/(010-5424-6147)\s+\)/g, '$1)');
// 스토어 상세 끝의 '함께 보면 좋은 상품' 제목 줄은 뺀다(홈페이지는 build.mjs가 같은 칸을 따로 만든다)
const toText = h => strip(h || '').split('\n').map(l => l.trim()).filter(l => l && !pureContact(l) && l !== '함께 보면 좋은 상품').map(tidyTel).join('\n').slice(0, 4500);
// 스토어 글에 없어도 홈페이지에 남길 줄(data/text-keep.json). '■ 문의' 제목이 있으면 그 바로 아래, 없으면 맨 끝에 붙인다
let keepCfg = {}; try { keepCfg = JSON.parse(fs.readFileSync('data/text-keep.json', 'utf8')).keep || {}; } catch { keepCfg = {}; }
const withKeep = (id, t) => { const ls = t.split('\n'); for (const k of (keepCfg[id] || [])) { if (ls.includes(k)) continue; const at = ls.findIndex(l => /^■\s*문의/.test(l)); if (at >= 0) ls.splice(at + 1, 0, k); else ls.push(k); } return ls.join('\n'); };
// 글 맞춤 기록(data/text-sync.json): hash = 홈페이지 글이 스토어 글과 같았던 마지막 때의 글 지문, hold = 손으로 고쳐서 자동으로 덮어쓰지 않는 상품
let syncCfg = {}; try { syncCfg = JSON.parse(fs.readFileSync('data/text-sync.json', 'utf8')); } catch { syncCfg = {}; }
const syncHash = syncCfg.hash || {}, syncHold = syncCfg.hold || {};
const hashOf = s => crypto.createHash('sha1').update(String(s || '')).digest('hex').slice(0, 12);
const TEXT = process.argv.includes('--text') || process.argv.includes('--text-force'), TEXT_FORCE = process.argv.includes('--text-force');
let textChanged = 0, textHeld = 0;
let n = 0;
// 옵션에 따라 값이 달라지는 상품 표시용(data/option-prices.json). 홈페이지는 기본가 뒤에 '부터 (기종별 상이)'를 붙인다.
let optOld = {}; try { optOld = JSON.parse(fs.readFileSync('data/option-prices.json', 'utf8')); } catch { optOld = {}; }
const optNew = {}, optSeen = new Set();
const optOf = o => { const oi = o.detailAttribute?.optionInfo || {}; const ops = [...(oi.optionCombinations || []), ...(oi.optionStandards || [])].filter(x => x.usable !== false); const ps = ops.map(x => x.price || 0); if (!ps.some(p => p !== 0)) return null; const g = Object.values(oi.optionCombinationGroupNames || {}).join(' '); return { by: /기종/.test(g) ? '기종별' : /모델/.test(g) ? '모델별' : /타입|종류/.test(g) ? '타입별' : /사이즈|규격|거리|길이|용량/.test(g) ? '규격별' : '옵션별', min: Math.min(...ps), max: Math.max(...ps), n: ops.length }; };
const NEW_ONLY = process.argv.includes('--new-only');
let changed = 0;
for (const id of [...new Set(ids)]) {
  const filled = images[id] && have.has(id);
  if (filled && NEW_ONLY && !TEXT) continue;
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
    if (!NEW_ONLY && JSON.stringify(cur.images) !== JSON.stringify(imgs)) { cur.images = imgs; images[id] = imgs[0] + '?type=m510'; changed++; console.log('photos', id, imgs.length, 'imgs'); }
    if (TEXT) { // 글 따라오기: 스토어 글이 바뀐 상품만 바꾼다
      const t = withKeep(id, toText(o.detailContent)), old = cur.text || '';
      if (t === old) { syncHash[id] = hashOf(t); if (syncHold[id]) delete syncHold[id]; }
      else if (syncHold[id] && !/^자동/.test(syncHold[id])) { textHeld++; } // 손으로 보류해 둔 상품
      else if (t.replace(/\s/g, '').length < 20 || (old.length > 200 && t.length < old.length * 0.4)) { syncHold[id] = '자동: 스토어 글이 너무 짧아져 건너뜀'; textHeld++; console.log('text-hold', id, '짧음', old.length, '→', t.length); }
      else if (TEXT_FORCE || (syncHash[id] && syncHash[id] === hashOf(old))) { cur.text = t; syncHash[id] = hashOf(t); delete syncHold[id]; textChanged++; console.log('text', id, old.split('\n').length, '→', t.split('\n').length, '줄'); }
      else { syncHold[id] = '자동: 홈페이지 글이 손으로 고쳐져 있어 덮어쓰지 않음'; textHeld++; console.log('text-hold', id, '손으로 고친 글'); }
    }
    continue;
  }
  if (!images[id]) images[id] = imgs[0] + '?type=m510';
  if (!have.has(id)) {
    const ns = o.detailAttribute?.naverShoppingSearchInfo || {};
    let t = withKeep(id, toText(o.detailContent));
    const e = { id, origin: String(r.headers.get('x-origin') || ''), condition: o.saleType === 'OLD' ? 'used' : 'new', brand: (ns.brandName || '').replace(/\(주\)/, '').trim() || null, manufacturer: (ns.manufacturerName || '').replace(/\(주\)/, '').trim() || null, year: null, images: imgs, text: t, specs: [], tags: (o.detailAttribute?.seoInfo?.sellerTags || []).map(x => x.text), stock: o.stockQuantity };
    const old = prods.find(p => p.id === id);
    if (old) { // 임시 항목: 스토어 사진·상세로 바꾸되, 직접 넣은 사양·연식·소재지/인도 줄은 남긴다
      const keep = (old.text || '').split('\n').filter(l => /소재지|상차|운송비/.test(l) && !t.includes(l.trim()));
      if (keep.length && !/소재지/.test(t)) e.text = (t + '\n' + keep.join('\n')).trim();
      if (old.specs?.length) e.specs = old.specs; if (old.year) e.year = old.year;
      e.brand = e.brand || old.brand; e.manufacturer = e.manufacturer || old.manufacturer; if (!e.tags.length) e.tags = old.tags || [];
      for (const k of Object.keys(old)) delete old[k]; Object.assign(old, e);
    } else prods.push(e);
    if (e.text === t) syncHash[id] = hashOf(t);
  }
  n++; console.log('filled', id, imgs.length, 'imgs');
}
fs.writeFileSync('images.json', JSON.stringify(images));
fs.writeFileSync('data/products.json', JSON.stringify(prods));
{ // 이번에 읽은 상품은 새 값으로, 못 읽은 상품(오류·--new-only)은 전 값 그대로 둔다
  const out = {}; for (const id of [...new Set([...Object.keys(optOld), ...Object.keys(optNew)])].sort()) { const v = optSeen.has(id) ? optNew[id] : optOld[id]; if (v) out[id] = v; }
  fs.writeFileSync('data/option-prices.json', JSON.stringify(out, null, 1) + '\n');
}
if (TEXT || n) fs.writeFileSync('data/text-sync.json', JSON.stringify({ note: '홈페이지 글과 스토어 글 맞춤 기록. fill-images.mjs --text 가 쓴다. hash: 상품번호 → 스토어 글과 같았던 마지막 홈페이지 글 지문(이 지문과 지금 글이 같을 때만 자동으로 바꾼다). hold: 자동으로 덮어쓰지 않는 상품과 까닭("자동:"으로 시작하지 않게 적으면 손으로 보류한 것).', hash: Object.fromEntries(Object.entries(syncHash).sort()), hold: Object.fromEntries(Object.entries(syncHold).sort()) }, null, 1) + '\n');
console.log('done', n, 'filled,', changed, 'photo updates' + (TEXT ? `, ${textChanged} text updates, ${textHeld} text holds` : ''));
