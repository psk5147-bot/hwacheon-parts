// 화천이티씨 부품 사이트 자동 갱신 스크립트
// 스마트스토어 판매중 상품 목록(챗봇 동기화 주소, 읽기 전용)을 읽어 동적 페이지와 구글 피드를 다시 만든다.
// 정적 가이드 페이지(guide*.html, faq.html, returns.html 등)는 건드리지 않는다.
import fs from 'node:fs/promises';
import { sizeImgs } from './img-size.mjs'; // 상품 사진 크기(자리 잡기)
import { altLinks, pairLinks, readSold } from './build-sea.mjs'; // hreflang ko/en/vi/id/th, 판매 대수
import { sitemapRows } from './lastmod.mjs'; // 사이트맵 날짜: 내용이 바뀐 페이지만

const SRC = 'https://chatbot-tawny-six-65.vercel.app/api/sync-products';
const BASE = 'https://hwacheonetc.com/';
const STORE = 'https://smartstore.naver.com/hwacheonetc';
const TEL = '화천이티씨 041-552-5147 / 모바일 010-5424-6147';
// 화면 표시용: 전화번호가 모바일에서 '010-' / '5424-6147'처럼 줄바꿈되지 않게 번호마다 nowrap(2026-12-21). 번호 자체는 그대로.
const TELH = TEL.replace(/(\d{2,3}-\d{3,4}-\d{4})/g, '<span class="nw">$1</span>');
const OUT = process.env.OUT_DIR || '.';
const kst = new Date(Date.now() + 9 * 3600 * 1000);
const DATE = kst.toISOString().slice(0, 10);

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const won = p => (p < 1000 ? '가격 문의' : p.toLocaleString('ko-KR') + '원');
// 2026-12-13 사장님 요청: 홈페이지 표시 가격은 부가세 별도가(스마트스토어 판매가 ÷ 1.1). 구조화 데이터·구글 피드는 실제 판매가 유지.
const exv = p => Math.round(p / 1.1 / 10) * 10;
const wonX = p => (p < 1000 ? '가격 문의' : exv(p).toLocaleString('ko-KR') + '원');
// 네이버 상품 데이터에 남은 HTML 엔티티(&#43; 등)를 글자로 되돌린다
// 2026-12-26: &divide; &sup2; &harr; 같은 이름 엔티티가 화면에 글자 그대로 보이던 것도 되돌린다
const NAMED_ENT = { divide: '÷', times: '×', sup2: '²', sup3: '³', harr: '↔', rarr: '→', larr: '←', uarr: '↑', darr: '↓', deg: '°', plusmn: '±', middot: '·', bull: '•', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', micro: 'µ', phi: 'φ', Phi: 'Φ', oslash: 'ø', Oslash: 'Ø', le: '≤', ge: '≥', ne: '≠', asymp: '≈', frac12: '½', frac14: '¼', frac34: '¾', reg: '®', copy: '©', trade: '™', check: '✓' };
const unent = s => String(s || '').replace(/&([A-Za-z]+[0-9]{0,2});/g, (m, n) => NAMED_ENT[n] || m).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const slug = s => s.replace(/[^\w가-힣]+/g, '-').replace(/^-|-$/g, '');
const norm = t => String(t).replace(/20\d\d-\d\d-\d\d/g, "D");
// 화면 표시용 표기 통일(네이버 상품명은 그대로 두고 사이트에서만 치환): 6인지 -> 6인치, 터릿 -> 터렛
// 2026-12-21: 에어프론 -> 에프론(선반 왕복대 앞판 apron 표기)
// 2026-12-26: '에프론(에어프론)'이 '에프론(에프론)'으로 겹쳐 보이던 것 정리, 자주 나오는 오타(역활·렌덤) 바로잡기
const disp = s => String(s || '').replace(/(\d)\s*인지/g, '$1인치').replace(/터릿/g, '터렛').replace(/에어프론/g, '에프론').replace(/에프론\s*\(\s*에프론\s*\)/g, '에프론').replace(/역활/g, '역할').replace(/렌덤/g, '랜덤').replace(/고무\s*파킹/g, '고무 패킹').replace(/카달로그/g, '카탈로그').replace(/렉크기어/g, '랙기어');
const LOGO = 'https://hwacheonetc.com/assets/logo.png';
const SOLD_CAT = 'https://smartstore.naver.com/hwacheonetc/category/340b8a1e62454c4a98f6245c6cd34671?cp=1';
const BLOG = 'https://blog.naver.com/hwacheonetc';
const BLOG_RSS = 'https://rss.blog.naver.com/hwacheonetc.xml';
const SNS = [['스마트스토어', 'https://smartstore.naver.com/hwacheonetc'], ['카카오톡 채널', 'https://pf.kakao.com/_QUIEX'], ['네이버 블로그', 'https://blog.naver.com/hwacheonetc'], ['인스타그램', 'https://www.instagram.com/hwacheonetc'], ['페이스북', 'https://www.facebook.com/hwacheonetc']];
const ADDR = '충남 아산시 배방읍 휴대길 167, 101동';
const MAP_N = 'https://map.naver.com/p/entry/place/1504839258';
const MAP_K = 'https://map.kakao.com/?q=' + encodeURIComponent('충남 아산시 배방읍 휴대길 167');
const snsLinks = SNS.map(([n, u]) => `<a href="${u}" rel="noopener">${n}</a>`).join(' · ');
const enIds = new Set(); try { for (const f of (await fs.readdir(`${process.env.OUT_DIR || '.'}/en`))) { const m = f.match(/^m-(\d+)\.html$/); if (m) enIds.add(m[1]); } } catch { /* 영문 페이지 없음 */ }
// 영문 부품 페이지(en/part-<id>.html)는 build-en.mjs가 이 목록에서 판매중인 것만 만든다.
const enPartIds = new Set(); try { for (const x of JSON.parse(await fs.readFile(`${process.env.OUT_DIR || '.'}/data/export-parts-en.json`, 'utf8')).items || []) enPartIds.add(x.id); } catch { /* 없음 */ }
const GTAG = `<script async src="https://www.googletagmanager.com/gtag/js?id=AW-10992718426"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','AW-10992718426');</script>`;
const BBAR = `<nav class="bbar" aria-label="빠른 문의"><a class="call" href="tel:0415525147" data-ev="phone_click">전화<small>041-552-5147</small></a><a class="sms" href="sms:01054246147">문자<small>사진 보내기</small></a><a class="kakao" href="https://pf.kakao.com/_QUIEX/chat" rel="noopener">카톡<small>상담</small></a></nav>`;
const CALLBAR = `${BBAR}<script>document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(!a)return;var h=a.getAttribute('href')||'';if(h.indexOf('tel:')===0){gtag('event','phone_click',{page:location.pathname});gtag('event','conversion',{send_to:'AW-10992718426/1mmXCO7t37wdENqk3vko',value:1.0,currency:'KRW'});}else if(h.indexOf('smartstore.naver.com')>-1){gtag('event','smartstore_click',{page:location.pathname});gtag('event','conversion',{send_to:'AW-10992718426/fInNCKmw4bwdENqk3vko',value:1.0,currency:'KRW'});}else if(h.indexOf('mailto:')===0){gtag('event','email_click',{page:location.pathname});}});</script>`;
const GSV = '<meta name="google-site-verification" content="L4pVIct_Rk1DVXRkInG2SBiTXcFb6CzTXBi_q62XwH4" />';
// 빙 웹마스터 도구 인증(2026-12-15): 빙에서 받은 msvalidate.01 코드(content 값)를 아래 따옴표 안에 넣으면 모든 페이지에 인증 메타가 들어간다. 비어 있으면 아무것도 넣지 않는다.
const BING_V = '';
const BINGM = BING_V ? `<meta name="msvalidate.01" content="${BING_V}" />` : '';
const FBV = '<meta name="facebook-domain-verification" content="9f94m3wpw87mx07rieeeg6ub8bg0ch" />';
// GA4 (2026-11-29 매출 성장 실험: 방문·유입경로·문자/카톡 클릭 측정). 속성 '화천이티씨 홈페이지 (hwacheonetc.com)', 측정 ID G-JWGMDG6QKZ
const GA4 = 'G-JWGMDG6QKZ';
const GA_EV = `<script>document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(!a)return;var h=a.getAttribute('href')||'';if(h.indexOf('sms:')===0){gtag('event','sms_click',{page:location.pathname});}else if(h.indexOf('pf.kakao.com')>-1){gtag('event','kakao_click',{page:location.pathname});}else if(h.indexOf('blog.naver.com')>-1||h.indexOf('instagram.com')>-1||h.indexOf('facebook.com')>-1){gtag('event','sns_click',{page:location.pathname,link:h});}});</script>`;
const addGA = t => (t.includes("gtag('config','AW-10992718426');") && !t.includes(GA4)) ? t.replace("gtag('config','AW-10992718426');", `gtag('config','AW-10992718426');gtag('config','${GA4}');`).replace('</body>', GA_EV + '</body>') : t;
// 상품 사진 크게 보기(라이트박스, 2026-12-14): 상품 페이지에 assets/lightbox.js를 붙인다
const LB = '<script src="assets/lightbox.js?v=20261227a" defer></script>';
const addLB = (f, t) => /^p-\d+\.html$/.test(f) && t.includes('class="gal"') ? t.replace(/<script src="assets\/lightbox\.js[^"]*" defer><\/script>/g, '').replace('</body>', LB + '</body>') : t;
const inject = (f, t) => nwTel(f, ldFix(f, addLB(f, addGA(inject0(f, t)))));
// 2026-12-27: 화면에 보이는 전화번호가 줄 끝에서 둘로 끊기지 않게 모두 <span class="nw">로 감싼다(휴대폰 폭에서 '041-552-' / '5147'로 나뉘던 것. .nw 는 style.css 에 있음).
// body 의 글자만 본다: head·script·style·태그 속성·아래 고정 버튼(.bbar)은 건드리지 않고, 이미 감싼 번호와 줄바꿈을 막아 둔 전화 링크는 그대로 둔다. 여러 번 돌려도 결과가 같다
const nwTel = (f, t) => { if (!f.endsWith('.html')) return t; const at = t.indexOf('<body'); if (at < 0) return t;
  return t.slice(0, at) + t.slice(at).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<textarea[\s\S]*?<\/textarea>|<nav class="bbar"[\s\S]*?<\/nav>|<span class="nw">[^<]*<\/span>|<a [^>]*white-space:nowrap[^>]*>[^<]*<\/a>|<[^>]+>|[^<]+/g,
    m => m[0] === '<' ? m : m.replace(/(^|[^\d-])(0\d{1,2}-\d{3,4}-\d{4})(?![\d-])/g, '$1<span class="nw">$2</span>')); };
// JSON-LD 검사(2026-12-21): 모든 .html의 ld+json을 JSON.parse로 확인한다. 깨진 블록은 값 안의 HTML 태그(<a href="..."> 등 따옴표가 섞인 것)를 빼고 다시 만들고,
// 그래도 안 되면 그 블록을 빼고 GitHub Actions 로그에 ::error 로 남긴다. 파싱되는 블록도 Answer 등 글자 값의 HTML 태그는 뺀다.
const LD_ERR = [];
const ldStripTags = v => typeof v === 'string' ? v.replace(/<[^>]+>/g, '') : Array.isArray(v) ? v.map(ldStripTags) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'url' || k === 'item' || k === '@id' ? x : ldStripTags(x)])) : v;
const ldFix = (f, t) => { if (!f.endsWith('.html')) return t;
  return t.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (all, js) => {
    let o; try { o = JSON.parse(js); } catch { try { o = JSON.parse(js.replace(/<[^>]*>/g, '')); console.log(`json-ld fixed: ${f}`); } catch (e) { LD_ERR.push(f); console.log(`::error file=${f}::JSON-LD 파싱 오류(블록 제외함): ${e.message}`); return ''; } }
    const n = JSON.stringify(ldStripTags(o)).replace(/</g, '\\u003c'); return n === js ? all : `<script type="application/ld+json">${n}</script>`; }); };
const inject0 = (f, t) => { if (!f.endsWith('.html')) return t; if (BINGM && !t.includes('msvalidate.01')) t = t.replace('</head>', BINGM + '</head>'); if (!t.includes('google-site-verification')) t = t.replace('</head>', GSV + '</head>'); if (!t.includes('facebook-domain-verification')) t = t.replace('</head>', FBV + '</head>'); t = t.replace(/href="style\.css(\?v=\w+)?"/g, 'href="style.css?v=20261231a"').replace(/<a class="callbar"[^>]*>[^<]*<\/a>/g, BBAR); return !t.includes('AW-10992718426') ? t.replace('</head>', GTAG + '</head>').replace('</body>', CALLBAR + '</body>') : t; };
const wr = async (f, t) => {
  t = inject(f, t);
  t = await sizeImgs(OUT, t); // 2026-12-31: 상품 사진 자리 잡기
  try { const old = await fs.readFile(`${OUT}/${f}`, "utf8"); if (norm(old) === norm(t)) return; } catch { /* 새 파일 */ }
  await fs.writeFile(`${OUT}/${f}`, t);
};

// ---------- 데이터 ----------
async function load() {
  const r = await fetch(SRC, { headers: { 'user-agent': 'hwacheon-parts-builder' } });
  if (!r.ok) throw new Error('목록 가져오기 실패 ' + r.status);
  const j = await r.json();
  const rows = String(j.products || '').split('\n')
    .map(s => s.replace(/^- /, '').split(' | ')).filter(a => a.length >= 3)
    .map(a => ({ name: a[0].trim(), price: parseInt(a[1].replace(/[^\d]/g, '')) || 0, url: a[2].trim() }));
  // 2026-12-26: 홈페이지 이름 고정(data/name-pin.json, 상품번호 → 이름). 네이버 상품명만 바꾼 상품은 홈페이지에서 전 이름을 그대로 쓴다.
  // 예: 네이버 상품진단이 회사 이름 '세일중공업'의 '세일'을 가격 낱말로 잡아 스토어 이름에서만 뺀 TIPL-4(13669117545). 표에 없는 상품은 전과 똑같다.
  let pin = {}; try { pin = JSON.parse(await fs.readFile(`${OUT}/data/name-pin.json`, 'utf8')); } catch { pin = {}; }
  for (const p of rows) { const id = (p.url.match(/products\/(\d+)/) || [])[1]; if (pin[id]) p.name = pin[id]; }
  return rows;
}

let images = {};
try { images = JSON.parse(await fs.readFile(`${OUT}/images.json`, 'utf8')); } catch { images = {}; }
let enrich = {};
try { for (const e of JSON.parse(await fs.readFile(`${OUT}/data/products.json`, 'utf8'))) enrich[e.id] = e; } catch { enrich = {}; }
// 사양표 보강(2026-12-19): rows = 스마트스토어 설명에 적힌 적용 기종 등, maker = 제조사 공개 자료 기준 사양(출처 포함)
let specExtra = {}; try { specExtra = JSON.parse(await fs.readFile(`${OUT}/data/spec-extra.json`, 'utf8')); } catch { specExtra = {}; }
// 2026-12-27: 가격이 몇 개 값인지 헷갈리는 상품(공구대 볼트)은 spec-extra.json 의 priceUnit 을 가격 옆·검색 설명·llms.txt 에 붙인다. 금액은 바꾸지 않는다.
const unitOf = id => String(specExtra[id]?.priceUnit || '');
// 2026-12-27: 스토어 글의 사실 오류·오해 소지만 홈페이지에서 바로잡아 내보낸다(data/text-fix.json: { 상품번호: [[찾을 말, 바꿀 말], …] }). data/products.json 원본은 스토어 글 그대로 둬서 fill-images.mjs 의 글 맞춤(hash)이 깨지지 않는다. 찾을 말이 글에 없으면 아무 일도 하지 않는다
let textFix = {}; try { textFix = JSON.parse(await fs.readFile(`${OUT}/data/text-fix.json`, 'utf8')); } catch { textFix = {}; }
for (const [id, l] of Object.entries(textFix)) { const e = enrich[id]; if (!e || !Array.isArray(l) || typeof e.text !== 'string') continue; for (const [a, b] of l) if (a && e.text.includes(a)) e.text = e.text.split(a).join(b); }
// 하프너트 조립 작업비: 스토어 글(하프너트 12534381308)에 적힌 값을 읽어 가이드 글에 쓴다. 글에서 못 찾으면 '유상'
const ASM_FEE = (() => { const m = unent(enrich['12534381308']?.text || '').match(/작업비\s*([\d,]+)원\s*\(부가세 별도/); return m ? `${m[1]}원, 부가세 별도` : '유상'; })();
// 설명 글 사이 안내 사진(2026-12-27): data/desc-photos.json { 상품: { photos: [{ after: 글의 문장, label, src: [사진 주소…] }], drop: [홈페이지 글에서 뺄 줄…] } }
// 스토어 상세는 '아래 사진 두 곳 지름을 재서…' 바로 뒤에 재는 곳 사진이 있는데 홈페이지는 글만 가져와서 사진이 없었다. 그 상품의 스토어 상세에 있는 사진만 같은 자리에 넣는다
let descPhotos = {}; try { descPhotos = JSON.parse(await fs.readFile(`${OUT}/data/desc-photos.json`, 'utf8')); } catch { descPhotos = {}; }
// 신품 부품 상세 맨 위 질문·답(2026-12-20, 플레이북 1번 질문형 글): data/part-qa.json. 없는 신품 부품은 상품명·가격으로 기본 질문·답을 만든다.
let partQA = {}; try { partQA = JSON.parse(await fs.readFile(`${OUT}/data/part-qa.json`, 'utf8')).items || {}; } catch { partQA = {}; }
let feedImgOverride = {}; try { feedImgOverride = JSON.parse(await fs.readFile(`${OUT}/data/feed-image-overrides.json`, 'utf8')); } catch { feedImgOverride = {}; } // 머천트센터 500x500 미만 대표이미지 대체

// 네이버 블로그 최신 글(공개 RSS, 읽기 전용). 못 받으면 지난번에 받아 둔 data/blog.json을 그대로 쓴다.
// 옵션(기종·규격·타입)에 따라 값이 달라지는 상품 목록. fill-images.mjs가 네이버 옵션을 읽어 갱신한다. { id: { by: '기종별', min, max, n } }
let optVar = {}; try { optVar = JSON.parse(await fs.readFile(`${OUT}/data/option-prices.json`, 'utf8')); } catch { optVar = {}; }
// 함께 보면 좋은 상품(2026-12-26): data/related.json {links: {상품: [연결 상품…]}, names: {상품: [짧은 이름, 한 줄 설명]}}. 스토어 상세의 '함께 보면 좋은 상품' 짝과 같다(related-sync.mjs로 갱신). 파일이 없으면 칸을 만들지 않는다.
let relTo = {}, relName = {}; try { const r = JSON.parse(await fs.readFile(`${OUT}/data/related.json`, 'utf8')); relTo = r.links || {}; relName = r.names || {}; } catch { relTo = {}; relName = {}; }
let blog = []; try { blog = JSON.parse(await fs.readFile(`${OUT}/data/blog.json`, 'utf8')); } catch { blog = []; }
try {
  const r = await fetch(BLOG_RSS, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; hwacheon-parts-builder)' } });
  if (!r.ok) throw new Error('status ' + r.status);
  const x = await r.text();
  const tag = (t, n) => { const m = t.match(new RegExp(`<${n}>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</${n}>`)); return m ? m[1] : ''; };
  const plain = t => unent(unent(t).replace(/<[^>]+>/g, ' ')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const got = [];
  for (const [, it] of x.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const raw = unent(tag(it, 'link')).trim();
    const no = (raw.match(/^https?:\/\/(?:m\.)?blog\.naver\.com\/hwacheonetc\/(\d{6,})/) || raw.match(/^https?:\/\/(?:m\.)?blog\.naver\.com\/PostView\.n(?:hn|aver)\?.*\bblogId=hwacheonetc\b.*\blogNo=(\d{6,})/) || [])[1];
    const title = plain(tag(it, 'title')).slice(0, 120);
    if (!no || !title) continue;
    const d = new Date(tag(it, 'pubDate').trim());
    got.push({ title, link: `${BLOG}/${no}`, date: isNaN(d) ? '' : new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10), text: plain(tag(it, 'description')).slice(0, 300) });
  }
  if (got.length) blog = got; else console.log('blog rss: no items');
} catch (e) { console.log('blog rss skipped:', e.message); }
// 상품명과 블로그 글을 모델명·부품명으로 맞춰 관련 글을 고른다
const BLOG_KW = [['브레이크', 2], ['마스터실린더', 2], ['캘리퍼', 2], ['방진구', 2], ['체인지기어', 2], ['공구대', 2], ['툴포스트', 2], ['명판', 2], ['안전커버', 2], ['칩커버', 2], ['하프너트', 2], ['리드스크류', 2], ['이송핸들', 2], ['클러치', 2], ['절삭유펌프', 2], ['쿨런트펌프', 2], ['작업등', 2], ['캠스위치', 2], ['오일스키머', 2], ['집진기', 2], ['칩버켓', 2], ['터치프로브', 2], ['디지털스케일', 2], ['콤프레샤', 2], ['에어드라이어', 2], ['파워바이스', 2], ['유압바이스', 2], ['탭핑기', 2], ['라우터', 2], ['보링기', 2], ['벤딩기', 2], ['토크렌치', 2], ['마이크로미터', 2], ['각인기', 2], ['컨베이어', 2], ['머시닝센터', 1], ['CNC선반', 1], ['범용선반', 1], ['범용밀링', 1], ['복합밀링', 1]];
const kwN = t => String(t).replace(/콘베이어|콘베어|컨베어/g, '컨베이어').replace(/컴프레서|콤프레셔|컴프레샤/g, '콤프레샤').replace(/머시닝센타/g, '머시닝센터').replace(/\s+/g, '');
const CODE_STOP = /^(BT|NT|HSK|SK|HP|KW|KVA|MM|CNC|RPM|AC|DC|PVS|M|V|A|R|T|L|X|Y|Z)\d+$/;
const codesOf = t => new Set((String(t).toUpperCase().match(/[A-Z]{1,6}-?\d{2,5}[A-Z]{0,3}/g) || []).map(c => c.replace(/-/g, '')).filter(c => c.length >= 4 && !CODE_STOP.test(c)));
const blogFor = name => {
  const nc = codesOf(name), nk = kwN(name);
  return blog.map(p => {
    const pc = codesOf(p.title + ' ' + p.text), pt = kwN(p.title), px = kwN(p.text);
    let sc = 0; for (const c of nc) if (pc.has(c)) sc += 3;
    for (const [k, w] of BLOG_KW) if (nk.includes(k)) sc += pt.includes(k) ? w : px.includes(k) ? w / 2 : 0;
    return { p, sc };
  }).filter(o => o.sc >= 2).sort((a, b) => b.sc - a.sc || (b.p.date > a.p.date ? 1 : -1)).slice(0, 3).map(o => o.p);
};
const blogLi = p => `<li><a href="${esc(p.link)}" rel="noopener">${esc(p.title)}</a>${p.date ? ` · ${p.date}` : ''}</li>`;

async function ensureImage(id, url) {
  if (images[id]) return;
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!r.ok) return;
    const h = await r.text();
    const m = (h.match(/property="og:image" content="([^"]+)"/) || [])[1];
    if (m) images[id] = m.replace(/\?type=.*$/, '?type=m510');
  } catch { /* 이미지 없이 진행 */ }
}

// 중고 묶음 나누기(중고 목록·판매종료 페이지 공통). 2026-12-26: 이름 맨 앞이 '○○바이스'인 상품(예: '밀링바이스 유압바이스 … 머시닝센터용')이
// '머시닝'이라는 글자 때문에 머시닝센터로 세어져 홈·FAQ에 '중고 머시닝센터 4대'로 나오던 문제를 고쳤다(실제 3대). 탁상드릴은 가공기 묶음으로.
const usedGroupName = (n, dflt = '설비·부대장비') => (/^(중고\s*)?(BT\d+\s*공구|[가-힣A-Za-z]*바이스|TAKEDA|DAFEI|SMC|제일\s*DSP)/.test(n) || /툴홀더|BV-\d|토크렌치|Fluke|얼라인먼트|마이크로미터|미쓰토요|면취기/.test(n) || (/바이스/.test(n) && !/범용밀링|복합밀링|수직밀링|베드밀링|CNC밀링|밀링머신|SIMPLEX|선반|머시닝|MCT|MYNX|VESTA|SIRIUS|HMT|NSM|DNM/.test(n))) ? '공구·바이스·측정기' : /콤프레|컴프레|트랜스|KVA|집진기|드라이어/.test(n) ? '설비·부대장비'
  : /머시닝|MCT|MYNX|Mynx|VESTA|SIRIUS|VM\d|ECOMIL|UT360|REVO/.test(n) ? '머시닝센터' : /선반|CUTEX/.test(n) ? '선반'
  : /밀링|HMT|KMB|SIMPLEX|라우터|보링|탭핑|톱기계|밴드쏘|밴스쏘|벤딩|파이프절단|탁상드릴|드릴프레스|보루방|레디알/.test(n) ? '밀링·보링·기타 가공기' : dflt;

function classify(rows) {
  const items = rows.map(p => {
    const id = (p.url.match(/products\/(\d+)/) || [])[1];
    const lathe = /범용선반|선반/.test(p.name) && /화천/.test(p.name) && !/CNC\s*선반/.test(p.name); // 2026-12-27: CNC선반용 부품(조작판 키스티커 등)은 범용선반 부품 목록이 아니라 주변기기로
    const mill = /범용밀링/.test(p.name) && /화천/.test(p.name);
    // 중고 여부: 상품명 규칙 + 상세 데이터(condition=used). 화천 선반·밀링 부품(중고 모터 등)은 부품 페이지에 둔다.
    const used = (/\[중고\]|년식|중고|일괄판매|일괄매각/.test(p.name) && !/신품|미개봉/.test(p.name)) || (!lathe && !mill && enrich[id]?.condition === 'used');
    const title = disp(p.name.replace(/\s*A\/S 부품 공작기계$/, ' A/S 부품').replace(/\s+공작기계$/, '').replace(/^\[중고\]\s*/, '').trim());
    // 2026-12-27: 화천 선반·밀링 부품 목록에 두는 중고 부품(중고 모터 등)은 상품명 끝에 (중고)를 붙여 신품과 구분한다
    const usedPart = (lathe || mill) && !used && enrich[id]?.condition === 'used' && !/중고/.test(title);
    return { id, name: p.name, title: usedPart ? title + ' (중고)' : title, price: p.price, url: p.url, used, lathe, mill };
  });
  const lg = n => /안전커버|척커버/.test(n) ? '안전·절삭유·기타' : /브레이크|마스터실린더/.test(n) ? '브레이크·마스터실린더' : /방진구/.test(n) ? '방진구' : /체인지기어/.test(n) ? '체인지기어'
    : /공구대|툴포스트/.test(n) ? '공구대(툴포스트)' : /명판/.test(n) ? '명판' : /와이퍼/.test(n) ? '안전·절삭유·기타' : /기어|하프너트|스크류|리드|레버|심압대|척|왕복대/.test(n) ? '기어·이송·변속 부품' : '안전·절삭유·기타';
  const mg = n => /브레이크/.test(n) ? '브레이크' : /안전커버|칩커버/.test(n) ? '안전·윤활·전기·기타' : /풀리/.test(n) ? '헤드·퀼·풀리' : /모터\s*기어/.test(n) ? '기어·이송 부품' : /모터/.test(n) ? '모터' : /헤드|퀼|스핀들|풀리|판스프링|베어링/.test(n) ? '헤드·퀼·풀리'
    : /핸들|레버|쉬프터|리미트/.test(n) ? '핸들·레버·변속' : /기어|볼스크류|클러치/.test(n) ? '기어·이송 부품' : '안전·윤활·전기·기타';
  const latheItems = items.filter(i => !i.used && i.lathe && !/밀링/.test(i.name.replace(/범용선반 밀링/, ''))).map(i => ({ ...i, group: lg(i.name) }));
  const both = items.filter(i => !i.used && /범용선반 밀링/.test(i.name)).map(i => ({ ...i, group: '안전·절삭유·기타' }));
  const millItems = items.filter(i => !i.used && i.mill).map(i => ({ ...i, group: mg(i.name) }));
  const usedItems = [...new Map(items.filter(i => i.used).map(i => [i.id, i])).values()].map(i => ({
    ...i, group: usedGroupName(i.name) }));
  const usedIds = new Set(usedItems.map(i => i.id));
  const catIds = new Set([...latheItems, ...both, ...millItems].map(i => i.id));
  const accItems = items.filter(i => !usedIds.has(i.id) && !catIds.has(i.id) && !i.used).map(i => ({
    ...i, group: /절삭유|오일스키머|미스트|집진|YHB|믹스트론|기포/.test(i.name) ? '절삭유 관리·집진' : /칩|컨베이어|콘베이어/.test(i.name) ? '칩 처리'
      : /터치프로브|마이크로미터|디지털스케일|툴홀더|MPG|조그핸들|면취|바이스|척|조작판|키스티커/.test(i.name) ? '측정·공구·조작'
      : /콤프레샤|수분제거|이세퍼레이터|판넬쿨러/.test(i.name) ? '공압·전장 설비' : '신품 기계·기타' }));
  return { items, latheItems, both, millItems, usedItems, accItems };
}

// ---------- 템플릿 ----------
const orgLD = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: '화천이티씨', alternateName: '화천기계 부품 화천이티씨',
  description: '화천기계 범용선반·범용밀링 A/S 부품 판매, 중고 공작기계 매입·판매, 공작기계 수리', url: BASE, telephone: '+82-41-552-5147',
  address: { '@type': 'PostalAddress', streetAddress: '휴대길 167, 101동', addressLocality: '아산시 배방읍', addressRegion: '충청남도', addressCountry: 'KR' }, sameAs: SNS.map(s => s[1]), areaServed: 'KR', logo: LOGO, image: LOGO, email: 'mohoro@naver.com', foundingDate: '2017-01-05', priceRange: '₩₩', hasMap: 'https://map.naver.com/p/entry/place/1504839258', knowsAbout: ['화천기계 범용선반 부품', '화천기계 범용밀링 부품', '중고 머시닝센터', '중고 CNC선반', '중고 공작기계 매입'],
  openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '00:00', closes: '23:59' }],
  contactPoint: [{ '@type': 'ContactPoint', telephone: '+82-41-552-5147', contactType: 'customer service', availableLanguage: ['Korean'], hoursAvailable: { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '00:00', closes: '23:59' } }, { '@type': 'ContactPoint', telephone: '+82-10-5424-6147', contactType: 'sales' }] };
const ld = o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
const nav = `<header class="top"><div class="in"><a class="brand" href="index.html"><img src="assets/logo_96.png" alt="화천이티씨 로고" width="34" height="34">화천이티씨</a><a class="lang" href="en/" hreflang="en" lang="en" aria-label="English site">EN</a><a class="tcall" href="tel:0415525147">전화 문의</a></div><nav aria-label="주요 메뉴"><div class="in"><a href="lathe-parts.html">범용선반 부품</a><a href="milling-parts.html">범용밀링 부품</a><a href="models.html">모델별 부품</a><a href="used-machines.html">중고기계</a><a href="accessories.html">주변기기</a><a href="sell-machines.html">매입 문의</a><a href="catalog.html">전체 상품</a><a href="guides.html">부품 가이드</a><a href="faq.html">자주 묻는 질문</a><a href="${BLOG}" rel="noopener">블로그</a></div></nav><script>(function(){var n=document.querySelector('header.top nav'),i=n&&n.querySelector('.in');if(!i)return;function u(){n.classList.toggle('end',i.scrollLeft+i.clientWidth>=i.scrollWidth-4)}i.addEventListener('scroll',u,{passive:true});addEventListener('resize',u);u()})();</script></header>`;
const foot = `<footer><div class="in"><b>화천이티씨</b> (화천기계 범용선반·밀링 정품 A/S 부품 / 중고 공작기계 매매·매입 / 주변기기 판매·공작기계 수리)<br>${TELH} (24시간 연중무휴 전화 상담) · mohoro@naver.com<br>대표 문형록 · 충남 아산시 배방읍 휴대길 167, 101동(아산매장) · <a href="index.html#visit">오시는 길</a> · 사업자등록번호 483-26-00262 · 통신판매업신고 제2025-충남아산-0595호<br>${snsLinks}<br><a href="faq.html">자주 묻는 질문</a> · <a href="returns.html">배송·반품 안내</a> · <a href="sell-machines.html">중고기계 매입 문의</a> · <a href="en/" hreflang="en">English (Used machines for export)</a> · <a href="vi/" hreflang="vi" lang="vi">Tiếng Việt</a> · <a href="id/" hreflang="id" lang="id">Bahasa Indonesia</a> · <a href="th/" hreflang="th" lang="th">ไทย</a> · 표시 가격은 부가세 별도이며(스마트스토어 판매가는 부가세 포함) 스마트스토어 목록을 매시간 반영합니다. 가격과 재고는 스마트스토어에서 최종 확인해 주세요.</div></footer>`;

const headExtra = (url, title, img, alt = '') => `<meta property="og:image" content="${esc(img || LOGO)}"><meta property="og:site_name" content="화천이티씨"><meta property="og:locale" content="ko_KR"><meta name="twitter:card" content="summary_large_image"><link rel="icon" type="image/png" href="assets/favicon.png"><link rel="apple-touch-icon" href="assets/apple-touch-icon.png">${alt}`;
// enHref: 영문 짝 페이지가 있는 상품은 상단 EN 버튼이 같은 상품의 영문 페이지로 간다(hreflang 짝과 같은 조건). 없으면 영문 첫 화면(en/).
// cta: 페이지 맨 아래 안내 상자의 [제목, 본문]. 넘기지 않으면 부품 문의용 기본 문구(2026-12-26: 중고 장비·매입 페이지에 부품 문구가 나오던 것 정리)
const CTA_PART = ['필요한 부품이 목록에 없거나 모델이 헷갈리세요?', '기계 명판(모델명·호기)과 필요한 부품 사진을 보내 주시면 확인해 안내드립니다.'];
const CTA_MACHINE = ['이 장비가 궁금하세요?', '상태와 보관 장소, 방문 확인과 운송 방법을 전화로 바로 안내드립니다. 찾는 기종이 따로 있으면 말씀해 주세요.'];
const CTA_USED_LIST = ['찾는 장비가 목록에 없으세요?', '원하는 기종과 연식을 알려 주시면 같은 기종이나 비슷한 장비를 찾아 안내드립니다.'];
const CTA_SELL = ['팔 장비가 있으세요?', '명판 사진과 전체 사진, 소재지를 문자로 보내 주시면 매입가를 안내드립니다.'];
// 공유 사진(2027-01-02): 사진을 따로 정하지 않은 쪽(목록·모델·안내 글)은 본문 첫 상품 사진, 안내 글에 사진이 없으면 본문에서 처음 소개한 상품의 사진. 없으면 로고.
const shareImg = (path, body) => {
  const m = body.match(/<img[^>]*\ssrc="(https:\/\/shop-phinf\.pstatic\.net\/[^"?]+)/); if (m) return m[1] + '?type=w860';
  if (/^guide/.test(path)) for (const x of body.matchAll(/p-(\d+)\.html/g)) { const u = enrich[x[1]]?.images?.[0] || images[x[1]]; if (u) return u.replace(/\?type=.*$/, '') + '?type=w860'; }
  const re = { 'guide-brake.html': /선반.*브레이[크키].*(?:마스터|실린더)/, 'guide-lathe-tips.html': /선반.*(?:공구대|척커버)/, 'guide-milling-tips.html': /범용밀링/, 'guide-safety-cover.html': /선반.*(?:안전커버|척커버)/, 'guide-steady-rest.html': /방진구/, 'guide-thread-parts.html': /선반.*(?:체인지|기어)/, 'guide.html': /범용선반/, 'guides.html': /범용선반/, 'sell-machines.html': /^(?!.*(?:툴홀더|공구 )).*(?:VM70|VM650|Mynx|수직머시닝)/i }[path];
  const hit = re && (path === 'sell-machines.html' ? usedItems : [...latheAll, ...millAll, ...accItems]).find(i => re.test(i.name) && (enrich[i.id]?.images?.[0] || images[i.id]));
  if (hit) return (enrich[hit.id]?.images?.[0] || images[hit.id]).replace(/\?type=.*$/, '') + '?type=w860';
  return '';
};
function page({ path, title, desc, h1, body, extraLD = [], crumbs = [], img = '', alt = '', enHref = '', cta = CTA_PART }) {
  const url = BASE + path; img = img || shareImg(path, body);
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '화천이티씨', item: BASE }, ...crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 2, name: c[0], item: BASE + c[1] }))] };
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}">${headExtra(url, title, img, alt)}<link rel="stylesheet" href="style.css">${ld(orgLD)}${ld(bc)}${extraLD.map(ld).join('')}</head><body>${enHref ? nav.replace('<a class="lang" href="en/"', `<a class="lang" href="${enHref}"`) : nav}<main><div class="crumb">${['<a href="index.html">화천이티씨</a>', ...crumbs.map(c => esc(c[0]))].join(' › ')}</div><h1>${esc(h1)}</h1>${body}<div class="cta"><b>${cta[0]}</b><br>${cta[1]}<br><b>${TELH}</b> · <a href="${STORE}">스마트스토어에서 문의</a></div></main>${foot}</body></html>`;
}
// 옵션에 따라 값이 달라지는 상품은 스토어 기본가(가장 싼 옵션) 뒤에 '부터 (기종별 상이)'를 붙인다. 금액은 바꾸지 않는다.
// 기본가보다 싼 옵션이 있는 상품(min<0)은 '부터' 없이 '(모델별 상이)'만 붙인다.
const priceText = i => { const v = optVar[i.id]; if (!v || i.price < 1000) return wonX(i.price); return `${wonX(i.price)}${v.min < 0 ? '' : '부터'} (${v.by} 상이)`; };
const priceShort = i => priceText(i).replace(/ \((.+)\)$/, ''); // 좁은 자리: '590,000원부터'
const priceFlat = i => priceText(i).replace(/ \((.+)\)$/, ', $1'); // 괄호 안: '590,000원부터, 기종별 상이'
const optNote = i => { const m = priceText(i).match(/ \((.+)\)$/); return m ? m[1] + ' · ' : ''; }; // 작은 글씨: '기종별 상이 · '
const locLine = (i, tg = 'div') => { if (!i.used) return ''; const pl = placeOf(enrich[i.id]?.text); return `<${tg} class="loc">소재지 ${esc(pl || '문의')}</${tg}>`; };
const card = i => `<article class="p" id="p${i.id}">${images[i.id] ? `<img loading="lazy" src="${esc(images[i.id])}" alt="${esc(i.title)}" width="510" height="510">` : ''}<div class="b"><h3>${esc(i.title)}</h3><div class="price">${priceShort(i)}${i.price >= 1000 ? ` <small class="vat">${optNote(i)}부가세 별도</small>` : ''}</div>${locLine(i)}<a class="btn" href="p-${i.id}.html">상세 보기</a> <a class="btn alt" href="${esc(i.url)}" rel="noopener">스마트스토어에서 보기</a></div></article>`;
// 목록 구조화 데이터의 상품 주소(Product.url)는 자체 상품 페이지(p-<id>.html)가 있으면 홈페이지 주소, 없으면 스토어 주소(2026-12-26). offers.url(실제 판매처)은 스토어 그대로.
const itemLD = list => ({ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: list.map((i, k) => ({ '@type': 'ListItem', position: k + 1, item: { '@type': 'Product', name: i.title, ...(images[i.id] ? { image: images[i.id] } : {}), brand: { '@type': 'Brand', name: /화천/.test(i.name) ? '화천기계 호환' : '화천이티씨' }, url: pageIds.has(i.id) ? `${BASE}p-${i.id}.html` : i.url, offers: { '@type': 'Offer', priceCurrency: 'KRW', ...(i.price >= 1000 ? { price: String(i.price) } : {}), availability: 'https://schema.org/InStock', url: i.url, seller: { '@type': 'Organization', name: '화천이티씨' } } } })) });
function grouped(list, order) {
  const by = {}; list.forEach(i => (by[i.group] = by[i.group] || []).push(i));
  const keys = Object.keys(by).sort((a, b) => (order.indexOf(a) < 0 ? 99 : order.indexOf(a)) - (order.indexOf(b) < 0 ? 99 : order.indexOf(b)));
  return keys.map(k => `<h2 id="${slug(k)}">${esc(k)} (${by[k].length}종)</h2><div class="grid">${by[k].sort((a, b) => a.price - b.price).map(card).join('')}</div>`).join('');
}
// 소재지: '소재지' 뒤의 값, 또는 '■ 위치' 제목·'위치:' 뒤의 값만 쓴다. 조사로 시작하는 값(예: '위치를 안내해 드립니다')은 건너뛴다.
const PLACE_RE = /(?:장비 소재지|소재지)[ \t]*[:：]?\s*([^\n]{2,40})|(?:■\s*위치[ \t]*\n|위치\s*[:：])\s*([^\n]{2,40})/g;
// 2026-12-26: 스토어 새 상자('■ 소재지' 아래 줄이 다시 '소재지 업체 직송…')를 가져오면 값이 '소재지 …'로 시작해 '소재지 소재지'로 겹치던 것을 막음
const placeRaw = t => { for (const m of unent(t).matchAll(PLACE_RE)) { const v = (m[1] || m[2]).trim().replace(/^소재지[ \t]*[:：]?[ \t]*(?=\S)/, ''); if (/^[가-힣]/.test(v) && !/^(를|을|은|는|이|가|에|의|와|과|및|하|참고|명판|확인|문의)/.test(v)) return v; } };
// 소재지 표기 통일(2026-12-13, 12-15: 첫 문장까지만 봄 — '…현장 보관 중입니다. 아산매장 입고 전…'이 아산매장으로 잡히던 문제): 아산매장 / 천안 성환매장 / 업체 현장 보관(지역) / 그 밖의 지역은 적힌 그대로
const placeLabel = v => { if (!v) return ''; v = v.split(/\s[\/·|]\s|,|，|[.。]\s/)[0].replace(/\([^)]*(?:협의|확인|가능|문의|필요|방문)[^)]*\)/g, '').replace(/\s+/g, ' ').replace(/[.。]+$/, '').replace(/(?:\s*보관\s*|\s+)중(?:입니다|이에요)?$|\s*입니다$/, m => /보관/.test(m) ? ' 보관' : '').trim();
  if (/성환/.test(v)) return '천안 성환매장';
  if (/아산\s*매장|배방\s*매장/.test(v)) return '아산매장 (충남 아산시 배방읍)';
  if (/판매자\s*보관|소재\s*업체/.test(v)) v = v.replace(/\(?\s*판매자\s*보관\s*\)?|\s*소재\s*업체.*$/g, '').trim() + ' 업체 현장';
  if (/현장/.test(v)) { const r = v.replace(/\(?\s*(?:업체\s*)?현장(?:\s*보관)?\s*\)?/g, '').replace(/[()]/g, '').trim(); return `업체 현장 보관${r ? ` (${r})` : ''}`; }
  return v.replace(/\s*\(\s*\)/g, '').replace(/\s*\([^)]*$/, '').slice(0, 30); };
const placeOf = t => { const v = placeRaw(t); if (v) return placeLabel(v); const m = unent(t).match(/당사\s*(아산|성환)\s*매장에\s*(?:입고|보관)/); return m ? placeLabel(m[1] + '매장') : undefined; };
// 인도 조건(중고 장비): 상세 설명에 적힌 조건을 한 줄로
// 2026-12-26: '상차도'라는 말 없이 '상차 조건(방법)… 협의'라고만 적힌 글은 상차도로 단정하지 않고 협의로 적음
// 2026-12-27: 글에 '무료배송'이라 적혀 있고 상차·착불·화물 얘기가 없는 중고 소품은 '착불 배송'이 아니라 글대로 '(택배) 무료배송'으로 적는다(스토어 배송 설정도 무료 택배: 10187118730, 13803631322)
const deliveryOf = t => { t = unent(t); if (/무료\s*배송/.test(t) && !/상차|착불|화물/.test(t)) return /택배\s*무료\s*배송/.test(t) ? '택배 무료배송' : '무료배송';
  // 2026-12-27(2): 글에 '택배 발송 (택배비 30,000원)'처럼 택배비를 받고 보낸다고 적힌 상품은 그 말대로 적는다. 상차·착불·화물 얘기가 없을 때만(헤드모터 13719624173, 13719628705)
  // 2026-12-27(3): '택배 발송 (택배비 1개당 30,000원)'처럼 '1개당'이 붙은 말도 그대로 읽는다(모터 3개가 1개마다 30,000원으로 바뀜)
  { const m = t.match(/택배\s*발송\s*\(\s*택배비\s*((?:1\s*개\s*당|개\s*당|1\s*개\s*마다)\s*)?([\d,]+)\s*원\s*\)/); if (m && !/상차|착불|화물/.test(t)) return `택배 발송 (택배비 ${m[1] ? m[1].replace(/\s+/g, '') + ' ' : ''}${m[2]}원)`; }
  // 2026-12-27(4): 글에 '택배 또는 방문 수령'이라고 적힌 상품은 '착불 배송'으로 바꾸지 않고 글대로 적는다. 운송비를 누가 내는지는 글에 없어서 적지 않는다(RotAlign 13628584143). 상차·착불·화물 얘기가 없을 때만
  { const m = t.match(/택배\s*(?:또는|혹은|이나|나)\s*방문\s*수령([^\n]{0,12}문의)?/); if (m && !/상차|착불|화물/.test(t)) return `택배 또는 방문 수령${m[1] ? ' (문의)' : ''}`; }
  return /상차/.test(t) ? (!/상차도/.test(t) && /상차\s*(?:조건|방법)[^.\n]{0,40}협의/.test(t) ? '상차·운송 방법 협의 (운송비 구매자 부담)' : '상차도 (판매자가 상차 지원, 운송비 구매자 부담)') : /착불|택배/.test(t) ? '착불 배송 (운송비 구매자 부담)' : /운송비는?\s*구매자/.test(t) ? '운송 방법 협의 (운송비 구매자 부담)' : '착불 배송 또는 방문 상차도 (문의)'; };
// 2026-12-27(5): 신품은 '인도 조건' 칸을 만들지 않는데, 글에 '택배 발송 (택배비 1개당 30,000원)'처럼 택배비를 받고 보낸다고 적힌 신품만 중고와 같은 규칙 (2)(3)으로 읽어 글대로 적는다(신품 헤드모터 9128774058, 피드모터 13733918699). 그 말이 없는 신품은 전과 같이 칸이 없다
const deliveryOfNew = t => { const d = t ? deliveryOf(t) : ''; return /^택배 발송 \(택배비 /.test(d) ? d : ''; };
// 사양 표: 스마트스토어 사양 목록이 없으면 상세 설명의 '항목: 값' 줄을 쓴다
const SPEC_SKIP = /가격|판매가|금액|부가세|vat|문의|전화|톡톡|연락|카톡|소재지|위치|거래조건|판매조건|배송|운송|상차|결제|계좌|필독|안내|주의|참고/i;
const specsOf = e => { const base = (e.specs || []).map(([a, b]) => [unent(a).trim(), unent(b).trim()]);
  // 2026-12-26(2): 스토어 요약·소재지 상자를 가져오면서 생기는 줄 중 표에 맞지 않는 이름은 뺀다: '상품명/모델'(제목과 같은 말), '확인'·'적용 확인'과 '…주세요'로 끝나는 값(안내 문장), '추가옵션'(스토어 옵션 안내), '인도 조건'(표 위쪽에 이미 있음)
  const ok = ([a, b]) => a && b && !SPEC_SKIP.test(a) && !/^(?:확인|적용\s*확인|추가\s*옵션|인도\s*조건|상품명(?:\/모델)?)$/.test(a) && !/https?:|www\./i.test(b) && !/주세요|바랍니다/.test(b) && b.length <= 80;
  const kept = base.filter(ok); if (kept.length >= 2) return kept;
  const out = [], seen = new Set();
  for (const raw of unent(e.text).split('\n')) { const m = raw.trim().replace(/^(?:■|[-·•※])\s*/, '').match(/^([가-힣A-Za-z0-9()\/·.\s]{1,16}?)\s*[:：]\s*(.{1,80})$/); if (!m) continue; const kv = [m[1].trim(), m[2].trim()]; if (!ok(kv) || seen.has(kv[0])) continue; seen.add(kv[0]); out.push(kv); if (out.length >= 12) break; }
  // '■ 기본 정보' 아래에 항목과 값이 한 줄씩 번갈아 적힌 형식
  if (out.length < 2) { let sec = null; const secs = [];
    for (const raw of unent(e.text).split('\n')) { const l = raw.trim(); if (!l) continue; if (/^■/.test(l)) { sec = []; secs.push(sec); continue; } if (sec) sec.push(l); }
    for (const ls of secs) { if (ls.length < 2 || ls.length % 2) continue; const pr = []; for (let k = 0; k < ls.length; k += 2) pr.push([ls[k], ls[k + 1]]);
      if (pr.every(([a, b]) => a.length <= 12 && !/[.,:：]/.test(a) && b.length <= 80)) for (const kv of pr) if (ok(kv) && !seen.has(kv[0]) && out.length < 12) { seen.add(kv[0]); out.push(kv); } } }
  return out.length > kept.length ? out : kept; };
// 홈페이지에 올리지 않을 스마트스토어 상품 번호(스마트스토어에는 그대로 둠)
const HIDE_IDS = new Set(['13942944878']); // HL460 범용선반 460x1000 (2026-12-11 대표님 요청)
const uniq = a => [...new Map(a.map(i => [i.id, i])).values()];

// ---------- 빌드 ----------
const rows = (await load()).filter(r => !HIDE_IDS.has((r.url.match(/products\/(\d+)/) || [])[1]));
if (rows.length < 50) throw new Error('상품 수가 너무 적어 중단: ' + rows.length);
const { items, latheItems, both, millItems, usedItems, accItems } = classify(rows);
// 목록 대표 사진은 images.json이 기준(따로 고른 대표 사진이 있는 상품이 있어서). 사진을 바꿀 땐 fill-images.mjs가 images.json도 같이 바꾼다.
for (const i of items) { if (!images[i.id] && enrich[i.id]?.images?.length) images[i.id] = enrich[i.id].images[0] + '?type=m510'; else await ensureImage(i.id, i.url); }
await wr('images.json', JSON.stringify(images));
if (blog.length) await wr('data/blog.json', JSON.stringify(blog, null, 1));
// 사진·상세가 아직 안 들어간 상품 목록. 비어 있지 않으면 맥에서 node fill-images.mjs 실행 후 커밋·푸시하면 채워진다.
await wr('data/needs-fill.json', JSON.stringify(items.filter(i => !images[i.id] || !enrich[i.id] || enrich[i.id].partial || !enrich[i.id].images?.length).map(i => ({ id: i.id, name: i.name, missing: [!images[i.id] || !enrich[i.id]?.images?.length ? '사진' : '', !enrich[i.id] || enrich[i.id].partial ? '스토어 상세' : ''].filter(Boolean) })), null, 1));

const latheAll = uniq([...latheItems, ...both]), millAll = uniq([...millItems, ...both.map(i => ({ ...i, group: '안전·윤활·전기·기타' }))]);
const pageIds = new Set([...usedItems, ...latheAll, ...millAll, ...accItems].map(i => i.id).filter(Boolean)); // 자체 상품 페이지(p-<id>.html)를 만드는 상품(아래 itemsAll과 같은 범위)
const order = { lathe: ['브레이크·마스터실린더', '방진구', '체인지기어', '공구대(툴포스트)', '기어·이송·변속 부품', '명판', '안전·절삭유·기타'], mill: ['헤드·퀼·풀리', '모터', '핸들·레버·변속', '브레이크', '기어·이송 부품', '안전·윤활·전기·기타'] };
const bar = (list, ord = []) => `<div class="box">바로가기: ${[...new Set(list.map(i => i.group))].sort((a, b) => (ord.indexOf(a) < 0 ? 99 : ord.indexOf(a)) - (ord.indexOf(b) < 0 ? 99 : ord.indexOf(b))).map(g => `<a href="#${slug(g)}">${esc(g)}</a>`).join(' · ')}</div>`;

await wr('lathe-parts.html', page({ path: 'lathe-parts.html', title: '화천 범용선반 부품 | 브레이크 마스터실린더 방진구 체인지기어 공구대 - 화천이티씨',
  desc: `화천 범용선반(HL380·HL460·HL580·HL720·HL950) A/S 부품 ${latheAll.length}종. 브레이크 마스터실린더, 방진구, 체인지기어, 공구대, 명판, 기어·이송 부품 가격과 구매 링크.`,
  h1: '화천 범용선반 A/S 부품', crumbs: [['화천 범용선반 부품', 'lathe-parts.html']], extraLD: [itemLD(latheAll)],
  body: `<p class="lead">화천기계 범용선반(HL380, HL460, HL580, HL720, HL950 등)에 쓰는 A/S 부품입니다. 브레이크·마스터실린더, 방진구, 체인지기어, 공구대(툴포스트), 명판, 기어·이송 부품 ${latheAll.length}종을 판매합니다. 모델별로 찾으시려면 <a href="models.html">모델별 부품 안내</a>를 확인하세요.</p>${bar(latheAll, order.lathe)}${grouped(latheAll, order.lathe)}<div class="box">범용밀링 안전커버(아크릴 스핀들커버·칩커버)는 <a href="milling-parts.html">범용밀링 부품</a> 페이지에 있습니다. 안전커버 고르는 법은 <a href="guide-safety-cover.html">안전커버 가이드</a>를 참고하세요.</div>` }));

await wr('milling-parts.html', page({ path: 'milling-parts.html', title: '화천 범용밀링 부품 | 헤드 모터 퀼 이송핸들 브레이크 - 화천이티씨',
  desc: `화천 범용밀링 A/S 부품 ${millAll.length}종. 헤드, 퀼 자동이송, 모터, 풀리, 이송핸들, 브레이크, 기어 부품 가격과 구매 링크.`,
  h1: '화천 범용밀링 A/S 부품', crumbs: [['화천 범용밀링 부품', 'milling-parts.html']], extraLD: [itemLD(millAll)],
  body: `<p class="lead">화천기계 범용밀링에 쓰는 A/S 부품입니다. 헤드·퀼·풀리, 모터, 핸들·레버, 브레이크, 기어·이송 부품 ${millAll.length}종을 판매합니다.</p>${bar(millAll, order.mill)}${grouped(millAll, order.mill)}` }));

// 모델별
const models = ['HL380', 'HL460', 'HL580', 'HL720', 'HL950'];
const modelOf = n => { const m = n.match(/HL\s?(380|460|580|720|950)/g) || []; const s = n.match(/(\d{3})용/); const o = new Set(m.map(x => x.replace(/\s/, ''))); if (s && ['380', '460', '580', '720', '950'].includes(s[1])) o.add('HL' + s[1]); return [...o]; };
// 2026-12-27: 상품명에는 기종이 없지만 스토어 글에 HL580용이라고 적힌 부품(스핀들축 속도변환기어세트, 심압대 감속기어)
const MODEL_PIN = { '11957360883': ['HL580'], '12233418230': ['HL580'] };
const hlOf = i => [...new Set([...modelOf(i.name), ...(MODEL_PIN[i.id] || [])])];
// 2026-12-27: 상품명에 '모든선반 공용'이 없어도 스토어 글에 모든 기종 공용으로 적힌 부품(T너트 세트, 브레이크 패드, 브레이크 캘리퍼)
const COMMON_IDS = new Set(['13655582929', '9075218802', '9042297715']);
const common = latheAll.filter(i => /모든선반 공용/.test(i.name) || COMMON_IDS.has(i.id));
// 2026-12-27: 상품명을 줄이면서 맨 앞에 혼자 남는 '그외'는 뺀다(상품명 자체는 그대로). short·pr·shortName 공통
const short = i => i.title.replace(/화천기계|화천|범용선반|A\/S 부품|A\/S 교체부품/g, '').replace(/\s+/g, ' ').trim().replace(/^그외\s+/, '');
const rowsM = models.map(m => { const l = latheAll.filter(i => hlOf(i).includes(m)); return `<tr><th style="white-space:nowrap">${m}</th><td>${l.length ? l.map(i => `<a href="lathe-parts.html#p${i.id}">${esc(short(i))}</a> (${priceShort(i)})`).join('<br>') : '모델 지정 부품은 문의해 주세요'}</td></tr>`; }).join('');
await wr('models.html', page({ path: 'models.html', title: '화천 범용선반 모델별 부품 HL380 HL460 HL580 HL720 HL950 - 화천이티씨',
  desc: '화천 범용선반 HL380, HL460, HL580, HL720, HL950 모델별 A/S 부품 목록: 체인지기어, 방진구, 리드스크류, 안전커버 등.',
  h1: '화천 범용선반 모델별 부품 (HL380·​HL460·​HL580·​HL720·​HL950)', crumbs: [['모델별 부품', 'models.html']],
  body: `<p class="lead">상품명에 모델이 명시된 부품을 모델별로 모았습니다. 같은 부품이라도 호기·연식에 따라 규격이 다를 수 있으니, 주문 전에 기계 명판 사진을 보내 주시면 확인해 드립니다.</p><div class="box">모델별 상세 페이지: ${models.map(x => `<a href="model-${x.toLowerCase()}.html">${x}</a>`).join(' · ')} · <a href="guide.html">주문 가이드</a></div><table><thead><tr><th>모델</th><th>모델 지정 부품</th></tr></thead><tbody>${rowsM}</tbody></table><h2>모델에 관계없이 쓰는 공용 부품</h2><div class="grid">${common.map(card).join('')}</div>` }));
// 2026-12-22: 화천 HL-Series 공식 카달로그(2016-03) 기준 기종 제원. 리드스크류는 연식마다 달라 넣지 않음(사장님)
const hlSpec = {
  HL380: [['베드 위 스윙', '400mm'], ['센터 간 거리', '750mm'], ['주축 끝단', 'A2-5'], ['주축 관통경', '52mm'], ['주축 회전수', '45~1,800rpm (12단)'], ['주축 모터', '3.2kW'], ['바이트 홀더', '20 x 20mm'], ['설치 크기(길이 x 폭 x 높이)', '1,960 x 940 x 1,290mm'], ['기계 중량', '1,240kg']],
  HL460: [['베드 위 스윙', '460mm'], ['센터 간 거리', '1,000 / 1,500mm'], ['주축 끝단', 'A1-6 또는 D1-6'], ['주축 관통경', '52mm'], ['주축 회전수', '32~1,800rpm (12단)'], ['주축 모터', '5.5kW'], ['바이트 홀더', '25 x 25mm'], ['설치 크기(길이 x 폭 x 높이)', '2,530 / 3,020 x 940 x 1,358mm'], ['기계 중량', '2,004 / 2,270kg']],
  HL580: [['베드 위 스윙', '580mm'], ['센터 간 거리', '1,500 / 2,000mm'], ['주축 끝단', 'A1-8 또는 D1-8'], ['주축 관통경', '77mm'], ['주축 회전수', '28~1,350rpm (12단)'], ['주축 모터', '7.5kW'], ['바이트 홀더', '32 x 32mm'], ['설치 크기(길이 x 폭 x 높이)', '3,190 / 3,700 x 1,141 x 1,430mm'], ['기계 중량', '2,930 / 3,260kg']],
  HL720: [['베드 위 스윙', '720mm'], ['센터 간 거리', '2,000 / 3,000mm'], ['주축 끝단', 'A1-8 또는 D1-8'], ['주축 관통경', '77mm'], ['주축 회전수', '27~1,205rpm'], ['주축 모터', '11kW'], ['설치 크기(길이 x 폭 x 높이)', '3,730 / 4,730 x 1,544 x 1,467mm'], ['기계 중량', '3,500 / 4,620kg']],
  HL950: [['베드 위 스윙', '950mm'], ['센터 간 거리', '3,000 / 4,000 / 5,000 / 6,000mm'], ['주축 끝단', 'A2-11'], ['주축 관통경', '105mm'], ['주축 회전수', '17~850rpm'], ['주축 모터', '15kW'], ['설치 크기(길이 x 폭 x 높이)', '5,590 / 6,590 / 7,590 / 8,590 x 1,600 x 1,510mm'], ['기계 중량', '8,600 / 9,200 / 9,800 / 10,400kg']],
};
const hlSpecHtml = m => `<h2>화천 ${m} 선반 제원</h2><table class="spec"><tbody>${hlSpec[m].map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</tbody></table><p class="lead">화천기계 HL-Series 카탈로그(2016년 3월판) 기준입니다. 연식과 사양에 따라 다를 수 있으니 실제 규격은 기계 명판으로 확인해 주세요.</p>`;
for (const m of models) {
  const list = latheAll.filter(i => hlOf(i).includes(m));
  const others = models.filter(x => x !== m).map(x => `<a href="model-${x.toLowerCase()}.html">${x}</a>`).join(' · ');
  await wr(`model-${m.toLowerCase()}.html`, page({ path: `model-${m.toLowerCase()}.html`, title: `화천 범용선반 ${m} 부품 | ${list.length}종 - 화천이티씨`,
    desc: `화천기계 범용선반 ${m}용 A/S 부품 ${list.length}종과 모델 공용 부품. 가격과 스마트스토어 구매 링크. 문의 041-552-5147.`,
    h1: `화천 범용선반 ${m} 부품`, crumbs: [['모델별 부품', 'models.html'], [m, `model-${m.toLowerCase()}.html`]], extraLD: [itemLD(list.concat(common))],
    body: `<p class="lead">화천기계 범용선반 ${m}에 쓰는 A/S 부품입니다. 상품명이나 설명에 ${m}이 적힌 부품 ${list.length}종과, 모델에 관계없이 쓰는 공용 부품을 모았습니다. 호기·연식에 따라 규격이 다를 수 있어 주문 전에 기계 명판 사진을 보내 주시면 확인해 드립니다.</p><h2>${m} 지정 부품 (${list.length}종)</h2><div class="grid">${[...list].sort((a, b) => a.price - b.price).map(card).join('')}</div><h2>모델 공용 부품</h2><div class="grid">${common.map(card).join('')}</div>${hlSpecHtml(m)}<h2>다른 모델</h2><div class="box">${others} · <a href="lathe-parts.html">전체 범용선반 부품</a> · <a href="guide.html">주문 가이드</a></div>` }));
}

// 허브 페이지 제목·설명의 제조사·기종(2026-12-21): 고정 문구 대신 지금 판매 중인 목록에서 뽑는다(판매 끝난 기종이 남지 않게).
const MAKERS = [['두산', /두산|DOOSAN|Mynx|Lynx/i], ['화천', /화천|HWACHEON/i], ['현대위아', /위아|WIA/i], ['통일', /통일/], ['지오엠티', /지오엠티/], ['남선', /남선/], ['남북', /남북/], ['렉슨', /렉슨|REXXON/i], ['KOVA', /KOVA/], ['지우이엔지', /지우이엔지/], ['유지인트', /유지인트|UGINT/i], ['하스', /하스|HAAS/i], ['삼천리', /삼천리/], ['JTNA', /JTNA/i]];
const makerOf = i => (MAKERS.find(([, re]) => re.test(i.name)) || [])[0] || '';
const MODEL_STOP = /^(BT\d+|FANUC|CNC|MCT|ATC|MPG|\d+(?:\.\d+)?(?:kW|HP|rpm|mm|M|T)|\d+[xX×*]\d+)$/i;
const modelShort = i => { const sp = (modelOfItem(i) || '').replace(/\([^)]*\)/g, ' ').split(/\s+/).filter(w => /^[A-Za-z0-9][A-Za-z0-9.\-]*$/.test(w) && !MODEL_STOP.test(w));
  if (sp.length) return /\d/.test(sp[0]) || sp.length < 2 ? sp[0] : sp.slice(0, 2).join(' ');
  return (i.name.match(/[A-Za-z][A-Za-z0-9]*-?\d+[A-Za-z0-9]*(?:-\d+[A-Za-z0-9]*)?/g) || []).find(w => !MODEL_STOP.test(w)) || ''; };
const yearOf = i => E(i).year || (i.name.match(/((?:19|20)\d\d)년/) || [])[1] || '';
const makersIn = l => { const c = new Map(); for (const i of l) { const m = makerOf(i); if (m) c.set(m, (c.get(m) || 0) + 1); } return [...c].sort((a, b) => b[1] - a[1]).map(([m]) => m); };
// '두산 VM650·Mynx6500, 화천 CUTEX-160A' 형식(최대 n개 기종)
const mmText = (l, n = 5) => { const by = new Map(); for (const i of l) { const m = makerOf(i), md = modelShort(i); if (!md && !m) continue; const a = by.get(m) || []; if (md && !a.includes(md)) a.push(md); by.set(m, a); }
  let left = n; const out = []; for (const [m, a] of [...by].sort((x, y) => y[1].length - x[1].length)) { if (left <= 0) break; const t = a.slice(0, left); left -= Math.max(t.length, 1); out.push([m, t.join('·')].filter(Boolean).join(' ')); } return out.join(', '); };
// 메타 설명 길이 맞추기: 기종 목록을 줄여 max 이하로, 모자라면 꼬리말을 붙여 min 이상으로
const fitDesc = (mk, min = 80, max = 120) => { let d; for (let n = 6; n >= 0; n--) { d = mk(n); if (d.length <= max) break; } if (d.length < min) d = `${d} 충남 아산 화천이티씨, 24시간 전화 상담.`; return d.length > max ? d.slice(0, max - 1) + '…' : d; };
const MILL_TYPES = [['범용밀링', /범용밀링|HMT-/], ['복합밀링', /복합밀링|HMTH|NSM-T/], ['CNC밀링', /CNC\s*밀링|세미 CNC밀링|SIMPLEX/], ['라우터', /라우터/], ['보링기', /보링/], ['탭핑기', /탭핑/], ['톱기계', /톱기계|밴드쏘|밴스쏘/], ['벤딩기', /벤딩/], ['드릴', /드릴/]];
const typesIn = l => MILL_TYPES.filter(([, re]) => l.some(i => re.test(i.name))).map(([t]) => t);
// 2026-12-27: 문장에 넣을 가공기 종류. 지금 판매 중인 것만 앞에서 n개(범용·복합·CNC밀링은 '밀링' 하나로). 재고에 없는 종류(예: 보링기)는 들어가지 않는다
const millWords = (l, n = 3) => { const t = typesIn(l), out = t.some(x => /밀링/.test(x)) ? ['밀링'] : []; for (const x of t) if (!/밀링/.test(x) && out.length < n) out.push(x); return out; };

const usedGroupOf = n => usedGroupName(n, null);
const usedMk = g => makersIn(usedItems.filter(i => g ? i.group === g : /머시닝센터|선반|밀링/.test(i.group))).slice(0, 4).join('·');

// 중고기계
const byNewest = l => [...l].sort((a, b) => (b.id.length - a.id.length) || (b.id < a.id ? -1 : b.id > a.id ? 1 : 0));
// 사진이 아직 없는 새 상품은 '새로 들어온 장비' 맨 앞에 빈 카드로 나오지 않게 사진 있는 상품 뒤로 보낸다(사진이 채워지면 제자리).
const newestUsed = (l => [...l.filter(i => images[i.id]), ...l.filter(i => !images[i.id])])(byNewest(usedItems));
// 판매완료 대수(2026-12-21): data/sold-count.json {"count": 숫자, "date": "YYYY-MM-DD"}이 있으면 그 값을 10단위로 내려 'N대 이상'으로 쓴다.
// 이 파일은 맥에서 스마트스토어(커머스 API) 판매완료·품절 중고 장비 수를 세어 넣는다. 없으면 2026-11-27 집계값(품절 처리된 중고 장비 281건).
const sold = await readSold(OUT);
const SOLD_N = `${sold.n}대 이상`;
const SOLD_DATE = sold.date;
const SOLD_NOTE = `판매완료 대수는 ${SOLD_DATE}에 스마트스토어에서 판매완료(품절) 처리된 중고 장비 ${sold.count}건을 센 숫자입니다.`;
const trustBox = `<div class="trust"><div><b>${SOLD_N}</b><span>판매완료한 중고 장비</span></div><div><b>2017년~</b><span>공작기계 부품·중고기계 영업</span></div><div><b>${usedItems.length}건</b><span>지금 판매 중인 중고 장비·공구</span></div><div><b>24시간</b><span>연중무휴 전화 상담</span></div></div><p class="note">${SOLD_NOTE} 판매완료 장비 목록은 <a href="${SOLD_CAT}" rel="noopener">스마트스토어 판매완료 장비</a>에서 볼 수 있습니다. 같은 기종이나 비슷한 장비를 찾아 드립니다.</p>`;
// 2026-12-27: 제조사별 쪽(used-doosan·used-hwacheon·used-wia)으로 가는 링크가 어디에도 없어서 중고기계 목록 위쪽에 넣는다. 판매 중인 장비가 있는 제조사만
const BRAND_HUBS = [['두산', /두산|DOOSAN|Mynx|VM\d/i, 'doosan'], ['화천기계', /화천|HWACHEON|VESTA|SIRIUS|ECOMIL|CUTEX|HMT/i, 'hwacheon'], ['위아', /위아|WIA/i, 'wia']];
const brandLinks = (() => { const l = BRAND_HUBS.map(([bn, re, sl]) => [bn, sl, usedItems.filter(i => re.test(i.name)).length]).filter(x => x[2]); return l.length ? `<p class="lead">제조사별: ${l.map(([bn, sl, n]) => `<a href="used-${sl}.html">${bn} 중고 (${n})</a>`).join(' · ')}</p>` : ''; })();
await wr('used-machines.html', page({ path: 'used-machines.html', title: '중고 공작기계 중고 머시닝센터 중고선반 중고밀링 판매 | 화천이티씨',
  desc: `중고 머시닝센터${usedMk('머시닝센터') ? `(${usedMk('머시닝센터')})` : ''}, 중고 선반, 중고 밀링 등 장비·공구 ${usedItems.length}건 판매·매입. 연식·사양·가격과 스마트스토어 링크.`,
  h1: '중고 공작기계 판매·매입', cta: CTA_USED_LIST, crumbs: [['중고기계', 'used-machines.html']], extraLD: [itemLD(usedItems)], img: images[newestUsed[0]?.id] || '', alt: altLinks(BASE),
  body: `<p class="lead">${usedMk() ? usedMk() + ' 등 ' : ''}중고 머시닝센터와 중고 선반·밀링, 부대 설비를 판매하고 중고 공작기계 매입도 합니다(지금 장비·공구 ${usedItems.length}건, 매시간 자동 갱신). 매물은 한 대씩이라 판매 완료된 것은 목록에서 빠집니다. 중고기계는 착불배송 또는 직접 방문(상차도) 조건입니다.</p>${trustBox}${brandLinks}<h2 id="new">새로 들어온 장비</h2><div class="grid">${newestUsed.slice(0, 3).map(card).join('')}</div>${bar(usedItems, ['머시닝센터', '선반', '밀링·보링·기타 가공기', '설비·부대장비', '공구·바이스·측정기'])}${grouped(usedItems, ['머시닝센터', '선반', '밀링·보링·기타 가공기', '설비·부대장비', '공구·바이스·측정기'])}<h2>중고 공작기계 매입</h2><div class="box">사용 중이거나 유휴 상태인 중고 공작기계(머시닝센터, 선반, 밀링 등) 매입 문의를 받습니다. 기종, 연식, 현재 상태 사진을 보내 주세요.<br><b>${TELH}</b></div>` }));

// 주변기기
const accHas = re => accItems.some(i => re.test(i.name)); // 2026-12-27: 지금 파는 상품이 있을 때만 그 말을 쓴다(신품 집진기가 없는데 집진기를 판다고 나가던 것)
await wr('accessories.html', page({ path: 'accessories.html', title: `공작기계 주변기기 | 절삭유 관리 오일스키머${accHas(/집진/) ? ' 집진기' : ''} 칩버켓 터치프로브 - 화천이티씨`,
  desc: `공작기계 주변기기 ${accItems.length}종: 오일스키머, 절삭유 청소기,${accHas(/집진/) ? ' 미스트 집진기,' : ''} 칩버켓, 터치프로브, 디지털스케일, 컴프레서 수분제거장치.`,
  h1: '공작기계 주변기기', crumbs: [['주변기기', 'accessories.html']], extraLD: [itemLD(accItems)],
  body: `<p class="lead">공장에서 머시닝센터·선반과 함께 쓰는 주변기기입니다. 절삭유 관리(오일스키머·청소기·혼합기),${accHas(/집진/) ? ' 집진기,' : ''} 칩버켓·칩컨베이어, 측정·공구, 공압 설비를 판매합니다.</p>${grouped(accItems, ['절삭유 관리·집진', '칩 처리', '측정·공구·조작', '공압·전장 설비', '신품 기계·기타'])}` }));

// 홈
const findRe = re => items.find(i => re.test(i.name));
const pop = [/브레이크 마스터실린더 A\/S/, /절삭유펌프 쿨런트펌프 A\/S 부품 공작기계$/, /작업등/, /캠스위치/, /Z축 상하이송/, /속도변환명판/].map(findRe).filter(Boolean);
const partCount = uniq([...latheAll, ...millAll]).length;
// 부품 수 문구: 선반·밀링 페이지 수와 맞춘다(두 기계 공용 부품은 양쪽에 다 나오므로 합계에서는 한 번만 센다)
const partWords = `${partCount}종(범용선반 ${latheAll.length}종·범용밀링 ${millAll.length}종${both.length ? `, 두 기계 공용 ${both.length}종은 양쪽에 다 포함` : ''})`;
const PROOF = `2017년 개업 이후 중고 공작기계 ${SOLD_N}을 판매했습니다`;
const pr = id => { const x = items.find(i => i.id === id); return x ? `${esc(x.title.replace(/화천기계|화천|범용선반|A\/S 부품|A\/S 교체부품/g, '').replace(/\s+/g, ' ').trim().replace(/^그외\s+/, ''))}(${priceShort(x)})` : null; };
// AI 검색용 질문형 FAQ(2026-12-15): 손님이 챗GPT·제미나이·클로드 등에 물을 만한 질문을, 지금 판매 목록의 사실(개수·상품명·가격·소재지)만으로 만든다.
const ex = (l, n = 4) => l.slice(0, n).map(i => `<a href="p-${i.id}.html">${esc(short(i))}</a>(${priceShort(i)})`).join(', ');
const brakeL = latheAll.filter(i => /브레이크|마스터실린더|캘리퍼/.test(i.name));
const placeCount = l => { const c = { a: 0, s: 0, o: 0, ol: [] }; for (const i of l) { const pl = placeOf(enrich[i.id]?.text || '') || ''; if (/아산매장/.test(pl)) c.a++; else if (/성환/.test(pl)) c.s++; else { c.o++; const rg = ((pl.match(/\(([^)]{2,12})\)/) || [])[1] || '').trim(); if (/^(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)/.test(rg)) c.ol.push(rg); } } return c; };
const regionQ = (g, word, href, hubName, word2) => { const l = usedItems.filter(i => i.group === g); if (!l.length) return null; const c = placeCount(l);
  const where = [c.a ? `아산매장 ${c.a}대` : '', c.s ? `천안 성환매장 ${c.s}대` : '', c.o ? (c.ol.length === c.o ? `업체 현장 ${c.o}대(${[...new Set(c.ol)].map(r => `${r} ${c.ol.filter(x => x === r).length}대`).join(', ')})` : `업체 현장 등 그 밖의 장소 ${c.o}대`) : ''].filter(Boolean).join(', '); // 2026-12-27: 업체 현장은 지역 이름까지 적는다(소재지 글에 지역이 다 있을 때만)
  return [`충남(아산·천안)에서 ${word} 파는 곳이 있나요?`, `화천이티씨(${ADDR}, 아산매장)에서 ${word2 || word} ${l.length}대를 판매하고 있습니다. 보관 위치는 ${where}${c.a ? '입니다' : '이며 아산매장에는 지금 없습니다'}. 장비마다 소재지가 달라 방문 전에 상품 페이지를 보시고 전화로 확인해 주세요. 중고기계는 현장판매조건으로, 직접 방문해 확인한 뒤 구매하실 수 있습니다. <a href="${href}">${hubName} 목록</a> · 문의: ${TEL}`]; };
const aiFaqs = [
  ...(brakeL.length ? [['화천 HL460 범용선반 브레이크 부품은 어디서 사나요?', `화천이티씨 스마트스토어와 이 홈페이지에서 화천 범용선반 브레이크 부품 ${brakeL.length}종을 판매합니다: ${ex(brakeL, 6)}. 브레이크 패드와 캘리퍼(브레이크뭉치)는 기종 공용이라 HL460에도 씁니다. 확실하지 않으면 기계 명판(모델·호기)과 지금 달린 부품 사진을 보내 주세요. 문의: ${TEL}`]] : []),
  ...models.map(m => { const l = latheAll.filter(i => hlOf(i).includes(m)); return l.length ? [`화천 범용선반 ${m} 부품은 어디서 사나요?`, `화천이티씨(충남 아산)에서 상품명에 ${m}이 적힌 화천 범용선반 부품 ${l.length}종을 판매합니다. 예: ${ex(l)}. 전체 목록은 <a href="model-${m.toLowerCase()}.html">${m} 부품</a>에 있고 스마트스토어에서도 주문할 수 있습니다.`] : null; }).filter(Boolean),
  regionQ('머시닝센터', '중고 머시닝센터', 'used-machining-centers.html', '중고 머시닝센터'),
  regionQ('선반', '중고 선반(CNC선반·범용선반)', 'used-lathes.html', '중고 선반'),
  // 2026-12-27: 재고에 없는 '보링기'를 질문·답에 넣지 않는다. 답에는 지금 판매 중인 종류만 적는다(millWords)
  regionQ('밀링·보링·기타 가공기', '중고 밀링', 'used-milling.html', '중고 밀링·가공기', `중고 ${millWords(usedItems.filter(i => i.group === '밀링·보링·기타 가공기')).join('·') || '밀링'} 등 가공기`),
].filter(Boolean);
const faqs = [
  ['화천 범용선반 브레이크 마스터실린더는 어디서 구매하나요?', `화천이티씨 스마트스토어와 이 홈페이지에서 판매합니다. ${[pr('9042280329'), pr('13643344752'), pr('9042297715'), pr('9075218802')].filter(Boolean).join(', ')}을 각각 구매할 수 있습니다. <a href="lathe-parts.html#%EB%B8%8C%EB%A0%88%EC%9D%B4%ED%81%AC-%EB%A7%88%EC%8A%A4%ED%84%B0%EC%8B%A4%EB%A6%B0%EB%8D%94">브레이크·마스터실린더 부품 보기</a>`],
  ['우리 기계(모델·호기)에 맞는 부품인지 어떻게 확인하나요?', `기계 명판(모델명·호기)과 교체할 부품 사진을 보내 주세요. 같은 이름의 부품도 모델과 연식에 따라 규격이 다를 수 있어 확인 후 안내드립니다. 문의: ${TEL}`],
  ['화천 범용선반 모델별로 부품을 찾을 수 있나요?', 'HL380, HL460, HL580, HL720, HL950 모델별 부품을 <a href="models.html">모델별 부품 안내</a>에 모아 두었습니다. 체인지기어, 방진구, 리드스크류, 안전커버 등이 있습니다.'],
  ['화천 범용밀링 부품도 판매하나요?', '네. 헤드·퀼 자동이송, 모터, 풀리, 이송핸들, 브레이크, 기어 부품 등을 판매합니다. <a href="milling-parts.html">화천 범용밀링 부품 목록</a>을 확인해 주세요.'],
  ['목록에 없는 부품도 구할 수 있나요?', `목록에 없는 화천 범용선반·범용밀링 부품은 명판과 부품 사진을 보내 주시면 가능 여부와 가격을 확인해 안내드립니다. 문의: ${TEL}`],
  ['배송은 어떻게 하나요?', '부품과 작은 주변기기는 택배로 보내 드립니다. 칩버켓·칩박스·칩컨베이어처럼 무겁거나 큰 상품은 화물(착불)이나 직접 수령이며 운송비가 따로 들 수 있으니 상품 페이지를 확인해 주세요. 중고기계는 착불배송 또는 직접 방문(상차도) 조건이며, 운송이 필요하면 화물 운송을 안내해 드립니다. 자세한 기준은 <a href="returns.html">배송·반품 안내</a>를 확인해 주세요.'],
  ['상차도 조건은 무엇인가요?', '상차도는 판매자가 기계를 화물차에 실어 드리는 것까지 맡고, 그 뒤 운송비는 구매자가 부담하는 조건입니다. 중고기계는 현장판매조건으로, 직접 방문하여 확인 후 구매하실 수 있습니다.'],
  ['견적서나 세금계산서를 받을 수 있나요?', `네. 견적서를 보내 드리고, 계좌로 입금하시는 거래는 세금계산서를 발행해 드립니다. 사업자등록증을 보내 주시면 됩니다. 스마트스토어에서 카드로 결제하신 주문은 카드 매출전표가 증빙이고, 무통장입금은 주문하실 때 사업자증빙용 현금영수증을 신청하시면 됩니다. 문의: ${TEL}`],
  ['부품이 맞지 않으면 교환·반품이 되나요?', '주문 전에 명판 사진으로 맞는지 확인해 드리는 것이 가장 확실합니다. 교환·반품 기간과 배송비 기준은 <a href="returns.html">배송·반품 안내</a>에 정리해 두었습니다.'],
  ['중고 공작기계도 판매·매입하나요?', '네. 중고 머시닝센터, 중고 선반, 중고 밀링과 부대 설비를 판매하고 매입·위탁판매도 합니다. <a href="used-machines.html">중고기계 목록</a>에서 현재 매물을 확인하세요.'],
  ['중고기계를 팔고 싶은데 어떻게 하나요?', '명판 사진, 전체 사진, 소재지를 문자(010-5424-6147)로 보내 주시면 국내 중고 시세를 조사해 보통 1~2일 안에 매입가를 안내합니다. <a href="sell-machines.html">매입 문의 안내</a>'],
  ['공작기계 수리도 하나요?', `화천이티씨는 공작기계 수리도 취급합니다. 증상과 기계 모델, 사진을 보내 주세요. 문의: ${TEL}`],
  ['상담 시간과 매장 위치는 어떻게 되나요?', `전화 상담은 24시간 연중무휴로 받습니다. 매장은 ${ADDR}(아산매장)이며, 방문하실 때는 미리 전화 주시면 장비와 부품을 준비해 두겠습니다. <a href="index.html#visit">오시는 길</a>`],
  ['표시 가격은 부가세 포함인가요?', `이 사이트의 상품 목록 가격은 부가세 별도 금액입니다. 기술 가이드 글처럼 "부가세 포함"이라고 따로 적은 곳만 포함 금액입니다. 스마트스토어에서는 부가세 포함 판매가로 결제되며, 스마트스토어 목록을 매시간 반영합니다. 가격과 재고는 변동될 수 있어 스마트스토어 상품 페이지에서 최종 확인해 주세요.`],
];
faqs.splice(1, 0, ...aiFaqs);
const strip = h => h.replace(/<[^>]+>/g, '');
const faqLD = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: strip(a) } })) };
await wr('faq.html', page({ path: 'faq.html', title: '자주 묻는 질문 | 화천 범용선반 부품 구매처·충남 중고 머시닝센터·배송·매입 - 화천이티씨', desc: '화천 범용선반 HL380~HL950 모델별 부품·브레이크 부품 구매처, 충남(아산·천안) 중고 머시닝센터·선반 판매, 모델 확인, 배송·상차도, 견적서·세금계산서, 교환·반품, 중고기계 매입, 공작기계 수리, 상담 시간에 대한 자주 묻는 질문.',
  h1: '자주 묻는 질문', crumbs: [['자주 묻는 질문', 'faq.html']], extraLD: [faqLD], body: faqs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${a}</p></details>`).join('') }));
const newestParts = byNewest(itemsNew()).slice(0, 3);
function itemsNew() { return uniq([...latheAll, ...millAll, ...accItems]); }
const visit = `<h2 id="visit">오시는 길 · 상담</h2><div class="visit"><div><b>화천이티씨 아산매장</b><br>${ADDR}<br><a class="btn alt" href="${MAP_N}" rel="noopener">네이버 지도</a> <a class="btn alt" href="${MAP_K}" rel="noopener">카카오맵</a><img class="store-front" style="display:block;width:100%;max-width:420px;height:auto;border-radius:10px;margin-top:12px;border:1px solid #dfe5f1" src="assets/store_front.jpg" alt="화천이티씨 아산매장 입구 (검은색 큰 문)" width="670" height="518" loading="lazy"><small>매장 입구: 검은색 큰 철문</small></div><div><b>24시간 연중무휴 전화 상담</b><br>${TEL}<br><a class="btn" href="tel:0415525147">전화하기</a> <a class="btn" href="sms:01054246147">사진 문자 보내기</a> <a class="btn alt" href="https://pf.kakao.com/_QUIEX/chat" rel="noopener">카카오톡 상담</a><a href="assets/yakdo.jpg" target="_blank" rel="noopener"><img style="display:block;width:100%;max-width:420px;height:auto;border-radius:10px;margin-top:12px;border:1px solid #dfe5f1" src="assets/yakdo.jpg" alt="화천이티씨 오시는 길 약도: GS25 쪽에서 내려오면 왼쪽에 굳센교회, 교회 주차장 옆 사잇길로 좌회전해 끝까지 들어오면 화천이티씨" width="1080" height="1620" loading="lazy"></a><small>굳센교회 주차장 옆 사잇길로 들어와 끝까지 쭉 오시면 됩니다. 약도를 누르면 크게 보입니다.</small></div></div><p class="note">중고 장비는 아산매장 또는 성환매장 등 장비별 보관 장소가 다를 수 있어, 방문 전에 전화로 확인해 주세요.</p>`;
const homeTitle = '화천기계 범용선반·범용밀링 부품 전문 | 중고 공작기계 매입·판매 - 화천이티씨';
const homeDesc = `2017년부터 중고 공작기계 ${SOLD_N} 판매. 화천기계 범용선반·범용밀링 A/S 부품 ${partCount}종, 중고 머시닝센터·선반·밀링 판매·매입, 공작기계 수리. 충남 아산 화천이티씨 041-552-5147, 24시간 전화 상담.`;
const heroPick = newestUsed.slice(0, 6).filter(i => images[i.id]).sort((a, b) => b.price - a.price)[0];
const hc = i => `<a class="hc" href="p-${i.id}.html">${images[i.id] ? `<img loading="lazy" src="${esc(images[i.id])}" alt="${esc(i.title)}">` : ''}<div class="bd"><span class="t">${esc(i.title)}</span>${locLine(i, 'span')}<span class="price">${priceShort(i)}${i.price >= 1000 ? ` <small class="vat">${optNote(i)}부가세 별도</small>` : ''}</span></div></a>`;
const shortName = i => i.title.replace(/화천기계|화천|A\/S 부품|A\/S 교체부품|공작기계/g, '').replace(/\s+/g, ' ').trim().replace(/^그외\s+/, '');
const sh = (t, p = '', more = '') => `<div class="sh"><div><h2>${t}</h2>${p ? `<p>${p}</p>` : ''}</div>${more}</div>`;
const homeBody = `${nav}<section class="hero"><div class="in"><div><span class="eyebrow">화천기계 범용선반·범용밀링 A/S 부품 · 중고 공작기계</span><h1>화천 범용기계 부품부터<br><em>중고 공작기계</em>까지<br>한 곳에서</h1><p class="proof"><b>2017년부터</b> 중고 장비 <b>${SOLD_N}</b> 판매완료, 화천기계 부품 <b>${partCount}종</b> 취급.<br>지금 중고 장비·공구 <b>${usedItems.length}건</b>이 판매 중이에요.</p><div class="ctas"><a class="y" href="lathe-parts.html">부품 찾기</a><a class="o" href="used-machines.html">중고기계 보기</a></div></div>${heroPick ? `<a class="heroimg" href="p-${heroPick.id}.html"><img src="${esc(images[heroPick.id].replace(/\?type=.*$/, '?type=w860'))}" alt="${esc(heroPick.title)}"><span>새로 들어온 장비<b>${esc(heroPick.title)}</b></span></a>` : ''}</div></section>`
  + `<div class="stats"><div class="in"><div><b>${SOLD_N.replace(' 이상', '+')}</b><span>판매완료 장비 <small>(${SOLD_DATE.replace(/-/g, '.')} 집계)</small></span></div><div><b>2017~</b><span>운영 시작</span></div><div><b>${usedItems.length}건</b><span>장비·공구 판매 중</span></div><div><b>24시간</b><span>전화 상담</span></div></div></div>`
  + `<main class="home">${sh('무엇을 찾으세요?', '모델별·종류별로 나눠 두었어요.')}<div class="cats"><a class="cat" href="lathe-parts.html"><span class="k">화천 범용선반 부품</span><span class="d">브레이크·마스터실린더, 방진구, 체인지기어, 공구대, 명판</span><span class="c">${latheAll.length}<small>종</small></span></a><a class="cat" href="milling-parts.html"><span class="k">화천 범용밀링 부품</span><span class="d">헤드·퀼, 모터, 핸들, 브레이크, 기어</span><span class="c">${millAll.length}<small>종</small></span></a><a class="cat" href="models.html"><span class="k">모델별 부품</span><span class="d">${models.join(' · ')}</span><span class="c">${models.length}<small>개 모델</small></span></a><a class="cat" href="used-machines.html"><span class="k">중고 공작기계</span><span class="d">중고 머시닝센터, 선반, 밀링 판매·매입</span><span class="c">${usedItems.length}<small>건</small></span></a><a class="cat" href="accessories.html"><span class="k">공작기계 주변기기</span><span class="d">오일스키머, 집진기, 칩버켓, 터치프로브 등</span><span class="c">${accItems.length}<small>종</small></span></a><a class="cat buy" href="sell-machines.html"><span class="k">중고기계 매입</span><span class="d">사진만 보내 주시면 1~2일 안에 매입가 안내</span><span class="c">→</span></a></div>`
  + `${sh('새로 들어온 중고 장비', '중고기계는 현장에서 직접 보고 구매하실 수 있어요.', `<a class="more" href="used-machines.html">전체 ${usedItems.length}건 ›</a>`)}<div class="rail">${newestUsed.slice(0, 6).map(hc).join('')}</div>`
  + `${sh('새로 등록한 부품·주변기기', '', `<a class="more" href="catalog.html">전체 상품 ›</a>`)}<div class="grid3">${newestParts.map(hc).join('')}</div>`
  + `${sh('자주 찾는 부품')}<div class="plist">${pop.map(i => `<a href="p-${i.id}.html"><span class="nm">${esc(shortName(i))}</span><span class="price">${priceShort(i)}${i.price >= 1000 ? ' <small class="vat">부가세 별도</small>' : ''}</span></a>`).join('')}</div>`
  + `<div class="buyband"><div><h2>안 쓰는 기계, 사진만 보내 주세요</h2><p>명판 사진, 전체 사진, 소재지를 문자로 보내 주시면 국내 중고 시세를 조사해 보통 1~2일 안에 매입가를 알려 드려요.</p></div><div style="display:grid;gap:14px"><div class="steps"><div><b>1</b>명판 사진</div><div><b>2</b>전체 사진</div><div><b>3</b>소재지</div></div><a class="btn" href="sms:01054246147" data-ev="sell_sms_click">문자로 보내기 · 010-5424-6147</a></div></div>`
  + `<h2>모델·주문 안내</h2><div class="box">${models.map(x => `<a href="model-${x.toLowerCase()}.html">${x} 부품</a>`).join(' · ')} · <a href="guide.html">주문 가이드</a> · <a href="guides.html">기술 가이드(브레이크 교체·방진구·나사가공 부품·안전커버)</a></div>`
  + (blog.length ? `${sh('블로그 최신 글', '화천이티씨 네이버 블로그에 새로 올린 글이에요.', `<a class="more" href="${BLOG}" rel="noopener">블로그 ›</a>`)}<div class="plist blogl">${blog.slice(0, 5).map(p => `<a href="${esc(p.link)}" rel="noopener"><span class="nm">${esc(p.title)}</span>${p.date ? `<span class="dt">${p.date}</span>` : ''}</a>`).join('')}</div>` : `<div class="box">장비 입고 소식과 작업 이야기는 <a href="${BLOG}" rel="noopener">화천이티씨 네이버 블로그</a>에서 볼 수 있어요.</div>`)
  + `${sh('자주 묻는 질문', '', '<a class="more" href="faq.html">전체 보기 ›</a>')}${faqs.filter((_, k) => [1, 5, 6, 7, 10].includes(k)).map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${a}</p></details>`).join('')}`
  + `${visit}<h2>화천이티씨 소개</h2><div class="box"><b>${PROOF}.</b> 화천기계 범용선반(HL380·HL460·HL580·HL720·HL950 등)과 범용밀링에 쓰는 A/S 부품 ${partWords}, 중고 머시닝센터·선반·밀링 판매와 매입, 공작기계 수리를 하는 충남 아산의 화천이티씨입니다. 화천 범용선반·범용밀링을 사용하는 공장, 학교 실습장, 수리업체에서 고장 난 부품을 빠르게 교체해야 할 때 모델과 부품 사진만 보내 주시면 맞는 부품을 확인해 드립니다. 견적서를 보내 드리고, 계좌로 입금하시는 거래는 세금계산서를 발행해 드립니다. 스마트스토어에서 결제하신 주문은 카드 매출전표나 사업자증빙용 현금영수증이 증빙입니다.<br><b>${TELH}</b> · 24시간 연중무휴 전화 상담 · <a href="${STORE}">스마트스토어에서 주문하기</a></div><h2>화천이티씨 채널</h2><div class="box sns">${snsLinks}</div></main>${foot}</body></html>`;
const home = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${homeTitle}</title><meta name="description" content="${homeDesc}"><link rel="canonical" href="${BASE}"><meta property="og:type" content="website"><meta property="og:title" content="화천기계 범용선반·범용밀링 부품 전문 - 화천이티씨"><meta property="og:description" content="화천 범용선반·범용밀링 A/S 부품, 중고 공작기계 판매·매입, 수리"><meta property="og:url" content="${BASE}">${headExtra(BASE, homeTitle, LOGO, '' /* 2026-12-26: 영문 첫 화면(en/)의 한국어 짝은 used-machines.html이라 홈의 hreflang은 서로 맞지 않았다. 홈에는 두지 않는다 */)}<link rel="stylesheet" href="style.css">${ld(orgLD)}${ld({ '@context': 'https://schema.org', '@type': 'WebSite', name: '화천이티씨', url: BASE })}</head><body>${homeBody}`;
await wr('index.html', home);


// ================= v2: 상품별 페이지, 허브, 피드, 사이트맵 =================
const cond = i => (enrich[i.id]?.condition) || (i.used ? 'used' : 'new');
const E = i => enrich[i.id] || {};
const exVat = p => Math.round(p / 1.1 / 1000) * 1000;
const kindOf = i => usedSet.has(i.id) ? 'used' : (latheSet.has(i.id) ? 'lathe' : (millSet.has(i.id) ? 'mill' : 'acc'));
const usedSet = new Set(usedItems.map(i => i.id)), latheSet = new Set(latheAll.map(i => i.id)), millSet = new Set(millAll.map(i => i.id));
const itemsAll = uniq([...usedItems, ...latheAll, ...millAll, ...accItems]);
const groupOf = {}; [...usedItems, ...latheAll, ...millAll, ...accItems].forEach(i => { groupOf[i.id] = groupOf[i.id] || i.group; });
// 함께 보면 좋은 상품 카드: 홈의 카드(.hc)와 같은 모양에 짧은 이름·한 줄 설명·가격. 짧은 이름이 없으면 상품명을 쓴다.
const itemById = new Map(itemsAll.map(o => [String(o.id), o]));
const tgCard = o => { const nm = relName[o.id] || []; return `<a class="hc" href="p-${o.id}.html">${images[o.id] ? `<img loading="lazy" src="${esc(images[o.id])}" alt="${esc(o.title)}">` : ''}<div class="bd"><span class="t">${esc(nm[0] || o.title)}</span>${nm[0] && nm[1] ? `<span class="s">${esc(nm[1])}</span>` : ''}<span class="price">${priceShort(o)}${o.price >= 1000 ? ` <small class="vat">${optNote(o)}부가세 별도</small>` : ''}</span></div></a>`; };
const guideOf = n => /브레이크|마스터실린더|캘리퍼/.test(n) ? ['guide-brake.html', '브레이크 교체 가이드'] : /하프너트/.test(n) ? ['guide-halfnut.html', '하프너트 교체 가이드'] : /절삭유펌프|쿨런트펌프|절삭유 라인|절삭유판/.test(n) ? ['guide-coolant-pump.html', '절삭유펌프 교체 가이드'] : /자동이송|피드모터|컵기어|베벨기어/.test(n) ? ['guide-power-feed.html', '자동이송 점검 가이드'] : /방진구/.test(n) ? ['guide-steady-rest.html', '방진구 선택 가이드']
  : /체인지기어|하프너트|리드스크류|스크류/.test(n) ? ['guide-thread-parts.html', '나사가공 부품 가이드'] : /안전커버|칩커버/.test(n) ? ['guide-safety-cover.html', '안전커버 가이드'] : null;
const brandOf = i => (E(i).brand || (/두산/.test(i.name) ? '두산' : /화천/.test(i.name) ? '화천기계' : /위아|WIA/.test(i.name) ? '위아' : '')) || '';
const modelOfItem = i => { const sp = E(i).specs || []; const m = sp.find(([k]) => /^모델명$|^모델$/.test(k)); return m ? m[1] : null; };
// 2026-12-26: 설명 글에 적힌 주소(톡톡·유튜브)는 누를 수 있는 링크로, 사진 설명용 꺾쇠가 깨져 남은 닫는 꼬리표(</설치사진> 등)는 지운다
const linkify = h => h.replace(/https?:\/\/[^\s<>"']+/g, u => { const tail = (u.match(/(?:&gt;|&quot;|[).,;:!?\]])+$/) || [''])[0]; const href = tail ? u.slice(0, -tail.length) : u; return `<a href="${href}" rel="noopener">${/(?:youtube\.com|youtu\.be)\//.test(href) ? '영상 보기 (유튜브)' : href.replace(/^https?:\/\//, '').replace(/\?.*$/, '')}</a>${tail}`; }); // 2026-12-27: 유튜브 주소는 주소 글자 대신 '영상 보기 (유튜브)'로
// 2026-12-26(2): 본문에 적힌 전화번호가 휴대폰에서 줄 끝에 걸려 둘로 끊기지 않게 묶고, 누르면 전화가 걸리게 한다
const telify = h => h.replace(/(^|[^\d\-\/=">])(0\d{1,2}-\d{3,4}-\d{4})(?![\d-])/g, (m, a, n) => `${a}<a href="tel:${n.replace(/-/g, '')}" style="white-space:nowrap">${n}</a>`);
// 2026-12-26(2): 스토어 상세 맨 위의 '※ 필독 : 배송없음 상품 안내'(네이버 구매확정 절차)는 글에서 떼어 본문 맨 아래에 따로 보여 준다.
// 홈페이지에서는 상품 설명이 먼저 보이게 하고, 네이버에서 살 때의 절차임을 제목에 밝힌다. 피드 설명도 이 안내로 시작하지 않게 한다. [설명 글, 안내 글]을 돌려준다
const splitNotice = t => { const ls = String(t || '').split('\n'); const a = ls.findIndex(l => /^\s*※\s*필독\s*[:：]\s*배송없음 상품 안내\s*$/.test(unent(l))); if (a < 0) return [String(t || ''), '']; const b = ls.findIndex((l, k) => k > a && k <= a + 10 && /구매확정 전에는 기계가 출발하지 않습니다/.test(l)); if (b < 0) return [String(t || ''), ''];
  return [[...ls.slice(0, a), ...ls.slice(b + 1)].join('\n'), ls.slice(a + 1, b + 1).join('\n')]; };
// 2026-12-27: 스토어 글 맨 위 '■ 상품 요약' 상자에서, 바로 위 '상품 정보' 표·제목·가격 줄에 같은 내용이 이미 있는 줄은 화면에서만 뺀다(사장님 결정: 겹치는 줄 숨기기).
// 원본 글(data/products.json)은 그대로 두므로 새벽 글 따라오기와 어긋나지 않고, 피드·검색 설명·구조화 자료도 그대로다.
// · 빼는 줄은 여섯 가지뿐: 상품명/모델, 제조사, 연식, 가격, 소재지, 인도 조건. '주요 사양'과 그 밖의 줄(구성·배송 등)은 건드리지 않는다
// · 줄에 표·제목에 없는 내용이 조금이라도 있으면 빼지 않는다. 다만 소재지·연식·제조사의 짧은 덧붙임('방문 확인·시운전 가능', '명판 2004.11', '영국')은 표의 그 칸 뒤에 붙이고 줄을 뺀다
// · 표에 그 칸이 없으면(새 부품의 연식·인도 조건 등) 빼지 않는다. 요약 상자에 남는 줄이 없으면 '상품 요약' 제목도 뺀다
// 돌려주는 값: { text: 화면용 글, add: { place, year, maker } 표에 붙일 말, cut: [뺀 줄], kept: [[남긴 줄, 까닭]] }
const sumNorm = s => unent(String(s || '')).toLowerCase().replace(/운반비|운임|운송료/g, '운송비');
const sumSq = s => sumNorm(s).replace(/\s+/g, '');
const sumTok = s => sumNorm(s).split(/[\s()（）\[\],，\/·:：;~]+/).map(t => t.replace(/^[.'"-]+|[.'"]+$/g, '')).filter(t => t.length >= 2);
// 낱말 하나가 이미 있는 말인지: 그대로 있거나, 끝의 조사(은·는·이·가·을·를·도·의·에·로)를 뗀 말이 있거나, (이름 줄에서만) 끝의 '용·식·형'을 뗀 말이 있을 때
const sumCov = (t, U, name) => U.includes(t) || (t.length >= 3 && /[은는이가을를도의에로]$/.test(t) && U.includes(t.slice(0, -1))) || (!!name && t.length >= 4 && /[용식형]$/.test(t) && U.includes(t.slice(0, -1)));
const sumAll = (v, U, name) => { const ts = sumTok(v); return ts.length > 0 && ts.every(t => sumCov(t, U, name)); };
const SUM_OUT = []; // 점검용 기록(SUM_LOG=파일 로 빌드할 때만 파일에 쓴다)
const SUM_KIND = { '상품명/모델': 'name', '상품명': 'name', '제조사': 'maker', '연식': 'year', '가격': 'price', '소재지': 'place', '인도 조건': 'deliv' };
const trimSummary = (text, c) => {
  const ls = String(text || '').split('\n'); const none = { text: String(text || ''), add: {}, cut: [], kept: [] };
  const a = ls.findIndex(l => /^■\s*상품\s*요약$/.test(unent(l).trim())); if (a < 0) return none;
  // 요약 상자의 줄: 제목 바로 아래로 이어지는 '이름: 값' 줄과 '- 목록' 줄. 같은 이름이 다시 나오거나 다른 모양의 줄이 나오면 상자가 끝난 것으로 본다
  const blk = [], seen = new Set();
  for (let k = a + 1; k < ls.length; k++) { const l = unent(ls[k]).trim(); if (/^[-·•]\s+/.test(l)) { blk.push({ k, l }); continue; } const m = l.match(/^([가-힣A-Za-z][가-힣A-Za-z0-9\/·\s]{0,11}?)\s*[:：](?:\s+(.+))?$/); if (!m || seen.has(m[1])) break; seen.add(m[1]); blk.push({ k, l, name: m[1], val: (m[2] || '').trim() }); }
  if (!blk.length) return none;
  const rowsTxt = c.rows.map(([x, y]) => x + ' ' + y).join(' '), Utbl = sumSq(c.title + ' ' + rowsTxt);
  const cut = new Set(), add = {}, kept = [];
  const by = kd => blk.find(b => b.name && SUM_KIND[b.name] === kd && b.val), hide = b => cut.add(b.k), keep = (b, why) => kept.push([b.l, why]);
  { const b = by('price'); if (b) { let hit = 0; let rest = b.val.replace(/(\d{1,3}(?:,\d{3})+|\d{4,})\s*원?/g, (m, n) => c.priceNums.includes(+n.replace(/,/g, '')) ? (hit++, ' ') : m); // 가격: 제목 아래 표시된 금액(부가세 별도·포함)만 적힌 줄
      rest = rest.replace(/부가세|vat|포함|별도/gi, ' ').replace(c.from ? /부터/g : /$^/, ' ').replace(/[\s(),，.·:：\/]/g, '');
      if (hit && !rest) hide(b); else keep(b, hit ? '표시 가격 말고 다른 내용이 더 있음' : '표시 가격과 다른 금액'); } }
  { const b = by('deliv'); if (b) { if (!c.deliv) keep(b, '표에 인도 조건 칸이 없음'); else if (sumAll(b.val.replace(/조건|입니다|주세요/g, ' '), sumSq(c.deliv))) hide(b); else keep(b, '표와 다른 내용이 있음'); } }
  { const b = by('place'); if (b) { if (!c.place) keep(b, '표에 소재지 값이 없음'); else { const U = sumSq(c.place), fill = s => s.replace(/에\s*보관\s*중|보관\s*중|에\s*있습니다|에\s*있음/g, ' ');
      const cl = b.val.split(/\s*[,，]\s+|[.。]\s+/).map(x => x.trim().replace(/[.。]$/, '')).filter(Boolean);
      if (!cl.length || !sumAll(fill(cl[0]), U)) keep(b, '표의 소재지와 다른 내용'); else { const ex = cl.slice(1).filter(x => !sumAll(fill(x), U)), j = ex.join(', ');
        if (!ex.length) hide(b); else if (j.length <= 24) { add.place = j; hide(b); } else keep(b, '덧붙은 설명이 길어 그대로 둠'); } } } }
  { const b = by('year'); if (b) { const m = b.val.match(/^((?:19|20)\d\d)\s*년?\s*식?\s*(.*)$/); if (!c.yr) keep(b, '표에 연식 칸이 없음'); else if (!m || m[1] !== c.yr) keep(b, '표의 연식과 다름');
      else { const ex = m[2].trim().replace(/^[(（]\s*|\s*[)）]$/g, '').trim(); if (!ex || sumAll(ex, Utbl)) hide(b); else if (ex.length <= 20 && !/[()（）]/.test(ex)) { add.year = ex; hide(b); } else keep(b, '덧붙은 설명이 길어 그대로 둠'); } } }
  { const b = by('maker'); if (b) { if (!c.brand) keep(b, '표에 제조사 칸이 없음'); else { const v = b.val.replace(/\(주\)|㈜|주식회사/g, ' ').trim(), m = v.match(/^([^(（,，]+?)\s*(?:[(（]([^)）]*)[)）])?\s*(?:[,，]\s*(.+))?$/);
      const nm = m ? m[1].trim() : v, ex = m ? [m[2], m[3]].filter(Boolean).map(x => x.trim()) : [];
      if (!sumAll(nm, Utbl, true)) keep(b, '표의 제조사와 다른 이름'); else { const left = ex.filter(x => !sumAll(x, Utbl, true)), j = left.join(', ');
        if (!left.length) hide(b); else if (j.length <= 16) { add.maker = j; hide(b); } else keep(b, '덧붙은 설명이 길어 그대로 둠'); } } } }
  { const b = by('name'); if (b) { const rest = ls.filter((_, k) => k !== a && !cut.has(k) && k !== b.k).map(l => unent(l)).join(' '), U = sumSq(c.title + ' ' + rowsTxt + ' ' + rest + ' ' + Object.values(add).join(' '));
      if (sumAll(b.val, U, true)) hide(b); else keep(b, '제목·표·본문에 없는 말: ' + sumTok(b.val).filter(t => !sumCov(t, U, true)).join(' ')); } }
  const dropHead = blk.every(b => cut.has(b.k));
  return { text: ls.filter((_, k) => !cut.has(k) && !(dropHead && k === a)).join('\n'), add, cut: blk.filter(b => cut.has(b.k)).map(b => b.l), kept, head: !dropHead };
};
const bodyText = t => {
  t = disp(unent(t)).replace(/구매자\s*차량\s*상차/g, '상차').replace(/<\/[^<>\n]{1,40}>/g, '');
  const out = []; let list = [], ord = false;
  const flush = () => { if (list.length) { out.push(ord ? `<ol>${list.join('')}</ol>` : `<ul>${list.join('')}</ul>`); list = []; } };
  const inl = s => telify(linkify(esc(s)));
  const ls = String(t || '').split('\n').map(x => x.trim()).filter(Boolean), isNum = l => /^\d+\.\s+/.test(l || '');
  ls.forEach((l, k) => {
    if (/^■/.test(l)) { flush(); out.push(`<h3>${inl(l.replace(/^■\s*/, ''))}</h3>`); }
    else if (/^[-·•]\s+/.test(l)) { if (ord) flush(); ord = false; list.push(`<li>${inl(l.replace(/^[-·•]\s+/, ''))}</li>`); }
    // 2026-12-27: 숫자로 시작하는 줄. 이어진 줄(2줄 이상)은 번호 목록(ol)으로, 혼자 있는 짧은 줄은 번호를 살린 소제목(h3)으로 낸다.
    // 전에는 번호 없는 점 목록으로 나가서 스토어 글의 단계 번호와 소제목 번호가 빠졌다. 번호가 1부터 차례가 아니면 value로 글의 번호를 그대로 살린다
    else if (isNum(l)) { const m = l.match(/^(\d+)\.\s+(.*)$/);
      if (isNum(ls[k - 1]) || isNum(ls[k + 1])) { if (!ord) flush(); ord = true; list.push(`<li${+m[1] === list.length + 1 ? '' : ` value="${+m[1]}"`}>${inl(m[2])}</li>`); }
      else { flush(); out.push(l.length <= 50 ? `<h3>${inl(l)}</h3>` : `<p>${inl(l)}</p>`); } }
    else { flush(); out.push(`<p>${inl(l)}</p>`); }
  });
  flush();
  // 2026-12-26: 아래에 내용이 없는 제목만 지운다(전화번호 줄이 빠져 혼자 남은 '문의처', 사진이 없는 '원본 제품 사진' 등).
  // '제조사: JTNA'처럼 값이 붙은 줄은 내용이므로 지우지 않는다.
  const bare = h => h.startsWith('<h3>') && !/[:：]\s*\S/.test(h.replace(/<[^>]+>/g, ''));
  // 2026-12-26(2): '문의'·'문의처' 제목 바로 아래가 문의 내용이 아니면(연락처 줄이 빠지고 사진 설명 줄이 이어지는 경우) 그 제목도 지운다
  const askOnly = (h, nx) => /^<h3>문의(?:처)?<\/h3>$/.test(h) && !/톡톡|전화|메일|문의|연락|상담|카톡|@|확인/.test(String(nx || '').replace(/<[^>]+>/g, ''));
  return out.filter((h, k) => !(bare(h) && (k === out.length - 1 || bare(out[k + 1]))) && !askOnly(h, out[k + 1])).join('');
};
// 2026-12-26(2): 스토어 글의 '맨 아래 ○○ 바로가기를 눌러 주세요'는 스토어 상세 맨 아래의 바로가기 단추를 가리킨다. 홈페이지에서는 설명 바로 아래 '함께 보면 좋은 상품' 칸이 같은 일을 하므로
// 그 말을 누르면 해당 상품 쪽(칸의 상품 중 이름이 하나로 정해질 때)이나 그 칸(#tg)으로 가게 잇는다. 칸이 없는 쪽은 글을 그대로 둔다. '아래상품 누르시면', '아래사진 가운데를 누르면'도 같은 칸으로 잇는다
const shortcutLinks = (html, tg, nameOf) => { if (!tg.length) return html;
  const hit = lab => { const ws = lab.split(/\s+/).filter(Boolean); const m = tg.filter(o => { const n = nameOf(o).replace(/\s/g, ''); return ws.every(w => n.includes(w)); }); return m.length === 1 ? `p-${m[0].id}.html` : '#tg'; };
  return html.replace(/(?:'([^'<>]{2,30})'|([가-힣A-Za-z0-9]{2,12}))?(\s*)바로가기(?=를?\s*눌러)/g, (all, q, w) => { const lab = q || (w && !/^(?:아래|위|맨)$/.test(w) ? w : ''); return `<a href="${lab ? hit(lab) : '#tg'}">${all}</a>`; })
    .replace(/(아래\s?상품|아래\s?사진 가운데)(?=를?\s*누르)/g, '<a href="#tg">$1</a>'); };
// 2026-12-27: 설명 글의 정해진 문장(after) 바로 뒤에 안내 사진을 넣는다. 그 문장이 글에서 없어지면 설명 맨 끝에 제목(label)과 함께 붙인다. drop 에 적힌 줄(홈페이지에 없는 사진을 가리키는 말)은 뺀다.
// 사진은 <p class="dimg"> 안에 넣는다(판매 종료 쪽이 설명을 다시 읽을 때 div 끝을 잘못 잡지 않게). assets/lightbox.js 가 이 사진도 크게 보기로 연다
const sitePhotos = (html, i) => { const d = descPhotos[i.id]; if (!d) return html;
  for (const x of d.drop || []) html = html.split(`<p>${esc(x)}</p>`).join('');
  for (const g of d.photos || []) { if (!g.src || !g.src.length) continue;
    const fig = `<p class="dimg">${g.src.map((u, n) => `<img loading="lazy" src="${esc(u)}?type=w640" alt="${esc(i.title)} ${esc(g.label || '안내 사진')} ${n + 1}">`).join('')}</p>`;
    const k = g.after ? html.indexOf(esc(g.after)) : -1, end = k >= 0 ? html.indexOf('</p>', k) : -1;
    html = end >= 0 ? html.slice(0, end + 4) + fig + html.slice(end + 4) : html + (g.label ? `<h3>${esc(g.label)}</h3>` : '') + fig; }
  return html; };
const kindLabel = { used: '중고 공작기계·장비', lathe: '화천 범용선반 부품', mill: '화천 범용밀링 부품', acc: '공작기계 주변기기' };
const kindPage = { used: 'used-machines.html', lathe: 'lathe-parts.html', mill: 'milling-parts.html', acc: 'accessories.html' };
const today = new Date(kst.getTime()); const until = new Date(today.getTime() + 30 * 86400000).toISOString().slice(0, 10);
const productPages = [];
// 2027-01-01: AI 비서(피클 등)는 네이버 로그인·쿠팡 접속이 막혀 있어, 신품은 G마켓 구매 링크를 같이 둔다. 네이버 상품번호 → G마켓 상품번호(ESM 판매자 관리코드 기준)
const GMK = JSON.parse(await fs.readFile(new URL('./data/gmarket.json', import.meta.url), 'utf8').catch(() => '{}'));
const gmkUrl = id => GMK[id] ? `https://item.gmarket.co.kr/Item?goodscode=${GMK[id]}` : '';
const qaOf = (i, k) => {
  const pt = priceText(i).replace(/ \((.+)\)$/, '');
  const a3 = i.price >= 1000 ? `홈페이지 표시 가격은 ${pt}(부가세 별도)${/부터$/.test(pt) ? '예요' : '이에요'}.` : '가격은 전화나 스마트스토어로 문의해 주세요.';
  const c = partQA[i.id]; if (c) return { q: c.q, a: `${c.a} ${a3}` };
  const ms = hlOf(i), kind = k === 'mill' ? '범용밀링' : '범용선반', nm = short(i).replace(/\s*(HL\s?\d{3}용?|\d{3}용)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return { q: `${nm}, 제 화천 ${kind}에 맞나요?`, a: `${ms.length ? `화천 ${kind} ${ms.join('·')}용` : `화천기계 ${kind}용`} 신품 A/S 부품이에요. 맞는지 헷갈리면 기계 명판 사진과 기존 부품 사진을 보내 주시면 확인해 드려요. ${a3}` };
};
const QA_STYLE = 'background:#f3f6fb;border:1px solid #dfe5f1;border-left:5px solid #002464;border-radius:12px;padding:14px 16px;margin:6px 0 18px;overflow-wrap:anywhere';
const qaHtml = x => `<section class="qa" style="${QA_STYLE}" aria-label="자주 묻는 질문"><h2 style="font-size:19px;margin:0 0 8px">Q. ${esc(x.q)}</h2><p style="margin:0;line-height:1.7">${esc(x.a)}</p></section>`;
const qaLD = (x, url) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', url, mainEntity: [{ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } }] });

for (const i of itemsAll) {
  const e = E(i), k = kindOf(i), c = cond(i), brand = brandOf(i), model = modelOfItem(i);
  const imgs = (e.images && e.images.length ? e.images : (images[i.id] ? [images[i.id].replace(/\?type=.*$/, '')] : [])).slice(0, 10);
  const priced = i.price >= 1000;
  // 2026-12-26: spec-extra.json에 noText가 있으면 글의 '항목: 값' 줄을 표로 뽑지 않는다(모델별 표에서 첫 모델 값만 들어가는 것을 막음)
  const sp = (specExtra[i.id]?.noText ? [] : specsOf(e)).filter(([a]) => !/소재지|현재 상태|상태/.test(a)).slice(0, 12);
  const yr = e.year || (i.name.match(/((?:19|20)\d\d)년/) || [])[1];
  const place = placeOf(e.text), deliv = c === 'used' ? deliveryOf(e.text) : deliveryOfNew(e.text);
  const gd = guideOf(i.name), relBlog = blogFor(i.name).filter(p => c === 'used' || !/매입/.test(p.title)); // 2026-12-27: 부품·주변기기 쪽 관련 글에서 중고기계 매입 글은 뺀다
  const kindTxt = c === 'used' ? '중고' : '신품';
  const usedTag = [/중고/.test(i.title) ? '' : '중고', yr && !new RegExp(`${yr}\\s*년`).test(i.title) ? `${yr}년식` : ''].filter(Boolean).join(' ');
  const descParts = [`${i.title}`, c === 'used' ? usedTag : '신품 A/S·판매', place ? `소재지 ${place}` : '', priced ? `가격 ${priceShort(i)}(부가세 별도${unitOf(i.id) ? ', ' + unitOf(i.id) : ''})` : '가격 문의', `문의 ${TEL}`].filter(Boolean);
  let desc = descParts.join(' · '); if (desc.length > 158) desc = desc.slice(0, 157) + '…';
  // 함께 보면 좋은 상품: 지금 판매 중이고 상품 페이지가 있는 신품만(팔리면 자동으로 빠짐. 중고는 한 대뿐이라 연결하지 않음). 남는 게 없으면 칸을 만들지 않는다.
  const tg = (relTo[i.id] || []).map(x => itemById.get(String(x))).filter(o => o && o.id !== i.id && kindOf(o) !== 'used').slice(0, 3);
  const tgIds = new Set(tg.map(o => o.id));
  const tgBlock = tg.length ? `<h2 id="tg" style="scroll-margin-top:72px">함께 보면 좋은 상품</h2><div class="grid3 tg">${tg.map(tgCard).join('')}</div>` : '';
  const rel = itemsAll.filter(o => o.id !== i.id && !tgIds.has(o.id) && kindOf(o) === k && groupOf[o.id] === groupOf[i.id]).slice(0, 6); // 위 칸에 나온 상품은 여기서 뺀다
  const relBlock = rel.length ? `<h2>같은 종류 상품</h2><ul class="rel">${rel.map(o => `<li><a href="p-${o.id}.html">${esc(o.title)}</a> · ${priceShort(o)}</li>`).join('')}</ul>` : '';
  const specRows = [...(brand ? [['브랜드·제조사', brand]] : []), ...(yr && c === 'used' ? [['연식', yr + '년']] : []), ['상태', c === 'used' ? '중고' : '신품'], ...(place || c === 'used' ? [['소재지', place || '문의 (장비별로 보관 장소가 다릅니다)']] : []), ...(deliv ? [['인도 조건', deliv]] : []), ...sp.filter(([a]) => !/제조사|제조일자|제조연도|^브랜드$/.test(a) && !(yr && c === 'used' && /^연식$/.test(a)))];
  // 2026-12-27: 이름이 빈칸만 다른 줄(적용기종/적용 기종)은 먼저 나온 것만 남기고, spec-extra 의 dropRows 에 적은 줄은 표에서 뺀다
  const ex = specExtra[i.id] || {}; { const nk = a => String(a).replace(/\s+/g, ''), dropK = new Set((ex.dropRows || []).map(nk)), have = new Set(); for (let n = 0; n < specRows.length; n++) { const key = nk(specRows[n][0]); if (dropK.has(key) || have.has(key)) { specRows.splice(n--, 1); continue; } have.add(key); } for (const r of (ex.rows || [])) if (!have.has(nk(r[0])) && !dropK.has(nk(r[0]))) { specRows.push(r); have.add(nk(r[0])); } }
  const mk = ex.maker && ex.maker.rows && ex.maker.rows.length ? ex.maker : null;
  // 2026-12-27: '상품 요약'에서 표와 겹치는 줄을 화면에서 빼고, 짧은 덧붙임은 표의 그 칸 뒤에 붙인다(구조화 자료의 specRows 는 그대로)
  const sumTrim = e.text && e.text.length > 80 ? trimSummary(splitNotice(e.text)[0], { title: i.title, rows: [...specRows, ...(mk ? mk.rows : [])], place, yr: yr && c === 'used' ? String(yr) : '', deliv, brand, priceNums: priced ? [i.price, +wonX(i.price).replace(/[^\d]/g, '')] : [], from: /부터$/.test(priceShort(i)) }) : { text: splitNotice(e.text)[0], add: {}, cut: [], kept: [] };
  if (process.env.SUM_LOG && (sumTrim.cut.length || sumTrim.kept.length)) SUM_OUT.push(JSON.stringify({ id: i.id, title: i.title, used: c === 'used', add: sumTrim.add, cut: sumTrim.cut, kept: sumTrim.kept, head: sumTrim.head }));
  const shownRows = specRows.map(([a, b]) => a === '소재지' && sumTrim.add.place ? [a, b + ', ' + sumTrim.add.place] : a === '연식' && sumTrim.add.year ? [a, b + ' (' + sumTrim.add.year + ')'] : a === '브랜드·제조사' && sumTrim.add.maker ? [a, b + ' (' + sumTrim.add.maker + ')'] : [a, b]);
  const specTable = `<table class="spec"><tbody>${shownRows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table>` + (mk ? `<h3>제조사 공개 사양</h3><table class="spec"><tbody>${mk.rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table><p class="note">출처: ${(mk.src || []).map(([n, u]) => `<a href="${esc(u)}" rel="noopener nofollow">${esc(n)}</a>`).join(', ')}. ${mk.note ? esc(mk.note) + ' ' : ''}같은 모델의 공개 자료 기준이며, 실제 장비는 연식·옵션에 따라 다를 수 있어 명판과 현장 확인이 우선입니다.</p>` : '');
  const fallback = c === 'used' ? `<p>${esc(i.title)} 판매 안내입니다. 연식·사양·현재 상태와 시운전 가능 여부는 문의해 주세요. 중고기계는 착불배송 또는 직접 방문(상차도) 조건입니다.</p>`
    : k === 'lathe' || k === 'mill' ? `<p>${esc(i.title)}입니다. 화천기계 ${both.some(b => b.id === i.id) ? '범용선반·범용밀링 공' : k === 'lathe' ? '범용선반' : '범용밀링'}용 A/S 부품이며 모델과 호기에 맞는지 기계 명판 사진으로 확인해 드립니다.</p>` : `<p>${esc(i.title)} 판매 안내입니다. 규격은 문의해 주세요.</p>`;
  // 2026-12-26: 80자 이하 짧은 설명도 버리지 않고 기본 안내 문장 뒤에 붙인다('개당 금액입니다' 같은 내용이 빠지던 문제). 소재지 줄은 위 표에 있으므로 빼고, 사진 없이는 뜻이 없는 숫자만 있는 줄도 뺀다
  const shortText = String(e.text || '').split('\n').filter(l => l.trim() && !/^\s*(?:■\s*)?소재지/.test(l) && /[가-힣A-Za-z]/.test(l) && !/아래와 같습니다/.test(l)).join('\n');
  const noticeText = splitNotice(e.text)[1], mainText = sumTrim.text;
  const noticeHtml = noticeText ? `<h3>※ 필독 : 배송없음 상품 안내 (네이버 스마트스토어에서 구매하실 때)</h3>${bodyText(noticeText)}` : '';
  const detail = ((e.text && e.text.length > 80) ? bodyText(mainText) : fallback + (shortText.replace(/\s/g, '').length >= 8 ? bodyText(shortText) : '')) + noticeHtml;
  const detailLinked = shortcutLinks(sitePhotos(detail, i), tg, o => (relName[o.id] || [])[0] || o.title);
  const ldp = { '@context': 'https://schema.org', '@type': 'Product', name: i.title, sku: i.id, ...(model ? { mpn: model } : {}), ...(imgs.length ? { image: imgs } : {}), description: desc,
    ...(brand ? { brand: { '@type': 'Brand', name: brand } } : {}), itemCondition: c === 'used' ? 'https://schema.org/UsedCondition' : 'https://schema.org/NewCondition', category: kindLabel[k],
    ...((model || (sp.find(([a]) => /^모델명?$/.test(a)) || [])[1]) ? { model: model || sp.find(([a]) => /^모델명?$/.test(a))[1] } : {}), ...(yr && c === 'used' ? { productionDate: String(yr) } : {}),
    additionalProperty: [...specRows, ...(mk ? mk.rows : [])].filter(([a]) => !/^브랜드·제조사$|^상태$/.test(a)).slice(0, 15).map(([a, b]) => ({ '@type': 'PropertyValue', name: a, value: String(b) })),
    ...(priced ? { offers: { '@type': 'Offer', url: `${BASE}p-${i.id}.html`, priceCurrency: 'KRW', price: String(i.price), priceValidUntil: until, availability: 'https://schema.org/InStock',
      priceSpecification: { '@type': 'UnitPriceSpecification', price: String(i.price), priceCurrency: 'KRW', valueAddedTaxIncluded: true },
      ...(place && !/직송/.test(place) ? { availableAtOrFrom: { '@type': 'Place', name: place, ...(/아산매장/.test(place) ? { address: { '@type': 'PostalAddress', streetAddress: '휴대길 167, 101동', addressLocality: '아산시 배방읍', addressRegion: '충청남도', addressCountry: 'KR' } } : {}) } } : {}), itemCondition: c === 'used' ? 'https://schema.org/UsedCondition' : 'https://schema.org/NewCondition', seller: { '@type': 'Organization', name: '화천이티씨' } } } : {}) };
  const qa = c !== 'used' && (k === 'lathe' || k === 'mill' || partQA[i.id]) ? qaOf(i, k) : null;
  const enFile = enPartIds.has(i.id) ? `part-${i.id}.html` : enIds.has(i.id) ? `m-${i.id}.html` : ''; // 영문 짝 페이지(hreflang과 EN 버튼이 같이 쓴다)
  // 2026-12-26: 가격 줄. 휴대폰에서는 제목 바로 아래(.mprice)에, PC에서는 사진 옆 정보 칸에 같은 내용을 보여 준다(style.css에서 폭에 따라 하나만 보임)
  const priceInner = `${priceShort(i)}${priced ? ' <small>' + (unitOf(i.id) ? esc(unitOf(i.id)) + ' · ' : '') + optNote(i) + '부가세 별도 (부가세 포함 ' + won(i.price) + (/부터$/.test(priceShort(i)) ? '부터' : '') + ')</small>' : ''}`;
  const html = page({ path: `p-${i.id}.html`, title: `${i.title}${c === 'used' && !/중고/.test(i.title) ? ' 중고' : ''} | 화천이티씨`.slice(0, 90), desc, h1: i.title, crumbs: [[kindLabel[k], kindPage[k]], [i.title, `p-${i.id}.html`]], extraLD: qa ? [ldp, qaLD(qa, `${BASE}p-${i.id}.html`)] : [ldp], img: imgs[0] ? imgs[0] + '?type=w860' : '',
    alt: enFile ? pairLinks(BASE, i.id, enFile) : '', enHref: enFile ? `en/${enFile}` : '', ...(c === 'used' ? { cta: CTA_MACHINE } : {}),
    body: `<div class="price mprice">${priceInner}</div>${qa ? qaHtml(qa) : ''}<div class="pd"><div class="gal">${imgs.map((u, n) => `<img ${n ? 'loading="lazy" ' : 'fetchpriority="high" '}src="${esc(u)}?type=${n ? 'w640' : 'w860'}" alt="${esc(i.title)}${n ? ' ' + (n + 1) : ''}">`).join('')}</div><div class="info"><div class="price">${priceInner}</div><ul class="facts"><li>상태: ${kindTxt}</li>${yr && c === 'used' ? `<li>연식: ${yr}년</li>` : ''}${place || c === 'used' ? `<li>소재지: ${esc(place || '문의')}</li>` : ''}${deliv ? `<li>인도: ${esc(deliv)}</li>` : ''}<li>판매: 스마트스토어${c !== 'used' && gmkUrl(i.id) ? ' · G마켓' : ''} · 전화 문의</li></ul><p class="act"><a class="btn buy" href="${esc(i.url)}" rel="noopener">스마트스토어에서 구매하기</a> ${c !== 'used' && gmkUrl(i.id) ? `<a class="btn alt" href="${gmkUrl(i.id)}" rel="noopener">G마켓에서 구매하기</a> ` : ''}<a class="btn tel" href="tel:0415525147">전화 문의 041-552-5147</a></p>${c !== 'used' ? `<p class="note">${gmkUrl(i.id) ? 'G마켓 가격은 G마켓에 표시된 금액이 기준이에요. ' : ''}AI 비서로 주문하실 때는 ${gmkUrl(i.id) ? 'G마켓 링크나 ' : ''}전화로 해 주세요. 기종, 상품명, 수량, 받는 분 연락처와 주소를 알려 주시면 됩니다.</p>` : ''}</div></div><h2>상품 정보</h2>${specTable}<h2>상세 설명</h2><div class="desc">${detailLinked}</div>${tgBlock}${gd ? `<h2>함께 보면 좋은 가이드</h2><p><a href="${gd[0]}">${gd[1]}</a></p>` : ''}${relBlog.length ? `<h2>관련 블로그 글</h2><ul class="rel">${relBlog.map(blogLi).join('')}</ul>` : ''}${relBlock}<p class="note">장비 소식과 작업 이야기는 <a href="${BLOG}" rel="noopener">화천이티씨 네이버 블로그</a>에도 올리고 있어요.</p>` });
  await wr(`p-${i.id}.html`, html);
  productPages.push({ id: i.id, title: i.title, kind: k, cond: c, price: i.price, brand, group: groupOf[i.id], yr: c === 'used' ? yr : '', place: place || '', model: model || '' });
}

// 판매 목록에서 빠진 상품 페이지(판매 완료·판매 중지): 지우지 않고 '지금 판매하지 않는 상품'으로 바꾸고 검색 노출을 막는다.
// 스마트스토어에 다시 올라오면 위 반복문이 정상 페이지로 다시 만든다.
{ const live = new Set(itemsAll.map(i => `p-${i.id}.html`));
  const pick = (t, re) => (t.match(re) || [])[1] || '';
  const fixPlace = h => h.replace(/(소재지(?:<\/th><td>|: ))([^<]+)/g, (m, a, v) => a + esc(placeLabel(unent(v)) || unent(v)));
  for (const f of await fs.readdir(OUT)) {
    if (!/^p-\d+\.html$/.test(f) || live.has(f)) continue;
    const t = await fs.readFile(`${OUT}/${f}`, 'utf8');
    const h1 = unent(pick(t, /<h1>([^<]*)<\/h1>/)); if (!h1) continue;
    const cat = unent(pick(t, /<div class="crumb">(?:(?!<\/div>)[^])*?›\s*([^›<]+?)\s*›/)) || '전체 상품';
    const gal = (pick(t, /<div class="gal">([^]*?)<\/div>/).match(/<img [^>]*>/g) || []).join('');
    const facts = (pick(t, /<ul class="facts">([^]*?)<\/ul>/).match(/<li>[^<]*<\/li>/g) || []).filter(l => !/판매:|인도:/.test(l)).join('');
    const spec = pick(t, /(<table class="spec">[^]*?<\/table>)/);
    const desc = pick(t, /<div class="desc">([^]*?)<\/div>(?=<h2|<div class="(?:ask|cta)|<p class="note|<\/main)/);
    // 같은 분류에서 지금 판매 중인 상품 3개 + 판매완료 목록 링크(2026-12-21)
    const isUsed = /중고/.test(cat), gGuess = isUsed ? usedGroupOf(h1) : null;
    const pool = isUsed ? usedItems : cat === kindLabel.mill ? millAll : cat === kindLabel.acc ? accItems : cat === kindLabel.lathe ? latheAll : itemsAll;
    const same = gGuess ? pool.filter(i => i.group === gGuess) : [];
    const rel = byNewest([...same, ...(same.length >= 3 ? [] : pool.filter(i => !same.includes(i)))]).filter(i => images[i.id]).slice(0, 3);
    const relHtml = (rel.length ? `<h2>지금 판매 중인 ${isUsed ? (gGuess ? '중고 ' + gGuess : '중고 장비') : '비슷한 상품'}</h2><div class="grid">${rel.map(card).join('')}</div>` : '')
      + (isUsed ? `<p class="note">판매가 끝난 장비는 <a href="${SOLD_CAT}" rel="noopener">스마트스토어 판매완료 장비 목록</a>에서 볼 수 있습니다. 같은 기종이나 비슷한 장비를 찾아 드립니다.</p>` : '');
    const html = page({ path: f, title: `${h1} (판매 종료) | 화천이티씨`, desc: `${h1} · 지금 판매하지 않는 상품입니다. 비슷한 장비·부품 문의 ${TEL}`, h1, ...(isUsed ? { cta: CTA_USED_LIST } : {}), crumbs: [[cat, 'catalog.html'], [h1, f]],
      body: `<div class="gone"><b>지금 판매하지 않는 상품입니다.</b> 판매가 끝났거나 판매를 멈춘 상품이에요. 비슷한 장비나 부품은 <a href="catalog.html">전체 상품</a>${/중고/.test(cat) ? '이나 <a href="used-machines.html">중고기계</a>' : ''}에서 찾아보시거나 전화로 문의해 주세요.<br><b>${TELH}</b></div><div class="pd"><div class="gal">${gal}</div><div class="info"><div class="price">판매 종료</div><ul class="facts">${fixPlace(facts)}</ul><p class="act"><a class="btn tel" href="tel:0415525147">전화 문의 041-552-5147</a></p></div></div>${spec ? `<h2>상품 정보</h2>${fixPlace(spec)}` : ''}${desc ? `<h2>상세 설명</h2><div class="desc">${desc}</div>` : ''}${relHtml}` })
      .replace('<meta name="viewport"', '<meta name="robots" content="noindex,follow"><meta name="viewport"');
    await wr(f, html);
  }
}

// 허브 페이지: 중고 머시닝센터 / 선반 / 밀링·보링 / 브랜드별 / 전체 카탈로그
const usedBy = g => usedItems.filter(i => i.group === g);
const hubPage = (path, h1, title, desc, list, lead, extra = '') => page({ path, title, desc, h1, cta: CTA_USED_LIST, crumbs: [['중고기계', 'used-machines.html'], [h1, path]], extraLD: [itemLD(list)],
  body: `<p class="lead">${lead}</p><div class="grid">${[...list].sort((a, b) => a.price - b.price).map(card).join('')}</div>${extra}` });
const mc = usedBy('머시닝센터'), lt = usedBy('선반'), mb = usedBy('밀링·보링·기타 가공기');
await wr('used-machining-centers.html', hubPage('used-machining-centers.html', '중고 머시닝센터', `중고 머시닝센터 판매 ${mc.length}대${makersIn(mc).length ? ' | ' + makersIn(mc).slice(0, 3).join('·') : ''} - 화천이티씨`, fitDesc(n => `중고 머시닝센터${mmText(mc, n) ? `(${mmText(mc, n)})` : ''} ${mc.length}대 판매 중. 연식, 호기, 가격(부가세 별도), 소재지를 확인하세요.`), mc,
  `중고 머시닝센터 ${mc.length}대 목록입니다(매시간 자동 갱신). 호기는 보통 Y축 이송거리로 나눕니다(6.5호기 Y축 약 650mm, 7호기 약 700mm, 8.5호기 약 850mm). X·Y·Z 이송거리는 각 상품 페이지와 명판으로 확인해 주세요. 매물은 한 대씩이라 판매 완료된 것은 목록에서 빠집니다. 중고기계는 착불배송 또는 직접 방문(상차도) 조건입니다.`));
await wr('used-lathes.html', hubPage('used-lathes.html', '중고 선반 (CNC선반·범용선반)', `중고 선반 판매 ${lt.length}대 | CNC선반 범용선반${makersIn(lt).length ? ' ' + makersIn(lt).slice(0, 3).join('·') : ''} - 화천이티씨`, fitDesc(n => `중고 CNC선반과 범용선반${mmText(lt, n) ? `(${mmText(lt, n)})` : ''} ${lt.length}대 판매 중. 연식, 구성, 가격(부가세 별도), 소재지를 확인하세요.`), lt,
  `중고 CNC선반과 범용선반 ${lt.length}대 목록입니다(매시간 자동 갱신). 연식, 방진구·디지털스케일 등 포함 구성, 소재지는 각 상품 페이지에서 확인하세요.`));
await wr('used-milling.html', hubPage('used-milling.html', '중고 밀링·보링·기타 가공기', `중고 밀링·가공기 판매 ${mb.length}대${typesIn(mb).length ? ' | ' + typesIn(mb).slice(0, 4).join(' ') : ''} - 화천이티씨`, fitDesc(n => `중고 ${typesIn(mb).slice(0, 5).join('·') || '밀링·가공기'} ${mb.length}대 판매 중${mmText(mb, n) ? `(${mmText(mb, n)})` : ''}. 연식, 사양, 가격(부가세 별도), 소재지를 확인하세요.`), mb,
  `중고 ${millWords(mb).join(', ') || '밀링·가공기'} 등 ${mb.length}대 목록입니다(매시간 자동 갱신).`));
const brandGroups = BRAND_HUBS.map(([bn, re]) => [bn, re]);
// 브랜드 페이지(2026-12-21): 제목의 기계 종류·설명(80~120자)의 기종을 판매 중 목록에서 만든다. 판매 중인 장비가 없으면 noindex 안내 페이지로 바꾸고 사이트맵에서 뺀다.
const GW = { '머시닝센터': '머시닝센터', '선반': '선반', '밀링·보링·기타 가공기': '밀링' };
const emptyHubs = new Set();
for (const [bn, re] of brandGroups) {
  const list = usedItems.filter(i => re.test(i.name));
  const slugb = bn === '두산' ? 'doosan' : bn === '위아' ? 'wia' : 'hwacheon', f = `used-${slugb}.html`;
  if (!list.length) { emptyHubs.add(f); await wr(f, hubPage(f, `${bn} 중고 공작기계`, `${bn} 중고 공작기계 | 화천이티씨`, `지금은 판매 중인 ${bn} 중고 공작기계가 없습니다. 비슷한 장비는 중고기계 전체 목록에서 찾아보세요.`, [], `지금은 판매 중인 ${bn} 중고 공작기계가 없습니다. <a href="used-machines.html">중고기계 전체 목록</a>에서 비슷한 장비를 찾아보시거나 전화로 문의해 주세요.`).replace('<meta name="viewport"', '<meta name="robots" content="noindex,follow"><meta name="viewport"')); continue; }
  const kinds = [...new Set(list.map(i => GW[i.group] || '장비'))];
  const kw = kinds.join('·');
  const models = n => list.slice(0, n).map(i => [modelShort(i), yearOf(i) ? `${yearOf(i)}년식` : ''].filter(Boolean).join(' ')).filter(Boolean).join(', ');
  await wr(f, hubPage(f, `${bn} 중고 공작기계`, `${bn} 중고 ${kw} ${list.length}대 | 화천이티씨`,
    fitDesc(n => `${bn} 중고 ${kw} ${list.length}대 판매 중${models(n) ? `: ${models(n)}` : ''}. 연식, 사양, 가격(부가세 별도), 소재지를 확인하고 전화·문자로 문의하세요.`),
    list, `${bn} 중고 ${kw} ${list.length}대 목록입니다(매시간 자동 갱신).`));
}
// 매입 안내
await wr('sell-machines.html', page({ path: 'sell-machines.html', title: '중고 공작기계 매입 | 머시닝센터 CNC선반 밀링 주변기기 매입 문의 - 화천이티씨', desc: '중고 머시닝센터, CNC선반, 범용선반·밀링, 바이스·콤프레샤·툴홀더 등 공작기계와 주변기기 매입 문의. 기종·연식·사진을 보내 주시면 견적을 안내합니다. 041-552-5147.',
  h1: '중고 공작기계 매입 문의', cta: CTA_SELL, crumbs: [['매입 문의', 'sell-machines.html']],
  body: `<p class="lead">사용 중이거나 유휴 상태인 중고 공작기계를 매입하거나 위탁판매해 드립니다. 명판 사진과 전체 사진만 보내 주시면 국내 중고 시세를 조사해 보통 1~2일 안에 매입가를 안내합니다.</p><div class="cta"><b>가장 빠른 방법: 사진을 문자로 보내 주세요</b><br>명판 사진, 전체 사진, 소재지를 문자로 보내 주시면 됩니다.<br><a class="btn" href="sms:01054246147" data-ev="sell_sms_click">사진 문자 보내기 010-5424-6147</a> <a class="btn alt" href="tel:0415525147" data-ev="phone_click">전화 041-552-5147</a></div><h2>매입 또는 위탁판매, 고르실 수 있습니다</h2><ul><li><b>바로 매입</b>: 시세 조사 후 매입가를 제시하고, 합의되면 대금을 지급하고 반출합니다.</li><li><b>위탁판매</b>: 기계는 현장에 그대로 두고 저희가 판매합니다. 네이버 스마트스토어, 지마켓·옥션, 번개장터, 자사 홈페이지, 블로그, 해외 바이어용 영문 페이지에 동시에 올려 판매하며, 판매되면 협의한 수수료만 받습니다. 고가 장비나 급하지 않은 장비에 유리합니다.</li></ul><h2>매입 문의 품목</h2><ul><li>중고 머시닝센터(수직·수평), CNC선반, 복합기</li><li>중고 범용선반, 범용밀링, 보링기, 라우터</li><li>주변기기: 바이스, 콤프레샤, BT40·BT50 툴홀더와 공구, 보루방(드릴프레스), 집진기, 다운트랜스, 칩버켓 등</li><li>기계 본체가 아니어도 일괄 정리하실 때는 품목 목록과 사진을 함께 보내 주세요.</li></ul><h2>문의 시 알려 주실 것</h2><ul><li>제조사와 모델명, 호기, 제조연도(명판 사진)</li><li>컨트롤러(예: FANUC 0i-MC), 주요 옵션</li><li>현재 가동 여부와 상태, 소재지</li><li>전체 사진과 명판 사진, 가능하면 가동 영상</li></ul><h2>문의처</h2><div class="box"><b>${TELH}</b><br>충남 아산시 배방읍 휴대길 167, 101동 · 이메일 mohoro@naver.com</div><p>판매 중인 중고기계는 <a href="used-machines.html">중고 공작기계 판매 목록</a>에서 볼 수 있습니다.</p>` }));
// 전체 상품 카탈로그
const byKind = k => productPages.filter(p => p.kind === k).sort((a, b) => a.title.localeCompare(b.title, 'ko'));
await wr('catalog.html', page({ path: 'catalog.html', title: `전체 상품 목록 ${itemsAll.length}종 | 화천이티씨`, desc: `화천이티씨 판매 상품 전체 ${itemsAll.length}종: 중고 공작기계, 화천 범용선반·밀링 부품, 주변기기.`, h1: `전체 상품 목록 (${itemsAll.length}종)`, crumbs: [['전체 상품', 'catalog.html']],
  body: `<p class="lead">지금 판매 중인 전체 상품입니다. 매시간 자동 갱신됩니다.</p>${['used', 'lathe', 'mill', 'acc'].map(k => `<h2>${kindLabel[k]} (${byKind(k).length}종)</h2>${k === 'mill' && both.length ? `<p class="note">선반·밀링에 함께 쓰는 ${both.length}종(${both.map(i => esc(disp(i.name)).replace(/^화천기계\s*범용선반 밀링\s*/, '').replace(/\s*(?:A\/S 부품)?(?:\s*공작기계)?$/, '')).join(', ')})은 위 범용선반 부품 목록에 있습니다.</p>` : ''}<ul class="rel">${byKind(k).map(p => `<li><a href="p-${p.id}.html">${esc(p.title)}</a>${p.price >= 1000 ? ' · ' + priceShort(p) : ''}</li>`).join('')}</ul>`).join('')}` }));

// 질문형 교체 가이드 3종(2026-12-20, 네이버 AI 브리핑 보강): 하프너트·절삭유펌프·자동이송. 내용은 상품 상세설명에 적힌 것만, 가격은 판매 목록에서 매번 다시 읽는다.
{
  const live = id => itemsAll.find(i => i.id === id);
  const lk = (id, label) => { const x = live(id); return x ? `<a href="p-${id}.html">${esc(label || x.title)}</a> (${priceFlat(x)}${x.price >= 1000 ? ', 부가세 별도' : ''})` : esc(label || ''); };
  const partList = ids => { const l = ids.filter(live); return l.length ? `<ul class="rel">${l.map(id => `<li>${lk(id)}</li>`).join('')}</ul>` : ''; };
  const faqBlock = qs => `<h2>자주 묻는 질문</h2>${qs.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${a}</p></details>`).join('')}`;
  const faqLDg = (qs, url) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', url, mainEntity: qs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: strip(a) } })) });
  const SRC_NOTE = `<p class="note">이 글은 화천이티씨 스마트스토어 상품 상세설명 내용을 바탕으로 정리했습니다. 분해·조립 순서는 기계 모델과 상태에 따라 다르니, 작업 전에 기계 명판 사진과 기존 부품 사진을 보내 주시면 확인해 드립니다. 문의 ${TEL}</p>`;
  const answerBox = t => `<section class="qa" style="${QA_STYLE}" aria-label="바로 답"><p style="margin:0;line-height:1.7">${t}</p></section>`;
  const G = [
    { f: 'guide-halfnut.html', h1: '범용선반 하프너트 교체 어떻게 하나요?', title: '범용선반 하프너트 교체 어떻게 하나요? | 화천 선반 하프너트·브라켓 - 화천이티씨',
      desc: '화천 범용선반 하프너트 교체: 미리타입·인치타입 확인, 하프너트 브라켓 상태 확인, 통으로 오는 하프너트·브라켓은 반으로 잘라 설치. 화천이티씨 041-552-5147.',
      answer: '먼저 기존 리드스크류 사이즈를 재서 내 선반이 미리타입인지 인치타입인지 확인하고, 하프너트가 붙는 브라켓이 깨지지 않았는지도 같이 보세요. 저희 하프너트와 HL580용 하프너트 브라켓은 한 덩어리(통)로 발송되니, 설치할 때 반으로 잘라서 씁니다. 분해·조립 순서는 기종과 상태마다 달라서, 기계 명판 사진과 기존 하프너트·브라켓 사진을 보내 주시면 맞는 부품과 함께 확인해 드려요.',
      body: `<h2>1. 미리타입인지 인치타입인지 확인</h2><p>하프너트는 나사가공 때 리드스크류를 위아래로 잡아 주는 황동너트이고, 미리타입과 인치타입 두 가지입니다. 기존 리드스크류 사이즈를 재 보면 구별할 수 있고, 장비의 80% 이상은 미리타입입니다. 인치타입은 미리타입보다 20,000원(부가세 포함 22,000원) 비쌉니다. 확실하지 않으면 스크류 사진과 기계 명판 사진을 보내 주세요.</p>
<h2>2. 하프너트 브라켓이 깨졌는지 확인</h2><p>하프너트가 붙는 브라켓이 깨지면 하프너트만 바꿔서는 안 됩니다. HL580용 하프너트 브라켓은 통 브라켓 1개 기준이고, 하프너트(황동너트)는 별도입니다. 주문 화면의 추가상품에서 HL580용 하프너트(미리타입/인치타입)를 함께 고를 수 있습니다. 국산이며, HL580 외 기종은 기계 명판 사진을 보내 주시면 확인해 드립니다.</p>
<h2>3. 통으로 온 하프너트·브라켓은 반으로 잘라 설치</h2><p>하프너트와 HL580 하프너트 브라켓은 둘 다 한 덩어리 상태로 발송됩니다. 설치할 때 반으로 직접 절단해서 사용하세요. 직접 자르기 어려우면 추가상품에서 조립 작업(${ASM_FEE})을 골라 완제품으로 받을 수 있습니다. 하프너트 상품 사진은 HL580용이고, 그 외 기종은 문의해 주세요.</p>
<h2>리드스크류도 상했다면</h2><p>HL460X1000용 리드스크류(지름 32mm)가 있습니다. 앞쪽 끝은 사용하시는 기계에 맞춰 드릴 가공이 필요하니, 주문 전에 기계 명판과 기존 리드스크류 양쪽 끝단 사진을 보내 주세요. 다른 선반 모델은 규격이 다를 수 있습니다.</p>
<h2>관련 부품</h2>${partList(['12534381308', '13931224826', '13629668446'])}<p>체인지기어·나사변환명판 같은 다른 나사가공 부품은 <a href="guide-thread-parts.html">나사가공 부품 가이드</a>에 있습니다.</p>`,
      faq: [['하프너트는 어떤 부품인가요?', '나사가공 시 리드스크류를 위아래로 잡아 주는 황동너트 세트입니다. 미리타입과 인치타입 2가지가 있고 장비의 80% 이상은 미리타입입니다.'],
        ['하프너트 미리타입과 인치타입은 어떻게 구별하나요?', '기존 리드스크류 사이즈를 재 보면 구별됩니다. 확실하지 않으면 스크류 사진과 기계 명판 사진을 보내 주세요.'],
        ['하프너트는 반으로 잘린 상태로 오나요?', '아니요, 한 덩어리 상태로 발송됩니다. 설치할 때 반으로 직접 절단해서 사용하세요. 직접 자르기 어려우면 추가상품에서 조립 작업(${ASM_FEE})을 골라 완제품으로 받을 수 있습니다.'],
        ['하프너트 브라켓에 하프너트도 들어 있나요?', 'HL580용 하프너트 브라켓은 통 브라켓 1개이고 하프너트는 별도입니다. 주문 화면의 추가상품에서 HL580용 하프너트(미리타입/인치타입)를 함께 고를 수 있습니다.']] },
    { f: 'guide-coolant-pump.html', h1: '범용선반·밀링 절삭유펌프 교체 어떻게 하나요?', title: '범용선반·밀링 절삭유펌프 교체 어떻게 하나요? | 220V 380V 겸용 - 화천이티씨',
      desc: '범용선반·밀링 절삭유펌프 교체: 선반용·밀링용 고르기, 220V·380V 겸용 모터 결선도 확인, 새면 배관·누수방지판 확인. 화천이티씨 041-552-5147.',
      answer: '먼저 선반용인지 밀링용인지 고르세요, 저희 절삭유펌프는 선반용과 밀링용이 따로 있고 화천·남선·그 외 메이커 장비에 씁니다. 모터는 220V·380V 겸용이라, 연결하기 전에 뚜껑 안쪽 결선도를 꼭 확인한 뒤 연결하세요. 펌프를 바꿨는데도 절삭유가 새면 배관이나 누수방지판을 보시고, 맞는 펌프가 헷갈리면 기계 명판과 기존 펌프 사진을 보내 주세요.',
      body: `<h2>1. 선반용인지 밀링용인지 고르기</h2><p>선반용 절삭유펌프와 밀링용 절삭유펌프가 따로 있습니다. 둘 다 화천, 남선, 그 외 메이커 장비에 씁니다.</p>${partList(['9530057239', '9530030036'])}
<h2>2. 결선도 확인 후 연결</h2><p>220V·380V 겸용 모터입니다. 연결하기 전에 뚜껑 안쪽의 결선도를 꼭 확인한 뒤 연결하세요. 결선 작업은 기계 전원(차단기)을 내린 상태에서 하세요.</p>
<h2>3. 새는 곳이 펌프가 아니라면</h2><p>선반용 절삭유 배관세트가 있습니다. 상품 사진은 HL580용이고, 기종에 따라 파이프 길이가 다를 수 있으니 구매 전에 문의해 주세요. 밀링은 절삭유 누수방지판(절삭유판)도 있으며, 이 상품은 발송까지 2일 정도 걸립니다.</p>${partList(['12677744456', '9492164241'])}
<h2>주문 전에 보내 주시면 빨라요</h2><p>기계 명판 사진, 기존 펌프 사진, 펌프가 붙어 있는 자리 사진을 보내 주시면 맞는 부품을 확인해 드립니다.</p>`,
      faq: [['절삭유펌프는 220V와 380V 중 어느 쪽인가요?', '220V/380V 겸용 모터입니다. 연결하기 전에 뚜껑 안쪽의 결선도를 꼭 확인한 뒤 연결하세요.'],
        ['선반용과 밀링용 절삭유펌프가 다른가요?', '네, 선반용과 밀링용이 따로 있습니다. 둘 다 화천, 남선, 그 외 메이커 장비에 씁니다.'],
        ['선반 절삭유 배관은 기종마다 같나요?', '기종에 따라 파이프 길이가 다를 수 있습니다. 상품 사진은 HL580용이니 구매 전에 문의해 주세요.']] },
    { f: 'guide-power-feed.html', h1: '화천 범용밀링 자동이송이 안 될 때 어디부터 보나요?', title: '화천 범용밀링 자동이송이 안 될 때 어디부터 보나요? | 테이블·급이송·퀼 자동이송 - 화천이티씨',
      desc: '화천 범용밀링 자동이송 고장 점검: 안전핀·새들 베벨기어·자동이송 모터기어세트 순서, 급이송 안 될 때 컵기어·CF-10 베어링, 퀼 자동이송 헛돎. 화천이티씨 041-552-5147.',
      answer: '테이블 자동이송이 안 되면 기계 전원(차단기)을 내린 뒤 안전핀, 새들 베벨기어, 자동이송 모터기어세트 순서로 확인하세요. 급이송 핸들을 끝까지 올려도 급이송이 안 되면 자동이송 기어박스 안 컵기어나 CF-10 베어링이 닳았을 수 있어요. 퀼 자동이송이 작은 힘에도 헛돌면 퀼 자동이송 기어가 닳은 것이라, 왼쪽 뚜껑을 떼고 간단히 바꿀 수 있습니다.',
      body: `<h2>1. 테이블 자동이송(X·Y축)이 안 될 때</h2><ol><li>안전핀 확인</li><li>새들 베벨기어 확인</li><li>자동이송 모터기어세트 확인</li></ol><p>평기어 핀타입 구형 모터기어세트는 단종되어, 신형 키타입으로 설치해야 합니다. 새들 베벨기어는 테이블 자동이송 중 부하가 걸리면 안전핀이 먼저 부러지는 것이 맞지만, 안전핀이 강하거나 갑자기 충격이 오면 상하는 경우가 많고, 세 기어가 서로 맞물려 돌아가서 세트로 바꾸는 것을 추천합니다. 자동이송 모터 자체가 고장 났다면 신형 정품 피드모터(220V·380V 겸용)가 있습니다.</p>${partList(['12284451848', '9697156773', '13733918699'])}
<h2>2. 급이송이 안 될 때</h2><p>급이송 핸들을 최대한 위로 올려도 급이송이 안 되면 컵기어가 마모되었거나 CF-10 베어링이 마모되었을 수 있습니다. 컵기어세트는 자동이송 속도변환 기어박스 안의 소모성 부품입니다. 클러치 샤프트는 지금 15파이 신형만 생산되고 구형 20파이는 생산이 끝났습니다. 안전핀 쪽 샤프트 사이즈를 재 보면 분해하지 않고도 확인할 수 있습니다.</p>${partList(['12771393953'])}
<h2>3. 퀼 자동이송이 헛돌거나 부러졌을 때</h2><p>홀가공 때 상하 자동이송을 걸어 두면 작은 부하에도 기어가 헛도는 경우는 퀼 자동이송 기어 마모 때문이고, 왼쪽 뚜껑을 떼면 간단히 바꿀 수 있습니다. 퀼 자동이송 샤프트는 퀼을 무리하게 내리면 종종 부러집니다. 퀼 자동이송에 필요한 부품세트(M8 신주삽입그립, 레버, 로드, 푸시로드, 쉬프터, 웜기어, 기어샤프트)도 있고, 기어샤프트는 구형·신형이 있으니 주문할 때 적어 주세요.</p>${partList(['11619500873', '12048364676', '13000322411', '12982982167'])}
<h2>화천 범용선반 자동이송 레버축</h2><p>범용선반 자동이송 레버축은 곤색 도색 신형 화천 선반용입니다. 녹색 도색 구형과는 혼용되지 않는 것으로 알고 있으니, 상품의 사이즈 측정 사진과 비교해 보세요. 상품 사진은 HL460용이고 다른 기종은 문의해 주세요.</p>${partList(['12703489142'])}`,
      faq: [['화천 범용밀링 테이블 자동이송이 안 되면 무엇부터 확인하나요?', '안전핀, 새들 베벨기어, 자동이송 모터기어세트 순서로 확인하세요.'],
        ['급이송 핸들을 올려도 급이송이 안 되면 어디가 문제인가요?', '컵기어가 마모되었거나 CF-10 베어링이 마모되었을 수 있습니다.'],
        ['퀼 자동이송이 작은 힘에도 헛돌아요.', '퀼 자동이송 기어 마모 때문입니다. 왼쪽 뚜껑을 떼면 간단히 바꿀 수 있습니다.'],
        ['클러치 샤프트 구형 20파이도 구할 수 있나요?', '구형 20파이는 생산이 끝났고 지금은 15파이 신형만 생산됩니다. 안전핀 쪽 샤프트 사이즈를 재 보면 분해 없이 확인할 수 있습니다.'],
        ['자동이송 모터기어세트 구형 핀타입이 있나요?', '평기어 핀타입 구형은 단종되어 신형 키타입으로 설치해야 합니다.']] },
  ];
  for (const g of G) {
    const url = BASE + g.f;
    const art = { '@context': 'https://schema.org', '@type': 'Article', headline: g.h1, description: g.desc, inLanguage: 'ko', author: { '@type': 'Organization', name: '화천이티씨' }, publisher: { '@type': 'Organization', name: '화천이티씨', logo: { '@type': 'ImageObject', url: LOGO } }, mainEntityOfPage: url, dateModified: DATE };
    await wr(g.f, page({ path: g.f, title: g.title, desc: g.desc, h1: g.h1, crumbs: [['기술 가이드', 'guides.html'], [g.h1, g.f]], extraLD: [art, faqLDg(g.faq, url)],
      body: `${answerBox(esc(g.answer))}${g.body}${faqBlock(g.faq)}${SRC_NOTE}` }));
  }
}

// 정적 페이지 상단 메뉴 통일
for (const f of ['guide.html', 'guides.html', 'returns.html', 'guide-brake.html', 'guide-steady-rest.html', 'guide-thread-parts.html', 'guide-safety-cover.html', 'guide-lathe-tips.html', 'guide-milling-tips.html']) {
  try { const t = await fs.readFile(`${OUT}/${f}`, 'utf8'); let n = disp(t).replace(/<script type="application\/ld\+json">\{"@context":"https:\/\/schema\.org","@type":"LocalBusiness"[^<]*<\/script>/, ld(orgLD)).replace(/<header class="top">[\s\S]*?<\/header>/, nav).replace(/<footer>[\s\S]*?<\/footer>/, foot); if (!n.includes('og:image')) n = n.replace('<link rel="stylesheet"', headExtra('', '', LOGO) + '<link rel="stylesheet"'); { const si = shareImg(f, n); if (si) n = n.replace(/(property="og:image" content=")[^"]*/, (_, h) => h + esc(si)); } n = inject(f, n); if (n !== t) await fs.writeFile(`${OUT}/${f}`, n); } catch { /* 없는 파일 */ }
}

// 구글 판매자 센터 피드 (전체 상품: 신품 부품 + 중고기계 + 주변기기)
// 2026-12-26: 글에 남은 숫자 문자표기(&#43; 등)를 풀어서 넣는다. 피드 설명에 '&#43;'가 글자 그대로 나가던 문제
const cleanDesc = t => disp(unent(t)).replace(/구매자\s*차량\s*상차/g, '상차').replace(/(?:(?:가격|금액|개당)\s*[:：]?\s*)?[\d,]+\s*(?:만원|원)?\s*\(?\s*vat\s*별도가?\s*\)?/gi, ' ').replace(/(문의[:：]?\s*)?화천이티씨\s*041-552-5147\s*\/\s*모바일\s*010-5424-6147/g, ' ').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim();
const clean = s => String(s).replace(/[\t\r\n]+/g, ' ').trim();
const hdr = ['id', 'title', 'description', 'link', 'image_link', 'additional_image_link', 'availability', 'price', 'condition', 'brand', 'mpn', 'identifier_exists', 'product_type', 'product_highlight', 'custom_label_0'];
const feedRows = [];
for (const i of itemsAll) {
  const e = E(i), k = kindOf(i), c = cond(i);
  const imgsF0 = (e.images && e.images.length ? e.images : (images[i.id] ? [images[i.id].replace(/\?type=.*$/, '')] : []));
  const ov = feedImgOverride[i.id];
  const imgsF = ov ? [ov, ...imgsF0.filter(u => u !== ov)] : imgsF0;
  if (i.price < 1000 || !imgsF.length) continue;
  const brand = brandOf(i) || '화천이티씨', model = modelOfItem(i);
  const yr = e.year || (i.name.match(/((?:19|20)\d\d)년/) || [])[1];
  const t = clean(i.title).slice(0, 150);
  const lead = c === 'used' ? `${t}. 중고${yr ? ' ' + yr + '년식' : ''} 공작기계·장비입니다.` : k === 'lathe' ? `${t}. 화천기계 범용선반 A/S 부품입니다.` : k === 'mill' ? `${t}. 화천기계 범용밀링 A/S 부품입니다.` : `${t}. 공작기계 주변기기입니다.`;
  const d = clean(`${lead} ${cleanDesc(splitNotice(e.text)[0]).slice(0, 600)} 문의 ${TEL}`).slice(0, 4900);
  const hl = [c === 'used' ? `중고${yr ? ' ' + yr + '년식' : ''}` : '신품', ...(e.specs || []).filter(([a, b]) => !/가격|금액|vat/i.test(a + b)).slice(0, 4).map(([a, b]) => unent(`${a}: ${b}`).slice(0, 140)), '충남 아산 화천이티씨 041-552-5147'].slice(0, 6);
  const ptype = c === 'used' ? `중고 공작기계 > ${i.group}` : k === 'acc' ? `공작기계 주변기기 > ${i.group}` : `공작기계 부품 > ${k === 'lathe' ? '범용선반' : '범용밀링'}`;
  feedRows.push([`hc-${i.id}`, t, d, `${BASE}p-${i.id}.html`, imgsF[0], imgsF.slice(1, 6).join(','), 'in_stock', `${i.price} KRW`, c, brand, model || '', 'no', ptype, hl.join('|'), c === 'used' ? 'used' : k]);
}
await wr('feed.tsv', [hdr.join('\t'), ...feedRows.map(r => r.map(clean).join('\t'))].join('\n'));

// 404 페이지(2026-12-21): GitHub Pages가 없는 주소에 자동으로 보여 준다. 하위 경로에서도 링크·CSS가 맞게 <base href="/">.
await wr('404.html', page({ path: '404.html', title: '페이지를 찾을 수 없습니다 | 화천이티씨', desc: '찾으시는 페이지가 없습니다. 화천 범용선반·밀링 부품과 중고 공작기계는 전체 상품 목록에서 찾아보세요.', h1: '찾으시는 페이지가 없습니다', crumbs: [],
  body: `<p class="lead">주소가 바뀌었거나 판매가 끝난 상품일 수 있어요. 아래에서 다시 찾아보시거나 전화·문자로 문의해 주세요.</p><p class="act"><a class="btn" href="catalog.html">전체 상품 보기</a> <a class="btn" href="used-machines.html">중고기계 보기</a> <a class="btn alt" href="lathe-parts.html">범용선반 부품</a> <a class="btn alt" href="milling-parts.html">범용밀링 부품</a> <a class="btn alt" href="index.html">처음으로</a></p><div class="box">판매가 끝난 중고 장비는 <a href="${SOLD_CAT}" rel="noopener">스마트스토어 판매완료 장비</a>에서 볼 수 있습니다. 문의 <b>${TELH}</b></div>` })
  .replace('<meta charset="utf-8">', '<meta charset="utf-8"><base href="/">').replace(/<link rel="canonical"[^>]*>/, '').replace('<meta name="viewport"', '<meta name="robots" content="noindex"><meta name="viewport"'));

// 사이트맵
const staticPages = ['', 'lathe-parts.html', 'milling-parts.html', 'models.html', 'used-machines.html', 'used-machining-centers.html', 'used-lathes.html', 'used-milling.html', 'accessories.html', 'catalog.html', 'sell-machines.html', 'faq.html', 'guide.html', 'guides.html', 'returns.html',
  ...models.map(x => `model-${x.toLowerCase()}.html`), 'guide-brake.html', 'guide-steady-rest.html', 'guide-thread-parts.html', 'guide-safety-cover.html', 'guide-lathe-tips.html', 'guide-milling-tips.html', 'guide-halfnut.html', 'guide-coolant-pump.html', 'guide-power-feed.html',
  'used-doosan.html', 'used-hwacheon.html', 'used-wia.html'];
const allUrls = [...staticPages.filter(p => !emptyHubs.has(p)), ...productPages.map(p => `p-${p.id}.html`)];
const existing = []; for (const p of allUrls) { if (p === '') { existing.push(p); continue; } try { await fs.access(`${OUT}/${p}`); existing.push(p); } catch { /* 없는 허브 제외 */ } }
await wr('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${(await sitemapRows(OUT, existing.map(p => BASE + p), DATE)).join('\n')}\n</urlset>\n`);
await wr('indexnow-urls.json', JSON.stringify(existing.map(p => BASE + p)));

// llms.txt
// 2026-12-15: AI가 상품을 바로 추천할 수 있게 목록마다 가격(부가세 별도)·연식·소재지를 한 줄로 붙인다. 가격은 날짜 기준이며 스마트스토어 결제가는 부가세 포함.
function llmsLists() {
  const ln = p => `- [${p.title}](${BASE}p-${p.id}.html): ${[p.cond === 'used' ? `중고${p.yr ? ` ${p.yr}년식` : ''}` : '신품', p.model ? `모델 ${p.model}` : '', p.place ? `소재지 ${p.place}` : '', p.price >= 1000 ? `${priceText(p).replace(/ \((.+)\)$/, ', $1')} (부가세 별도${unitOf(p.id) ? ', ' + unitOf(p.id) : ''})` : '가격 문의', p.cond !== 'used' && gmkUrl(p.id) ? `G마켓 ${gmkUrl(p.id)}` : ''].filter(Boolean).join(' · ')}`;
  const sec = (title, list) => { const by = {}; for (const p of list) (by[p.group || '기타'] = by[p.group || '기타'] || []).push(p); return `## ${title} (${list.length}개)\n` + Object.entries(by).map(([g, l]) => `### ${g} (${l.length}개)\n${l.sort((a, b) => a.price - b.price).map(ln).join('\n')}`).join('\n\n'); };
  const K = k => productPages.filter(p => p.kind === k);
  return [`가격은 ${DATE} 기준 부가세 별도 금액이며, 스마트스토어에서는 부가세 포함가로 결제됩니다. 재고·가격은 바뀔 수 있으니 상품 페이지에서 확인해 주세요. 중고기계는 현장판매조건(직접 방문 확인 후 구매)이며 상차도 또는 착불 배송입니다.`,
    sec('중고 공작기계·장비', K('used')), sec('화천 범용선반 A/S 부품', K('lathe')), sec('화천 범용밀링 A/S 부품', K('mill')), sec('공작기계 주변기기', K('acc'))].join('\n\n');
}
await wr('llms.txt', `# 화천이티씨\n> 화천기계 범용선반·범용밀링 A/S 부품 판매, 중고 공작기계(머시닝센터·CNC선반·선반·밀링) 판매·매입, 공작기계 수리 (충남 아산). 문의 ${TEL}\n\n- 스마트스토어: ${STORE}\n- 주소: 충남 아산시 배방읍 휴대길 167, 101동\n- 전체 상품 목록: ${BASE}catalog.html\n- 블로그: ${BLOG}\n- 실적: ${PROOF}. 화천기계 범용선반·범용밀링 부품 ${partCount}종 취급.\n- 갱신일: ${DATE}\n\n## 주요 페이지\n- [중고 머시닝센터](${BASE}used-machining-centers.html)\n- [중고 선반(CNC선반·범용선반)](${BASE}used-lathes.html)\n- [중고 밀링·보링·기타](${BASE}used-milling.html)\n- [중고 공작기계 매입 문의](${BASE}sell-machines.html)\n- [화천 범용선반 부품](${BASE}lathe-parts.html)\n- [화천 범용밀링 부품](${BASE}milling-parts.html)\n- [모델별 부품 HL380~HL950](${BASE}models.html)\n- [공작기계 주변기기](${BASE}accessories.html)\n- [자주 묻는 질문](${BASE}faq.html)\n- [주문 가이드](${BASE}guide.html)\n- [배송·반품·교환](${BASE}returns.html)\n\n## AI 비서로 주문하는 방법\n- 신품 부품: 각 상품 페이지의 스마트스토어 링크에서 구매합니다. 네이버 로그인이 안 되는 AI 비서는 아래 목록의 G마켓 링크에서 구매하거나 전화로 주문합니다. G마켓 가격은 G마켓 표시 금액이 기준입니다.\n- 전화 주문: ${TEL}. 알려 주실 것: 기계 기종(명판의 모델명), 상품명, 수량, 손님 이름과 연락처, 배송지.\n- 기종이 맞는지 확실하지 않으면 주문 전에 기계 명판 사진과 기존 부품 사진으로 확인합니다.\n- 중고기계: 온라인 결제 대신 전화로 상태와 일정을 확인한 뒤 현장에서 보고 구매합니다.\n\n${llmsLists()}\n`);

if (process.env.SUM_LOG) await fs.writeFile(process.env.SUM_LOG, SUM_OUT.join('\n') + '\n');
console.log(LD_ERR.length ? `::error::JSON-LD 파싱 오류 ${LD_ERR.length}건: ${[...new Set(LD_ERR)].join(', ')}` : 'json-ld ok');
console.log(JSON.stringify({ products: rows.length, pages: productPages.length, latheAll: latheAll.length, millAll: millAll.length, used: usedItems.length, acc: accItems.length, feed: feedRows.length, urls: existing.length, date: DATE }));
