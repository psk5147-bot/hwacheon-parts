/* 상품 사진 크게 보기 (2026-12-14): 사진을 누르면 화면 가득, 좌우로 넘기기(스와이프), 두 손가락 확대, 닫기 버튼·바깥 누르면 닫힘.
   작은 사진을 누르면 위 대표 사진도 그 사진으로 바뀜. build.mjs·build-en.mjs가 상품 페이지에 넣는다. */
(function () {
  var g = document.querySelector('.gal'); if (!g) return;
  var imgs = [].slice.call(g.querySelectorAll('img')); if (!imgs.length) return;
  var en = document.documentElement.lang === 'en';
  var T = en ? { close: 'Close', prev: 'Previous photo', next: 'Next photo', open: 'View larger' } : { close: '닫기', prev: '이전 사진', next: '다음 사진', open: '크게 보기' };
  var srcs = imgs.map(function (im) { return im.getAttribute('src'); });
  var big = function (u) { return u.replace(/\?type=w\d+$/, ''); };
  var css = '.gal img{cursor:zoom-in}' +
    '.lb{position:fixed;inset:0;z-index:9999;background:rgba(5,14,34,.96);display:none;font-family:"GmarketSans",sans-serif;font-weight:700}' +
    '.lb.on{display:block}' +
    '.lb .tr{position:absolute;inset:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch}' +
    '.lb .tr::-webkit-scrollbar{display:none}' +
    '.lb .sl{flex:0 0 100%;width:100%;height:100%;scroll-snap-align:center;scroll-snap-stop:always;display:flex;align-items:center;justify-content:center;touch-action:pan-x pan-y pinch-zoom}' +
    '.lb .sl img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;border-radius:0;margin:0;background:transparent;-webkit-user-select:none;user-select:none}' +
    '.lb button{position:absolute;border:0;cursor:pointer;font:inherit;color:#0b2a6b;background:#ffd23c;border-radius:999px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,.35)}' +
    '.lb .x{top:max(12px,env(safe-area-inset-top));right:12px;height:44px;padding:0 16px;font-size:16px}' +
    '.lb .pv,.lb .nx{top:50%;width:48px;height:48px;margin-top:-24px;font-size:26px;line-height:1}' +
    '.lb .pv{left:10px}.lb .nx{right:10px}' +
    '.lb .ct{position:absolute;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);color:#fff;background:rgba(0,0,0,.45);padding:6px 14px;border-radius:999px;font-size:15px}' +
    '@media(max-width:640px){.lb .pv,.lb .nx{width:40px;height:40px;margin-top:-20px;font-size:22px;opacity:.85}}' +
    'body.lbopen{overflow:hidden}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var lb = document.createElement('div'); lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', T.open);
  var tr = document.createElement('div'); tr.className = 'tr';
  srcs.forEach(function (u, i) { var s = document.createElement('div'); s.className = 'sl'; var im = document.createElement('img'); im.alt = imgs[i].alt || ''; im.decoding = 'async'; im.dataset.src = big(u); im.dataset.fb = u; im.onerror = function () { if (this.src !== this.dataset.fb) this.src = this.dataset.fb; }; s.appendChild(im); tr.appendChild(s); });
  var x = document.createElement('button'); x.className = 'x'; x.type = 'button'; x.textContent = '✕ ' + T.close; x.setAttribute('aria-label', T.close);
  var pv = document.createElement('button'); pv.className = 'pv'; pv.type = 'button'; pv.textContent = '‹'; pv.setAttribute('aria-label', T.prev);
  var nx = document.createElement('button'); nx.className = 'nx'; nx.type = 'button'; nx.textContent = '›'; nx.setAttribute('aria-label', T.next);
  var ct = document.createElement('div'); ct.className = 'ct';
  lb.appendChild(tr); lb.appendChild(x); if (srcs.length > 1) { lb.appendChild(pv); lb.appendChild(nx); lb.appendChild(ct); }
  document.body.appendChild(lb);
  var cur = 0, last = null;
  var load = function (i) { var im = tr.children[i] && tr.children[i].firstChild; if (im && !im.getAttribute('src')) im.src = im.dataset.src; };
  var show = function (i) { cur = (i + srcs.length) % srcs.length; [cur - 1, cur, cur + 1].forEach(function (k) { if (k >= 0 && k < srcs.length) load(k); }); ct.textContent = (cur + 1) + ' / ' + srcs.length; };
  var go = function (i, smooth) { show(i); tr.scrollTo({ left: cur * tr.clientWidth, behavior: smooth ? 'smooth' : 'auto' }); };
  var setMain = function (i) { if (!i && imgs[0].getAttribute('src') === srcs[0]) return; imgs[0].src = srcs[i]; imgs.forEach(function (im, k) { if (k) im.style.outline = (srcs[k] === srcs[i] ? '3px solid #ffd23c' : ''); }); };
  var open = function (i) { last = document.activeElement; lb.classList.add('on'); document.body.classList.add('lbopen'); go(i, false); requestAnimationFrame(function () { go(i, false); }); x.focus(); };
  var close = function () { lb.classList.remove('on'); document.body.classList.remove('lbopen'); setMain(cur); if (last && last.focus) last.focus(); };
  var t; tr.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(function () { var i = Math.round(tr.scrollLeft / tr.clientWidth); if (i !== cur) show(i); }, 60); }, { passive: true });
  x.onclick = close; pv.onclick = function () { go(cur - 1, true); }; nx.onclick = function () { go(cur + 1, true); };
  tr.addEventListener('click', function (e) { if (e.target.tagName !== 'IMG') close(); });
  document.addEventListener('keydown', function (e) { if (!lb.classList.contains('on')) return; if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') go(cur - 1, true); else if (e.key === 'ArrowRight') go(cur + 1, true); });
  window.addEventListener('resize', function () { if (lb.classList.contains('on')) go(cur, false); });
  imgs.forEach(function (im, i) {
    im.tabIndex = 0; im.setAttribute('role', 'button'); im.setAttribute('aria-label', (im.alt || '') + ' ' + T.open);
    var act = function () { var k = i ? i : srcs.indexOf(imgs[0].getAttribute('src')); if (i) setMain(i); open(k < 0 ? 0 : k); };
    im.addEventListener('click', act);
    im.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
  });
})();
