// English export pages for used machines (hwacheonetc.com/en/)
// Runs after build.mjs. Reads the same store list, writes en/*.html, and appends en URLs to sitemap.xml and indexnow-urls.json.
// Curated English data lives in data/en.json (id -> title/specs). Machines without an entry get an automatic English title.
import fs from 'node:fs/promises';
import { buildSea, altLinks, langNav, pairLinks } from './build-sea.mjs'; // vi/id/th export landing pages
import { sizeImgs } from './img-size.mjs'; // 상품 사진 크기(자리 잡기)
import { sitemapRows } from './lastmod.mjs'; // 사이트맵 날짜: 내용이 바뀐 페이지만

const SRC = 'https://chatbot-tawny-six-65.vercel.app/api/sync-products';
const BASE = 'https://hwacheonetc.com/';
const OUT = process.env.OUT_DIR || '.';
const EMAIL = 'mohoro@naver.com';
const PHONE = '+82-10-5424-6147';
const OFFICE = '+82-41-552-5147';
const kst = new Date(Date.now() + 9 * 3600 * 1000);
const DATE = kst.toISOString().slice(0, 10);
// eBay 리스팅 종료 표시(2026-12-21): data/ebay-parts.json / export-parts-en.json 항목에 ended:true(또는 ebay_ended:true, status·ebay_status가 ended/sold/inactive)이거나
// data/ebay-ended.json(종료된 eBay 상품 주소 또는 itm 번호 배열)에 있으면 eBay 링크를 숨긴다. eBay 페이지를 빌드 때 직접 확인하지는 않는다(GitHub 러너는 봇 확인 페이지를 받을 수 있어 종료 여부를 확실히 알 수 없음).
let ebayEnded = new Set(); try { for (const v of JSON.parse(await fs.readFile(`${process.env.OUT_DIR || '.'}/data/ebay-ended.json`, 'utf8'))) ebayEnded.add(String(v).match(/(\d{9,})/)?.[1] || String(v)); } catch { /* 없음 */ }
const ebayLive = (url, x = {}) => !(x.ended || x.ebay_ended || /ended|sold|inactive|closed/i.test(`${x.status || ''} ${x.ebay_status || ''}`) || ebayEnded.has(String(url || '').match(/(\d{9,})/)?.[1] || ''));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// 제목·설명이 단어나 문장 중간에서 끊기지 않게 한다(2026-12-24).
// firstFit: 후보 중 max 안에 들어가는 첫 번째. atComma: 긴 이름은 뒤쪽 사양부터 쉼표 단위로 뺀다.
const atComma = (s, max) => { while (s.length > max && s.includes(', ')) s = s.slice(0, s.lastIndexOf(', ')); return s; };
const firstFit = (max, ...c) => c.find(s => s.length <= max) || c[c.length - 1];
// 설명: 이름 + 들어가는 만큼의 온전한 문장. 첫 문장도 안 들어가면 이름을 빼고 설명 문장만 쓴다.
const descFirst = (text, name, max = 160) => { const ss = String(text || '').trim().split(/(?<=[.!?])\s+(?=[A-Z0-9])/); let s = ''; for (const x of ss) { const n = s ? `${s} ${x}` : x; if (n.length > max) break; s = n; } return s.length >= 60 ? s : fitSentences(name, String(text || ''), max); };
const fitSentences = (name, text, max = 160) => { const ss = text.trim().split(/(?<=[.!?])\s+(?=[A-Z0-9])/);
  const add = (s, l) => { for (const x of l) { const n = s ? `${s} ${x}` : x; if (n.length > max) break; s = n; } return s; };
  const a = add(`${name}.`, ss); if (a !== `${name}.`) return a;
  return add('', ss) || `${atComma(ss[0].replace(/[.]$/, ''), max - 1)}.`; };
const krw = n => 'KRW ' + Math.round(n).toLocaleString('en-US');
const GTAG = `<script async src="https://www.googletagmanager.com/gtag/js?id=AW-10992718426"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','AW-10992718426');gtag('config','G-JWGMDG6QKZ');document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[data-ev]');if(a)gtag('event',a.getAttribute('data-ev'),{page_location:location.href});});</script>`;
const GSV = '<meta name="google-site-verification" content="L4pVIct_Rk1DVXRkInG2SBiTXcFb6CzTXBi_q62XwH4" />';

const HIDE_IDS = new Set(['13942944878']); // 홈페이지 비공개 상품: HL460 범용선반 (2026-12-11 대표님 요청, build.mjs와 같게)
const r = await fetch(SRC, { headers: { 'user-agent': 'hwacheon-parts-builder' } });
if (!r.ok) throw new Error('store list fetch failed ' + r.status);
const rows = String((await r.json()).products || '').split('\n').map(s => s.replace(/^- /, '').split(' | ')).filter(a => a.length >= 3)
  .map(a => ({ name: a[0].trim(), price: parseInt(a[1].replace(/[^\d]/g, '')) || 0, url: a[2].trim(), id: (a[2].match(/products\/(\d+)/) || [])[1] }))
  .filter(p => !HIDE_IDS.has(p.id)); // 홈페이지 비공개 상품(build.mjs 참고)
// 2026-12-26: 홈페이지 이름 고정(data/name-pin.json). build.mjs와 같게, 네이버 상품명만 바꾼 상품은 전 이름으로 본다
{ let pin = {}; try { pin = JSON.parse(await fs.readFile(`${OUT}/data/name-pin.json`, 'utf8')); } catch { pin = {}; } for (const p of rows) if (pin[p.id]) p.name = pin[p.id]; }
let en = {}; try { en = JSON.parse(await fs.readFile(`${OUT}/data/en.json`, 'utf8')); } catch { en = {}; }
let enrich = {}; try { for (const e of JSON.parse(await fs.readFile(`${OUT}/data/products.json`, 'utf8'))) enrich[e.id] = e; } catch { enrich = {}; }
let images = {}; try { images = JSON.parse(await fs.readFile(`${OUT}/images.json`, 'utf8')); } catch { images = {}; }
// Parts whose price depends on the option (model, size, type): show the base price as a 'from' price. Same list the Korean build uses.
let optVar = {}; try { optVar = JSON.parse(await fs.readFile(`${OUT}/data/option-prices.json`, 'utf8')); } catch { optVar = {}; }
const optWord = x => { const v = optVar[x.id]; return v ? ({ '기종별': 'model', '모델별': 'model', '타입별': 'type', '규격별': 'size' }[v.by] || 'option') : ''; };
const krwFrom = x => (optVar[x.id] && !(optVar[x.id].min < 0) ? 'from ' : '') + krw(x.exVat);
const priceSentence = x => { const v = optVar[x.id], w = optWord(x); return !v ? `is ${krw(x.exVat)}` : v.min < 0 ? `is ${krw(x.exVat)} for the standard ${w} and varies by ${w}` : `starts at ${krw(x.exVat)} and varies by ${w}`; };

const isUsed = n => /\[중고\]|년식|중고/.test(n) && !/신품|미개봉/.test(n);
const isMachine = n => /머시닝|MCT|선반|밀링|보링|라우터|콤프레|컴프레|VESTA|SIRIUS|ECOMIL|Mynx|VM\d|VX\d|CUTEX/i.test(n);
const dict = [[/두산인프라코어|두산/g, 'Doosan'], [/화천기계|화천/g, 'Hwacheon'], [/현대위아|위아/g, 'Hyundai WIA'], [/통일중공업|통일/g, 'Tongil'], [/남선기공|남선/g, 'Namsun'], [/기흥/g, 'Kiheung'], [/지오엠티/g, 'GOMT'], [/경원/g, 'Kyungwon'], [/시바우라/g, 'Shibaura'],
  [/수직머시닝센터|머시닝센타|머시닝센터|MCT/g, 'Machining Center'], [/CNC선반/g, 'CNC Lathe'], [/범용선반/g, 'Lathe'], [/선반/g, 'Lathe'], [/복합밀링|범용밀링|밀링머신|베드밀링|밀링/g, 'Milling Machine'], [/수평 보링기|보링기/g, 'Boring Machine'], [/라우터기|라우터/g, 'CNC Router'],
  [/스크류콤프레샤|콤프레샤|컴프레서/g, 'Air Compressor'], [/(\d+(?:\.\d)?)호기/g, ''], [/((?:19|20)\d\d)(?:\.\d\d월|년\s?\d{1,2}월)?식|((?:19|20)\d\d)년/g, '$1$2'], [/디지털(\d)축/g, '$1-axis DRO'], [/방진구/g, 'steady rest'], [/칩콘베어|칩컨베어/g, 'chip conveyor'], [/심압대/g, 'tailstock'], [/공구일체포함|공구일체/g, 'with tooling'], [/중고|공작기계|CNC 가공기|가공기|현장가동중|판매/g, '']];
const autoTitle = n => { let t = n.replace(/^\[중고\]\s*/, ''); for (const [a, b] of dict) t = t.replace(a, b); t = t.replace(/[가-힣]+/g, '').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim(); return t || 'Used Machine Tool'; };

const items = [...new Map(rows.filter(p => p.id && (en[p.id] || (isUsed(p.name) && isMachine(p.name) && p.price >= 3000000))).map(p => [p.id, p])).values()].map(p => {
  const c = en[p.id] || {}; const e = enrich[p.id] || {};
  const year = c.year || e.year || (p.name.match(/((?:19|20)\d\d)/) || [])[1] || '';
  const type = c.type || (/라우터/.test(p.name) ? 'CNC Router' : /보링/.test(p.name) ? 'Boring Machine' : /콤프|컴프/.test(p.name) ? 'Air Compressor' : /CNC선반|CUTEX/.test(p.name) ? 'CNC Lathe' : /선반/.test(p.name) ? 'Conventional Lathe' : /밀링/.test(p.name) ? 'Milling Machine' : 'Machining Center');
  const imgs = (e.images && e.images.length ? e.images : (images[p.id] ? [images[p.id].replace(/\?type=.*$/, '')] : [])).slice(0, 10);
  return { ...p, title: c.title || `Used ${autoTitle(p.name)}`, type, brand: c.brand || '', year, specs: c.specs || [['Model', autoTitle(p.name)], ...(year ? [['Year', year]] : [])], curated: !!en[p.id], imgs, exVat: p.price / 1.1 };
});
const groupOrder = ['Vertical Machining Center', 'CNC Lathe', 'Conventional Lathe', 'Universal Milling Machine', 'Conventional Milling Machine', 'Bed Type Milling Machine', 'Milling Machine', 'CNC Horizontal Boring Machine', 'Boring Machine', 'CNC Router', 'Screw Air Compressor', 'Air Compressor'];
const plural = t => t.endsWith('Machine') ? t + 's' : t.endsWith('Center') ? t + 's' : t.endsWith('Lathe') ? t + 's' : t + 's';

const css = `body{margin:0;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1d2733;background:#f5f7fa;line-height:1.55}a{color:#0b5cad}header{background:#0b3d7a;color:#fff}header .in,main,footer .in{max-width:1080px;margin:0 auto;padding:12px 16px}header a{color:#fff;text-decoration:none;margin-right:18px;font-weight:600}header .brand{font-size:20px}@media(max-width:640px){header a{display:inline-block;white-space:nowrap;padding:5px 0;margin-right:14px}header a.brand{display:flex!important;margin:0 0 2px}}h1{font-size:26px;margin:18px 0 8px}h2{font-size:20px;margin:28px 0 10px}.lead{font-size:16px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}.p{background:#fff;border:1px solid #dfe5ec;border-radius:10px;overflow:hidden}.p img{width:100%;height:180px;object-fit:cover;background:#eef2f6}.p .b{padding:10px 12px}.p h3{font-size:15px;margin:0 0 6px}.price{font-weight:700;color:#0b3d7a}.price small{font-weight:400;color:#5a6876}.btn{display:inline-block;background:#0b3d7a;color:#fff;padding:8px 14px;border-radius:7px;text-decoration:none;font-weight:600;margin:4px 6px 4px 0}.btn.alt{background:#1f8a4c}.box{background:#fff;border:1px solid #dfe5ec;border-radius:10px;padding:14px 16px}.cta{background:#e8f1fb;border:1px solid #c4daf2;border-radius:10px;padding:14px 16px;margin:22px 0}table.spec{border-collapse:collapse;width:100%;background:#fff}table.spec th,table.spec td{border:1px solid #dfe5ec;padding:8px 10px;text-align:left;vertical-align:top}table.spec th{width:32%;background:#f0f4f8}.gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px}.gal img{width:100%;height:auto;border-radius:8px}.crumb{font-size:13px;color:#5a6876;margin-top:10px}footer{background:#1d2733;color:#cfd8e2;margin-top:40px;font-size:14px}footer a{color:#9cc7ff}ul.why li{margin:4px 0}header a.lang{font-weight:400;font-size:14px;margin-right:12px;opacity:.9}.sbar{position:fixed;left:0;right:0;bottom:0;z-index:50;display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px 10px calc(8px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #dfe5ec;box-shadow:0 -2px 12px rgba(13,40,80,.1)}.sbar.n3{grid-template-columns:1.3fr 1fr 1fr}.sbar a{display:flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;min-height:48px;padding:5px 4px;border-radius:10px;background:#0b3d7a;color:#fff;font-weight:700;font-size:15px;line-height:1.25;text-decoration:none;text-align:center;white-space:nowrap}.sbar a.call{background:#1f8a4c}.sbar a.eb{background:#f2b705;color:#1d2733}.sbar a small{font-weight:400;font-size:11.5px;opacity:.92}.sbar.n3 a:not(.eb) small{display:none}footer{padding-bottom:calc(68px + env(safe-area-inset-bottom))}@media(min-width:760px){.sbar,.sbar.n3{left:auto;right:16px;bottom:16px;display:flex;border:0;border-radius:14px;padding:8px;box-shadow:0 6px 24px rgba(13,40,80,.22)}.sbar a{padding:6px 16px}.sbar.n3 a:not(.eb) small{display:block}footer{padding-bottom:84px}}@media print{.sbar{display:none}footer{padding-bottom:0}}`;
const LOGO = `${BASE}assets/logo.png`;
const head = (path, title, desc, ld = [], img = LOGO) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${BASE}${path}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${BASE}${path}"><meta property="og:image" content="${esc(img)}"><meta property="og:locale" content="en_US"><meta name="twitter:card" content="summary_large_image"><link rel="icon" type="image/png" href="${BASE}assets/favicon.png">${GSV}<style>${css}</style>${ld.map(o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('')}${GTAG}</head><body><header><div class="in"><a class="brand" href="${BASE}en/" style="display:inline-flex;align-items:center"><img src="${BASE}assets/logo_96.png" alt="HWACHEON ETC logo" width="40" height="40" style="width:40px;height:40px;border-radius:50%;background:#fff;vertical-align:middle;margin-right:10px">HWACHEON ETC</a><a href="${BASE}en/">Used CNC Machines</a><a href="${BASE}en/parts.html">Hwacheon Spare Parts</a><a href="${BASE}en/contact.html">Contact</a><br>${langNav(BASE, 'lang')}</div></header><main>`;
// 상단 언어 메뉴의 '한국어': 한국어 짝 페이지(p-<id>.html, build.mjs가 먼저 만든다)가 있는 상품은 같은 상품의 한국어 페이지로 간다(hreflang ko와 같은 주소). 없으면 그대로.
const KO_HOME = `<a class="lang" href="${BASE}used-machines.html" hreflang="ko"`;
const koPages = new Set(); try { for (const f of await fs.readdir(OUT)) { const m = f.match(/^p-(\d+)\.html$/); if (m) koPages.add(m[1]); } } catch { /* 없음 */ }
const koPair = id => koPages.has(id) ? `<a class="lang" href="${BASE}p-${id}.html" hreflang="ko"` : KO_HOME;
const mail = subj => `mailto:${EMAIL}?subject=${encodeURIComponent(subj)}`;
const contactBox = subj => `<div class="cta"><b>Export inquiry</b><br>Email us in English. We reply within 1 business day (Korea time).<br><a class="btn" href="${mail(subj)}" data-ev="en_email_click">Email ${EMAIL}</a> <a class="btn alt" href="tel:${PHONE.replace(/-/g, '')}" data-ev="en_phone_click">Call ${PHONE}</a> <a class="btn alt" href="https://www.ebay.com/sch/i.html?_ssn=hwacheon_etc" rel="noopener" target="_blank" data-ev="en_ebay_store_click">Spare parts on eBay</a><br><small>Please tell us your country, your machine model and serial number, and the part you need.</small></div>`;
// 2026-12-26: 화면 아래에 늘 보이는 문의 줄. 휴대폰은 전체 폭, PC는 오른쪽 아래 상자. 부품 쪽에 eBay 판매 글이 있으면 구매 버튼을 맨 앞에 둔다(eb: { url, note, jump }). 바닥글이 가리지 않게 footer 아래 여백을 준다(css의 .sbar).
const sbar = (subj, eb) => `<div class="sbar${eb ? ' n3' : ''}" role="group" aria-label="Quick contact">${eb ? `<a class="eb" href="${esc(eb.url)}"${eb.jump ? '' : ' rel="noopener" target="_blank"'} data-ev="${eb.jump ? 'en_ebay_jump' : 'en_ebay_click'}">Buy on eBay <small>${esc(eb.note)}</small></a>` : ''}<a href="${mail(subj)}" data-ev="en_email_click">Email us <small>${EMAIL}</small></a><a class="call" href="tel:${PHONE.replace(/-/g, '')}" data-ev="en_phone_click">Call <small>${PHONE}</small></a></div>`;
const foot = `</main><footer><div class="in"><b>HWACHEON ETC</b> (화천이티씨), used machine tool dealer and Hwacheon Machinery parts distributor<br>Bldg. 101, 167 Hyudae-gil, Baebang-eup, Asan-si, Chungcheongnam-do, Republic of Korea · Business registration 483-26-00262<br>Email ${EMAIL} · Mobile ${PHONE} · Office ${OFFICE}<br><a href="https://www.instagram.com/hwacheonetc" rel="noopener">Instagram</a> · <a href="https://www.facebook.com/hwacheonetc" rel="noopener">Facebook</a> · <a href="https://blog.naver.com/hwacheonetc" rel="noopener">Blog (Korean)</a> · <a href="https://www.ebay.com/sch/i.html?_ssn=hwacheon_etc" rel="noopener" target="_blank" data-ev="en_ebay_store_click">eBay store (Hwacheon spare parts, worldwide shipping)</a><br>Each machine is a single unit. Listings are updated hourly (${DATE}); sold machines are removed.</div></footer></body></html>`;
const org = { '@context': 'https://schema.org', '@type': 'Organization', name: 'HWACHEON ETC', alternateName: '화천이티씨', url: BASE + 'en/', email: EMAIL, telephone: PHONE, address: { '@type': 'PostalAddress', streetAddress: 'Bldg. 101, 167 Hyudae-gil, Baebang-eup', addressLocality: 'Asan-si', addressRegion: 'Chungcheongnam-do', addressCountry: 'KR' } };
const priceLine = i => `${krw(i.exVat)} <small>(price in Korea excl. VAT; export quotation EXW or FOB Korean port on request)</small>`;
const card = i => `<article class="p">${i.imgs[0] ? `<img loading="lazy" src="${esc(i.imgs[0])}?type=m510" alt="${esc(i.title)}">` : ''}<div class="b"><h3>${esc(i.title)}</h3><div class="price">${krw(i.exVat)}</div><a class="btn" href="${BASE}en/m-${i.id}.html">Details</a></div></article>`;

await fs.mkdir(`${OUT}/en`, { recursive: true });
const urls = [];
const write = async (f, html) => { if (/^(?:m|part)-\d+\.html$/.test(f) && html.includes('class="gal"') && !html.includes('lightbox.js')) html = html.replace('</body>', '<script src="/assets/lightbox.js?v=20261215a" defer></script></body>'); html = await sizeImgs(OUT, html); await fs.writeFile(`${OUT}/en/${f}`, html); urls.push(`${BASE}en/${f === 'index.html' ? '' : f}`); };

// 검색 결과 경로(BreadcrumbList, 2026-12-29): 화면 위쪽 경로와 같은 순서. crumbs = [이름, 주소]
const bcLD = crumbs => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, item], k) => ({ '@type': 'ListItem', position: k + 1, name, item })) });

// 제조사 공개 사양(2026-12-31): data/spec-extra.json의 makerEn {rows, src, note}. 카달로그앱의 그 기종 사양표로 확인한 값만 넣는다. 한국어의 maker와 짝
let specExtra = {}; try { specExtra = JSON.parse(await fs.readFile(`${OUT}/data/spec-extra.json`, 'utf8')); } catch { specExtra = {}; }
const makerBox = id => { const m = specExtra[id] && specExtra[id].makerEn; return !m || !(m.rows || []).length ? '' : `<h2>Manufacturer's published specifications</h2><table class="spec"><tbody>${m.rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table><p><small>Source: ${esc(m.src)}. ${m.note ? esc(m.note) + ' ' : ''}These are catalog values for this model. The actual machine may differ by year and options, so please confirm with the name plate or an inspection.</small></p>`; };

// 비슷한 기계 3대(2027-01-02): 같은 종류 > 같은 계열(머시닝센터·선반·밀링) > 같은 제조사 순, 값이 가까운 것 먼저
const famOf = i => /machining/i.test(i.type) ? 'mc' : /lathe/i.test(i.type) ? 'lathe' : /mill|boring|router/i.test(i.type) ? 'mill' : '';
const similarBox = i => { const sc = o => (o.type === i.type ? 4 : 0) + (famOf(i) && famOf(o) === famOf(i) ? 2 : 0) + (i.brand && o.brand === i.brand ? 1 : 0), gap = o => Math.abs(o.exVat - i.exVat); const l = items.filter(o => o.id !== i.id && o.imgs[0]).sort((a, b) => sc(b) - sc(a) || gap(a) - gap(b)).slice(0, 3); return l.length ? `<h2>Other machines in stock</h2><div class="grid">${l.map(card).join('')}</div>` : ''; };

// product pages
for (const i of items) {
  const pr = `${krw(i.exVat)} excl. VAT.`, used = `Used ${i.type.toLowerCase().replace(/\bcnc\b/g, 'CNC')} from South Korea, available for export.`;
  const desc = firstFit(160, `${i.title}. ${used} ${pr} Inspection video and export quotation on request.`, `${i.title}. ${used} ${pr}`, `${i.title}. Used, from South Korea, available for export. ${pr}`, `${atComma(i.title, 157 - pr.length)}. ${pr}`);
  const ldp = { '@context': 'https://schema.org', '@type': 'Product', name: i.title, sku: i.id, ...(i.imgs.length ? { image: i.imgs } : {}), description: desc, ...(i.brand ? { brand: { '@type': 'Brand', name: i.brand } } : {}), itemCondition: 'https://schema.org/UsedCondition', category: i.type,
    offers: { '@type': 'Offer', url: `${BASE}en/m-${i.id}.html`, priceCurrency: 'KRW', price: String(Math.round(i.exVat)), availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/UsedCondition', seller: { '@type': 'Organization', name: 'HWACHEON ETC' } } };
  const html = head(`en/m-${i.id}.html`, firstFit(95, `${i.title} | Used ${i.type} for Export - HWACHEON ETC Korea`, `${i.title} | Used, for Export - HWACHEON ETC Korea`, `${i.title} | Used - HWACHEON ETC Korea`, `${atComma(i.title, 73)} | Used - HWACHEON ETC`), desc, [org, ldp, bcLD([['Used CNC Machines', `${BASE}en/`], [i.title, `${BASE}en/m-${i.id}.html`]])], i.imgs && i.imgs[0] ? i.imgs[0] + '?type=w860' : LOGO).replace('</head>', pairLinks(BASE, i.id, `m-${i.id}.html`) + '</head>').replace(KO_HOME, koPair(i.id))
    + `<div class="crumb"><a href="${BASE}en/">Used CNC Machines</a> › ${esc(i.type)}</div><h1>${esc(i.title)}</h1><p class="price">${priceLine(i)}</p>${contactBox('Inquiry: ' + i.title + ' (ID ' + i.id + ')')}<h2>Specifications</h2><table class="spec"><tbody><tr><th>Condition</th><td>Used</td></tr>${i.specs.map(([a, b]) => `<tr><th>${esc(a === 'Condition' ? 'Condition details' : a)}</th><td>${esc(b)}</td></tr>`).join('')}<tr><th>Stock ID</th><td>${esc(i.id)}</td></tr></tbody></table>${i.curated ? '' : '<p><small>Detailed English specifications will be sent on request.</small></p>'}${makerBox(i.id)}<h2>Photos</h2><div class="gal">${i.imgs.map((u, n) => `<img ${n ? 'loading="lazy" ' : 'fetchpriority="high" '}src="${esc(u)}?type=${n ? 'w640' : 'w860'}" alt="${esc(i.title)} photo ${n + 1}">`).join('')}</div><h2>How buying works</h2><ul class="why"><li>Ask for a live video call or recent running video of the machine.</li><li>We confirm specifications, accessories and the current condition in writing.</li><li>Loading support at site. Export quotation EXW or FOB Korean port (Busan / Incheon) on request.</li><li>Payment and shipping terms are agreed in a written proforma invoice.</li></ul>${similarBox(i)}` + sbar('Inquiry: ' + i.title + ' (ID ' + i.id + ')') + foot;
  await write(`m-${i.id}.html`, html);
}

// English detail pages for new Hwacheon parts (en/part-<id>.html). Data: data/export-parts-en.json (English title, description and fit,
// written only from the Korean product page). Only parts still listed in the store get a page. Price shown like the machine pages: KRW excl. VAT.
let xparts = []; try { xparts = JSON.parse(await fs.readFile(`${OUT}/data/export-parts-en.json`, 'utf8')).items || []; } catch { xparts = []; }
const rowById = new Map(rows.map(p => [p.id, p]));
// eBay listings by store product id, for parts whose export-parts-en.json entry has no ebay_url yet (listings the eBay routine added later).
let ebayAll = []; try { ebayAll = JSON.parse(await fs.readFile(`${OUT}/data/ebay-parts.json`, 'utf8')); } catch { ebayAll = []; }
// 2026-12-27: 상품번호(nid)가 비어 있던 eBay 글 2개를 부품 쪽에 잇는다(제목과 적용 기종으로 대조: 속도변환명판 HL460/HL580, 나사변환명판 HL460/HL580/HL720)
const EBAY_NID = { '800984502615': '9526498500', '800984510956': '11271790339' };
for (const e of ebayAll) { const m = String(e.url || '').match(/(\d{9,})/); if (!e.nid && m && EBAY_NID[m[1]]) e.nid = EBAY_NID[m[1]]; }
// 2026-12-27: 제목에 기종이 여러 개(HL460 / HL580 / HL720, HL380-HL720)면 첫 기종만 이름표로 붙이지 않는다
const ebayLabel = t => { t = String(t); const many = new Set(t.match(/\bHL\d{3}\b/g) || []).size > 1 || /\bHL\d{3}\s*-\s*(?:HL)?\d{3}\b/.test(t); return (t.match(many ? /\b(?:Old|New) Type\b/ : /\bHL\d{3}\b(?:\s+\d+")?|\b(?:Old|New) Type\b/) || [''])[0]; };
const ebayOf = id => ebayAll.filter(e => e.nid && String(e.nid) === String(id) && ebayLive(e.url, e)).map(e => ({ url: e.url, usd: e.usd, label: ebayLabel(e.title) })).sort((a, b) => a.label.localeCompare(b.label));
const usd = n => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); // 2026-12-27: US $1,349.99 처럼 천 단위 쉼표
const enParts = xparts.filter(x => rowById.has(x.id)).map(x => {
  const p = rowById.get(x.id); const e = enrich[x.id] || {};
  const imgs = (e.images && e.images.length ? e.images : (images[x.id] ? [images[x.id].replace(/\?type=.*$/, '')] : [])).slice(0, 10);
  return { ...x, name_ko: String(p.name || x.name_ko || '').replace(/\s*A\/S 부품 공작기계$/, ' A/S 부품').replace(/\s+공작기계$/, ''), price: p.price, exVat: p.price / 1.1, imgs };
});
// Question + three-sentence answer at the top of each part page (2026-12-20, playbook item 1). Data: data/part-qa.json (q_en, a_en written
// only from the Korean product page); the third sentence is the price shown on this page. Parts without an entry get a fit question.
let partQA = {}; try { partQA = JSON.parse(await fs.readFile(`${OUT}/data/part-qa.json`, 'utf8')).items || {}; } catch { partQA = {}; }
const qaEn = x => { const c = partQA[x.id]; const a3 = x.price >= 1000 ? `The price shown here ${priceSentence(x)} (in Korea, excl. VAT; shipping quoted separately).` : 'Email us for the price.';
  return c && c.q_en ? { q: c.q_en, a: `${c.a_en} ${a3}` } : { q: `Will the ${x.title_en.replace(/,? New A\/S Part$/i, '')} fit my machine?`, a: `It is a new Hwacheon A/S part for ${x.fits}. If you are not sure, email us a photo of the machine name plate and the old part. ${a3}` }; };
const qaBox = q => `<section class="qa" style="background:#f3f6fb;border:1px solid #dfe5f1;border-left:5px solid #002464;border-radius:12px;padding:14px 16px;margin:6px 0 18px" aria-label="Common question"><h2 style="font-size:19px;margin:0 0 8px">Q. ${esc(q.q)}</h2><p style="margin:0;line-height:1.7">${esc(q.a)}</p></section>`;
const catName = { lathe: 'Lathe Parts', milling: 'Milling Machine Parts', mct: 'Machining Center Parts' };
const partCard = x => `<article class="p">${x.imgs[0] ? `<img loading="lazy" src="${esc(x.imgs[0])}?type=m510" alt="${esc(x.title_en)}">` : ''}<div class="b"><h3>${esc(x.title_en)}</h3><div class="price">${x.price >= 1000 ? krwFrom(x) : 'Price on request'}</div><a class="btn" href="${BASE}en/part-${x.id}.html">Details</a></div></article>`;
// 함께 보면 좋은 상품(2026-12-31): 한국어 상품 페이지와 같은 짝(data/related.json, related-sync.mjs가 갱신). 지금 판매 중이고 영문 페이지가 있는 부품만, 3개까지. 없으면 칸을 만들지 않는다.
let relTo = {}; try { relTo = JSON.parse(await fs.readFile(`${OUT}/data/related.json`, 'utf8')).links || {}; } catch { relTo = {}; }
const enPartById = new Map(enParts.map(x => [String(x.id), x]));
const relatedBox = x => { const l = (relTo[x.id] || []).map(id => enPartById.get(String(id))).filter(o => o && o.id !== x.id).slice(0, 3); return l.length ? `<h2>Related parts</h2><div class="grid">${l.map(partCard).join('')}</div>` : ''; };
for (const x of enParts) {
  const priced = x.price >= 1000;
  const desc = descFirst(x.description_en, x.title_en); // 2026-12-27: 검색 설명이 제목을 한 번 더 적고 시작하던 것을 본문 첫 문장부터 시작하게 바꿈
  const ldp = { '@context': 'https://schema.org', '@type': 'Product', name: x.title_en, sku: x.id, ...(x.imgs.length ? { image: x.imgs } : {}), description: x.description_en, brand: { '@type': 'Brand', name: 'Hwacheon Machinery' }, itemCondition: 'https://schema.org/NewCondition', category: catName[x.category] || 'Machine Tool Parts',
    ...(priced ? { offers: { '@type': 'Offer', url: `${BASE}en/part-${x.id}.html`, priceCurrency: 'KRW', price: String(Math.round(x.exVat)), availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition', seller: { '@type': 'Organization', name: 'HWACHEON ETC' } } } : {}) };
  const qa = qaEn(x); const faq = { '@context': 'https://schema.org', '@type': 'FAQPage', url: `${BASE}en/part-${x.id}.html`, mainEntity: [{ '@type': 'Question', name: qa.q, acceptedAnswer: { '@type': 'Answer', text: qa.a } }] };
  const subj = `Parts inquiry: ${x.title_en} (ID ${x.id})`;
  // eBay links: ebay_url from export-parts-en.json; when it is missing, the listings in data/ebay-parts.json with the same store product id (2026-12-26).
  // A product can have one listing per model, so those buttons carry the model taken from the eBay title.
  const ebl = x.ebay_url ? (ebayLive(x.ebay_url, x) ? [{ url: x.ebay_url, usd: x.ebay_usd, label: '' }] : []) : ebayOf(x.id);
  // 아래 고정 줄의 eBay 버튼: 판매 글이 하나면 그 글로 바로, 여러 개(기종별)면 본문의 eBay 칸(#ebay)으로 내려보낸다
  const ebBar = !ebl.length ? null : ebl.length === 1 ? { url: ebl[0].url, note: (ebl[0].label ? ebl[0].label + ', ' : '') + (ebl[0].usd ? 'US $' + usd(ebl[0].usd) : 'ships worldwide') } : { url: '#ebay', jump: true, note: ebl.every(e => e.usd) ? 'from US $' + usd(Math.min(...ebl.map(e => Number(e.usd)))) : ebl.length + ' models' };
  const ebayBox = ebl.length ? `<p id="ebay">Also listed on our eBay store with checkout and tracked worldwide shipping: ${ebl.map(e => `<a class="btn alt" href="${esc(e.url)}" rel="noopener" target="_blank" data-ev="en_ebay_click">View on eBay${e.label ? ': ' + esc(e.label) : ''}${e.usd ? ' (US $' + usd(e.usd) + ')' : ''}</a>`).join(' ')}</p>` : '';
  const html = head(`en/part-${x.id}.html`, firstFit(100, `${x.title_en} | HWACHEON ETC Korea`, `${x.title_en} | HWACHEON ETC`, x.title_en), desc, [org, ldp, faq, bcLD([['HWACHEON ETC', `${BASE}en/`], ['Hwacheon Spare Parts', `${BASE}en/parts.html`], [x.title_en, `${BASE}en/part-${x.id}.html`]])], x.imgs[0] ? x.imgs[0] + '?type=w860' : LOGO).replace('</head>', pairLinks(BASE, x.id, `part-${x.id}.html`) + '</head>').replace(KO_HOME, koPair(x.id))
    + `<div class="crumb"><a href="${BASE}en/parts.html">Hwacheon Spare Parts</a> › ${esc(catName[x.category] || 'Parts')}</div><h1>${esc(x.title_en)}</h1>${qaBox(qa)}<p class="price">${priced ? `${krwFrom(x)}${x.price_unit_en ? ' ' + esc(x.price_unit_en) : ''} <small>(${optWord(x) ? `varies by ${optWord(x)}; ` : ''}price in Korea excl. VAT; international shipping quoted separately)</small>` : 'Price on request'}</p><p class="lead">${esc(x.description_en)}</p>`
    + `<div class="cta"><b>Order or ask about fit</b><br>Email us in English with your machine model, a photo of the machine name plate and a photo of the old part. We confirm fit and reply with a quotation including shipping to your country.<br><a class="btn" href="${mail(subj)}" data-ev="en_email_click">Email ${EMAIL}</a> <a class="btn alt" href="tel:${PHONE.replace(/-/g, '')}" data-ev="en_phone_click">Call ${PHONE}</a></div>${ebayBox}`
    + `<h2>Details</h2><table class="spec"><tbody><tr><th>Condition</th><td>New</td></tr><tr><th>Brand</th><td>Hwacheon Machinery replacement part</td></tr><tr><th>Fits</th><td>${esc(x.fits)}</td></tr><tr><th>Category</th><td>${esc(catName[x.category] || 'Parts')}</td></tr><tr><th>Part ID</th><td>${esc(x.id)}</td></tr><tr><th>Korean product page</th><td><a href="${BASE}p-${x.id}.html" hreflang="ko">${esc(x.name_ko)}</a></td></tr></tbody></table>`
    + (x.imgs.length ? `<h2>Photos</h2><div class="gal">${x.imgs.map((u, n) => `<img ${n ? 'loading="lazy" ' : 'fetchpriority="high" '}src="${esc(u)}?type=${n ? 'w640' : 'w860'}" alt="${esc(x.title_en)} photo ${n + 1}">`).join('')}</div>` : '')
    + `<p><small>Fit is as stated on our Korean product page. If you are not sure, send us photos before ordering.</small></p>${relatedBox(x)}` + sbar(subj, ebBar) + foot;
  await write(`part-${x.id}.html`, html);
}

// index
const groups = [...new Set([...groupOrder, ...items.map(i => i.type)])].filter(g => items.some(i => i.type === g));
// 2026-12-27: 첫 화면 제목·설명·머리글을 지금 재고에서 만든다. 전에는 '18 Machining Centers'처럼 전체 수가 머시닝센터 수로 읽혔고, 재고에 없는 보링기와 머시닝센터가 없는 브랜드가 적혀 있었다.
// 종류는 지금 있는 것만, 브랜드는 그 종류에 실제로 있는 것만(3개까지) 적고, 수량은 전체(장비와 설비)에 붙인다
const andList = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const stockOf = re => items.filter(i => re.test(i.type));
const brandsOf = l => { const s = [...new Set(l.map(i => i.brand).filter(Boolean))].sort(); return s.length && s.length <= 3 ? andList(s) + ' ' : ''; };
const stMC = stockOf(/Machining Center$/), stCL = stockOf(/^CNC Lathe$/), stVL = stockOf(/^Conventional Lathe$/), stML = stockOf(/Milling Machine$/), stBO = stockOf(/Boring Machine$/);
const kinds = [stMC.length ? `${brandsOf(stMC)}machining center${stMC.length > 1 ? 's' : ''}` : '', stCL.length ? `${brandsOf(stCL)}CNC lathe${stCL.length > 1 ? 's' : ''}` : '', stVL.length ? `conventional lathe${stVL.length > 1 ? 's' : ''}` : '', stML.length ? `milling machine${stML.length > 1 ? 's' : ''}` : '', stBO.length ? `boring machine${stBO.length > 1 ? 's' : ''}` : ''].filter(Boolean);
const kindsTitle = [stMC.length ? 'Machining Centers' : '', stCL.length || stVL.length ? 'Lathes' : '', stML.length ? 'Milling' : ''].filter(Boolean).join(', ') || 'Machine Tools';
const stockLine = kinds.length ? `: ${andList(kinds)}` : '';
const idxLD = { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: items.map((i, k) => ({ '@type': 'ListItem', position: k + 1, url: `${BASE}en/m-${i.id}.html`, name: i.title })) };
await write('index.html', head('en/', `Used CNC Machines from Korea for Export: ${kindsTitle} (${items.length} in stock) | HWACHEON ETC`, firstFit(160, `Used machine tools from Korea for export${stockLine}. ${items.length} in stock.`, `Used CNC machining centers, lathes and milling machines from Korea for export. ${items.length} machines in stock, plus new Hwacheon lathe and milling spare parts.`), [org, idxLD], items[0]?.imgs[0] ? items[0].imgs[0] + '?type=w860' : LOGO).replace('</head>', altLinks(BASE) + '</head>')
  + `<h1>Used CNC Machines from South Korea</h1><p class="lead">We are a used machine tool dealer in Asan, South Korea (near Pyeongtaek port, about 2 hours by road to Incheon port and about 4 hours to Busan port). ${items.length} used machines and shop equipment are in stock now${stockLine}. Prices below are in Korean won excluding VAT. Export quotations are available on request. We also supply new Hwacheon lathe and milling spare parts (<a href="#parts">see below</a>).</p>${contactBox('Used machine inquiry from hwacheonetc.com')}${enParts.length ? (() => { const pick = ['9042280329', '9042297715', '10042669038', '12534381308', '10298166956', '9211664237', '9526379586', '12771393953'].map(id => enParts.find(x => x.id === id)).filter(Boolean); const show = (pick.length >= 4 ? pick : enParts).slice(0, 8); return `<h2 id="parts">New Hwacheon Spare Parts (${enParts.length})</h2><p>We also sell new Hwacheon Machinery service parts for manual lathes (HL380, HL460, HL580, HL720, HL950) and knee milling machines, shipped worldwide. Prices are in Korean won excluding VAT; ask us for a shipping quotation.</p><div class="grid">${show.map(partCard).join('')}</div><p><a class="btn" href="${BASE}en/parts.html" data-ev="en_parts_click">See all ${enParts.length} spare parts</a></p>`; })() : `<div class="box"><b>Need Hwacheon lathe or milling spare parts?</b> Brake master cylinders, calipers, change gears, quill feed parts and more ship worldwide through our eBay store. <a class="btn" href="${BASE}en/parts.html" data-ev="en_parts_click">Browse spare parts</a></div>`}<h2>Why buy from us</h2><ul class="why"><li>Korean brand machines (Hwacheon, Doosan, Hyundai WIA) with FANUC controls, widely supported worldwide.</li><li>We are also a Hwacheon Machinery parts distributor, so spare parts for Hwacheon machines can be supplied after purchase.</li><li>Video inspection before you decide, loading support at site.</li><li>One contact person in English by email.</li></ul><h2 id="machines" style="font-size:22px;border-top:1px solid #dfe5ec;padding-top:22px">Used CNC Machines in Stock (${items.length})</h2>`
  + groups.map(g => `<h2 style="font-size:17px;margin-top:18px">${esc(plural(g))}</h2><div class="grid">${items.filter(i => i.type === g).sort((a, b) => b.price - a.price).map(card).join('')}</div>`).join('') + sbar('Used machine inquiry from hwacheonetc.com') + foot);

// spare parts sold on eBay (ships worldwide). data/ebay-parts.json is kept by the eBay weekly routine. Items whose Naver product is no longer listed are hidden.
let ebay = []; try { ebay = JSON.parse(await fs.readFile(`${OUT}/data/ebay-parts.json`, 'utf8')); } catch { ebay = []; }
const liveIds = new Set(rows.map(p => p.id));
const parts = ebay.filter(e => (!e.nid || liveIds.has(e.nid)) && ebayLive(e.url, e));
// img: 네이버 사진 대신 쓸 저장소 안 사진 경로(예: assets/parts/x.jpg)
const pimg = e => e.img ? BASE + e.img : e.nid && images[e.nid] ? images[e.nid].replace(/\?type=.*$/, '') : '';
const pcard = e => `<article class="p">${pimg(e) ? `<img loading="lazy" src="${esc(pimg(e))}${e.img ? '' : '?type=m510'}" alt="${esc(e.title)}">` : ''}<div class="b"><h3>${esc(e.title)}</h3><div class="price">${e.usd ? 'US $' + usd(e.usd) : 'See options'}</div><a class="btn" href="${esc(e.url)}" rel="noopener" target="_blank" data-ev="en_ebay_click">Buy on eBay</a></div></article>`;
if (parts.length || enParts.length) {
  const pl = { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: enParts.length ? enParts.map((x, k) => ({ '@type': 'ListItem', position: k + 1, url: `${BASE}en/part-${x.id}.html`, name: x.title_en })) : parts.map((e, k) => ({ '@type': 'ListItem', position: k + 1, url: e.url, name: e.title })) };
  await write('parts.html', head('en/parts.html', `Hwacheon Lathe & Milling Spare Parts (${enParts.length || parts.length}) - Ships Worldwide | HWACHEON ETC`, `Spare parts for Hwacheon (Whacheon, Webb) and Namsun manual lathes and knee milling machines: brake master cylinder, caliper, change gears, way wipers, quill feed parts. Worldwide shipping via eBay.`.slice(0, 160), [org, pl], ((u) => u ? u.replace(/\?type=.*$/, '') + '?type=w860' : LOGO)(enParts.find(x => x.imgs && x.imgs[0])?.imgs[0]))
    + `<h1>Hwacheon Lathe & Milling Machine Spare Parts</h1><p class="lead">We are a Hwacheon Machinery parts distributor in South Korea. Parts for Hwacheon manual lathes (HL380, HL460, HL580, HL720, also sold as Webb and Whacheon) and Hwacheon and Namsun knee milling machines. Our eBay store has ${parts.length} listings with secure checkout and tracked worldwide shipping. For parts not listed, send us a photo of the machine name plate and the old part.</p>${contactBox('Spare parts inquiry from hwacheonetc.com')}${enParts.length ? `<h2>Parts catalog (${enParts.length} new parts)</h2><p>Each part has a detail page with photos, fit and price in Korean won excl. VAT. Ask us for a shipping quotation.</p>` + ['lathe', 'milling', 'mct'].filter(c => enParts.some(x => x.category === c)).map(c => `<h3>${catName[c]}</h3><div class="grid">${enParts.filter(x => x.category === c).map(partCard).join('')}</div>`).join('') + '<h2>On our eBay store</h2>' : ''}<h2>Lathe parts</h2><div class="grid">${parts.filter(e => e.cat === 'lathe').map(pcard).join('')}</div><h2>Milling machine parts</h2><div class="grid">${parts.filter(e => e.cat !== 'lathe').map(pcard).join('')}</div><p><a class="btn" href="https://www.ebay.com/sch/i.html?_ssn=hwacheon_etc" rel="noopener" target="_blank" data-ev="en_ebay_store_click">See all items on eBay (seller hwacheon_etc)</a></p>` + sbar('Spare parts inquiry from hwacheonetc.com') + foot);
}

// contact
await write('contact.html', head('en/contact.html', 'Contact HWACHEON ETC | Used Machine Tool Exporter, South Korea', 'Contact HWACHEON ETC in Asan, South Korea for used CNC machines, export quotations and Hwacheon spare parts. Email mohoro@naver.com.', [org])
  + `<h1>Contact</h1><p class="lead">Send us the machines you are looking for, your country and destination port. We will reply with availability, photos or video, and a quotation.</p>${contactBox('Export inquiry from hwacheonetc.com')}<h2>Looking for a specific machine?</h2><div class="box">Tell us the type, size (X travel, chuck size), spindle (BT40 / BT50), control and budget. We search the Korean used machine market for you and send matching machines with photos and prices.</div><h2>Address</h2><div class="box">HWACHEON ETC (화천이티씨)<br>Bldg. 101, 167 Hyudae-gil, Baebang-eup, Asan-si, Chungcheongnam-do, Republic of Korea<br>Business registration no. 483-26-00262</div>` + sbar('Export inquiry from hwacheonetc.com') + foot);

// Southeast Asia landing pages (vi/id/th) from the same machine and parts lists
urls.push(...await buildSea({ items, parts, images, groupOrder, BASE, OUT, DATE, EMAIL, PHONE, OFFICE, esc, krw, css, GTAG, GSV, LOGO }));

// sitemap + indexnow
try {
  let sm = await fs.readFile(`${OUT}/sitemap.xml`, 'utf8');
  sm = sm.replace(/<url><loc>https:\/\/hwacheonetc\.com\/(?:en|vi|id|th)\/[^<]*<\/loc><lastmod>[^<]*<\/lastmod><\/url>\n?/g, '');
  const koUrls = [...sm.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1]);
  const rowsEn = await sitemapRows(OUT, urls, DATE, koUrls);
  sm = sm.replace('</urlset>', rowsEn.join('\n') + '\n</urlset>');
  await fs.writeFile(`${OUT}/sitemap.xml`, sm);
  const inu = JSON.parse(await fs.readFile(`${OUT}/indexnow-urls.json`, 'utf8')).filter(u => !/\/(en|vi|id|th)\//.test(u));
  await fs.writeFile(`${OUT}/indexnow-urls.json`, JSON.stringify([...inu, ...urls]));
} catch (e) { console.log('sitemap update skipped', e.message); }

// remove pages of sold machines
const keep = new Set(['index.html', 'contact.html', 'parts.html', ...items.map(i => `m-${i.id}.html`), ...enParts.map(x => `part-${x.id}.html`)]);
for (const f of await fs.readdir(`${OUT}/en`)) if (!keep.has(f)) await fs.unlink(`${OUT}/en/${f}`);
console.log(JSON.stringify({ en_parts: enParts.length, en_pages: items.length, curated: items.filter(i => i.curated).length, auto: items.filter(i => !i.curated).map(i => i.title) }));
