// 깍두기 대화창. 열쇠는 주소의 # 뒤로만 받아 이 브라우저에 저장한다(이 파일에는 없음). 글은 AES-GCM으로 잠가서 오간다.
(async () => {
  const $ = (i) => document.getElementById(i), LS = localStorage;
  const h = location.hash.slice(1); if (/^kk[0-9a-f]{36}\.[\w-]{43}$/.test(h)) { LS.setItem('kk.key', h); history.replaceState(null, '', location.pathname); }
  addEventListener('hashchange', () => location.reload());
  const saved = LS.getItem('kk.key');
  if (!saved) { $('wait').textContent = '아직 연결이 안 됐어요. 형록이에게 "깍두기 창 연결해 줘"라고 말씀해 주세요.'; $('x').disabled = $('send').disabled = $('pick').disabled = true; return; }
  const [topic, k64] = saved.split('.'), BASE = 'https://ntfy.sh/' + topic, NS = 'kk.' + topic.slice(2, 10) + '.';
  const b64d = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const b64e = (u) => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const key = await crypto.subtle.importKey('raw', b64d(k64), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const seal = async (o) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(o)))), r = new Uint8Array(12 + c.length); r.set(iv); r.set(c, 12); return r; };
  const unseal = async (u) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12))));
  // 사진은 IndexedDB, 글은 localStorage
  const db = await new Promise((ok) => { const r = indexedDB.open(NS + 'img', 1); r.onupgradeneeded = () => r.result.createObjectStore('i'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }), mem = {};
  const putImg = (id, b) => { mem[id] = b; if (db) try { db.transaction('i', 'readwrite').objectStore('i').put(b, id); } catch {} };
  const getImg = (id) => mem[id] || !db ? Promise.resolve(mem[id]) : new Promise((ok) => { const r = db.transaction('i').objectStore('i').get(id); r.onsuccess = () => ok(r.result); r.onerror = () => ok(); });
  let ms = []; try { ms = JSON.parse(LS.getItem(NS + 'msgs')) || []; } catch {}
  const save = () => { while (ms.length > 400) { const o = ms.shift(); if (o.img && db) db.transaction('i', 'readwrite').objectStore('i').delete(o.id); } LS.setItem(NS + 'msgs', JSON.stringify(ms)); };
  const hm = (t) => new Date(t).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' }), day = (t) => new Date(t).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });
  function linkify(el, s) {
    let p = 0; for (const m of s.matchAll(/https?:\/\/[\x21-\x7e]+|(?<![\w@.])(?:[a-z0-9-]+\.)+(?:com|kr|net|org)\/[\x21-\x7e]*/gi)) { const u = m[0].replace(/[).,!?"'\]]+$/, ''); el.append(s.slice(p, m.index)); const a = document.createElement('a'); a.href = /^http/i.test(u) ? u : 'https://' + u; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = u; el.append(a); p = m.index + u.length; } el.append(s.slice(p));
  }
  const urls = {}, nodes = {};
  const bottom = () => { $('log').scrollTop = 1e9; };
  function draw() {
    const near = $('log').scrollHeight - $('log').scrollTop - $('log').clientHeight < 200, L = $('list'), out = []; let d = '';
    if (!ms.length) { const e = document.createElement('div'); e.className = 'm k'; const b = document.createElement('div'); b.className = 'b'; b.textContent = '아버지, 깍두기예요.\n아래 칸에 쓰시고 보내기를 누르시면 돼요.'; e.append(b); out.push(e); }
    for (const m of ms) {
      const dd = day(m.ts); if (dd !== d) { d = dd; const e = document.createElement('div'); e.className = 'day'; e.textContent = dd; out.push(e); }
      const sig = [m.ts, m.st, m.src].join(); let n = nodes[m.id];
      if (!n || n.sig !== sig) {
        const e = document.createElement('div'); e.className = 'm ' + m.d; e.dataset.id = m.id; const b = document.createElement('div'); b.className = 'b' + (m.img ? ' p' : '');
        if (m.img) { const i = document.createElement('img'); i.alt = m.d === 'f' ? '내가 보낸 사진' : '깍두기가 보낸 사진'; i.onload = () => { if (Date.now() - drawnAt < 3000) bottom(); }; if (urls[m.id]) i.src = urls[m.id]; else getImg(m.id).then((x) => { if (x) i.src = urls[m.id] = URL.createObjectURL(x); else b.textContent = '[사진] 지금은 볼 수 없어요.'; }); i.onclick = () => { $('big').firstChild.src = i.src; $('big').style.display = 'flex'; }; b.append(i); } else linkify(b, m.text || '');
        const t = document.createElement('div'); t.className = 't'; t.textContent = (m.src === 'phone' ? '폰에서\n' : '') + (m.st === 'sending' ? '보내는 중' : hm(m.ts)); t.style.whiteSpace = 'pre';
        if (m.st === 'fail') { t.textContent = '안 갔어요 '; const r = document.createElement('button'); r.textContent = '다시 보내기'; r.onclick = () => push(m); t.append(r); }
        e.append(b, t); n = nodes[m.id] = { e, sig };
      } out.push(n.e);
    }
    L.replaceChildren(...out); if (near || !drawnAt) { drawnAt = Date.now(); bottom(); }
  }
  let drawnAt = 0;
  // 기다림 표시
  let waitAt = 0; const lastMine = () => [...ms].reverse().find((m) => m.d === 'f' && m.src === 'pc');
  function waiting() { const m = lastMine(), w = $('wait'); let s = '';
    if (m && waitAt && m.st !== 'fail') { if (m.st === 'sent' && Date.now() - waitAt > 60000) s = '글은 보냈어요. 가게 컴퓨터가 쉬고 있어서 켜지면 바로 볼게요.'; else if (Date.now() - waitAt < 900000) s = '깍두기가 보고 있어요…'; }
    if (w.textContent !== s) { w.textContent = s; bottom(); } }
  setInterval(waiting, 2000);
  // 알림: 소리 + 창 제목
  let ac, unread = 0, blink; const wake = () => { ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); }; addEventListener('pointerdown', wake); addEventListener('keydown', wake);
  function ding() { try { wake(); [[660, 0], [880, .18]].forEach(([f, t]) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.connect(g).connect(ac.destination); const s = ac.currentTime + t; g.gain.setValueAtTime(.0001, s); g.gain.exponentialRampToValueAtTime(.35, s + .02); g.gain.exponentialRampToValueAtTime(.0001, s + .5); o.start(s); o.stop(s + .55); }); } catch {} }
  function alertNew() { ding(); if (document.hasFocus()) return; unread++; clearInterval(blink); let on = 1; const f = () => { document.title = (on = !on) ? '깍두기' : `(${unread}) 깍두기 답이 왔어요`; }; f(); blink = setInterval(f, 1000); navigator.setAppBadge?.(unread).catch(() => {}); }
  const calm = () => { unread = 0; clearInterval(blink); document.title = '깍두기'; navigator.clearAppBadge?.().catch(() => {}); }; addEventListener('focus', calm);
  // 보내기
  // 올리기는 우리 우편함(Apps Script)으로, 받기는 ntfy로. ntfy는 웹페이지에서 올리는 것을 막는다
  const RELAY = 'https://script.google.com/macros/s/AKfycbwvQGyOWeDa_o5qGQdCn8LHxIYAoK_bxTq_lEnopPay3yZKQk7VRUIoMFpe7J_llb_MUQ/exec', TOK = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('kkrelay|' + saved)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  async function post(o) {
    const s = b64e(await seal(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), n = Math.ceil(s.length / 90000), id = o.id || nid();
    for (let i = 0; i < n; i++) for (let k = 0; ; k++) { try { const r = await fetch(RELAY, { method: 'POST', body: JSON.stringify({ k: TOK, op: 'put', id, n, i, d: s.slice(i * 90000, (i + 1) * 90000) }), signal: AbortSignal.timeout(45000) }); const j = await r.json(); if (!j.ok) throw new Error(j.err); break; } catch (e) { if (k >= 2) throw e; await new Promise((r) => setTimeout(r, 1500)); } }
  }
  let chain = Promise.resolve();
  const push = (m, rs) => chain = chain.then(async () => {
    if (!rs) { m.st = 'sending'; draw(); }
    try { const o = { t: 'msg', id: m.id, d: 'f', src: 'pc', ts: m.ts }; if (rs) o.rs = 1; if (m.img) { const b = await getImg(m.id); if (!b) return; o.img = b64e(new Uint8Array(await b.arrayBuffer())); } else o.text = m.text; m.tried = Date.now(); await post(o); if (m.st !== 'got') m.st = 'sent'; } catch { if (m.st !== 'got') m.st = 'fail'; }
    save(); draw(); waiting();
  });
  function nid() { return 'c' + crypto.randomUUID().replace(/-/g, '').slice(0, 20); }
  let pics = [];
  function drawPics() { $('pics').replaceChildren(...pics.map((p) => { const d = document.createElement('div'), i = new Image(), b = document.createElement('button'); i.src = p.u; i.alt = '보낼 사진'; b.type = 'button'; b.textContent = '빼기'; b.onclick = () => { pics = pics.filter((x) => x !== p); drawPics(); }; d.append(i, b); return d; })); }
  async function addPics(files) {
    for (const f of files) { if (!f.type.startsWith('image/')) continue; if (pics.length >= 10) { alert('사진은 한 번에 10장까지 보낼 수 있어요.'); break; }
      try { const bm = await createImageBitmap(f); let px = 1600, b; do { const s = Math.min(1, px / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0, c.width, c.height); b = await new Promise((r) => c.toBlob(r, 'image/jpeg', .82)); px *= .75; } while (b.size > 1.3e6); pics.push({ b, u: URL.createObjectURL(b) }); drawPics(); } catch { alert('이 사진은 열 수가 없어요. 화면 캡처로 보내 주세요.'); } }
    $('x').focus();
  }
  function send() {
    const x = $('x'), text = x.value.trim(); if (!text && !pics.length) return; x.value = ''; size(); let t = Date.now();
    const add = [...(text ? [{ text }] : []), ...pics.map((p) => ({ img: 1, p }))].map((a) => { const m = { id: nid(), d: 'f', src: 'pc', ts: t++, st: 'sending' }; if (a.img) { m.img = 1; putImg(m.id, a.p.b); } else m.text = a.text; return m; });
    pics = []; drawPics(); ms.push(...add); save(); waitAt = Date.now(); drawnAt = 0; draw(); waiting(); add.forEach((m) => push(m)); x.focus();
  }
  // 한글은 Enter가 조합 끝내기와 겹쳐 두 번 오므로 조합 중 Enter는 넘기고, 뒤이어 오는 진짜 Enter(또는 줄바꿈 입력)에서 한 번만 보낸다
  let shift = false; const x = $('x'), size = () => { x.style.height = '60px'; x.style.height = Math.min(220, Math.max(60, x.scrollHeight + 4)) + 'px'; };
  x.addEventListener('keydown', (e) => { shift = e.shiftKey; if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); if (!e.repeat) send(); } });
  x.addEventListener('beforeinput', (e) => { if ((e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') && !shift && !e.isComposing) { e.preventDefault(); send(); } });
  x.addEventListener('input', size); $('f').addEventListener('submit', (e) => { e.preventDefault(); send(); });
  $('pick').onclick = () => $('file').click(); $('file').onchange = (e) => { addPics([...e.target.files]).then(() => { e.target.value = ''; }); };
  addEventListener('paste', (e) => { const fs = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/')); if (fs.length) { e.preventDefault(); addPics(fs); } });
  addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('drag'); }); addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('drag'); });
  addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('drag'); addPics([...e.dataTransfer.files]); });
  $('big').onclick = () => { $('big').style.display = 'none'; }; addEventListener('keydown', (e) => { if (e.key === 'Escape') $('big').style.display = 'none'; });
  // 받기
  function add(m, live) {
    const old = ms.find((y) => y.id === m.id); if (old) return false;
    const o = { id: m.id, d: m.d === 'f' ? 'f' : 'k', ts: Number(m.ts) || Date.now() }; if (m.src) o.src = m.src; if (o.d === 'f' && m.src === 'pc') o.st = 'got';
    if (m.img) { o.img = 1; putImg(o.id, new Blob([b64d(m.img)], { type: 'image/jpeg' })); } else o.text = String(m.text || '');
    ms.push(o); ms.sort((a, b) => a.ts - b.ts); if (o.d === 'k' && live) { waitAt = 0; alertNew(); } return true;
  }
  async function handle(ev) {
    let u; if (ev.attachment) { if (!/^https:\/\/ntfy\.sh\/file\//.test(ev.attachment.url)) return; const r = await fetch(ev.attachment.url); if (!r.ok) return; u = new Uint8Array(await r.arrayBuffer()); } else u = b64d(ev.message || '');
    const m = await unseal(u); let ch = false;
    if (m.t === 'msg') ch = add(m, Date.now() / 1000 - ev.time < 600); else if (m.t === 'hist') for (const i of m.items) ch = add(i, false) || ch;
    else if (m.t === 'ack') for (const y of ms) if (m.ids.includes(y.id) && y.st !== 'got') { y.st = 'got'; ch = true; }
    if (ch) { save(); draw(); waiting(); }
  }
  let es, beat = 0, q = Promise.resolve();
  function connect() {
    es?.close(); beat = Date.now(); const at = Number(LS.getItem(NS + 'at')) || 0; if (!at || Date.now() - at > 9e6) { const k = [...ms].reverse().find((m) => !['sent', 'fail', 'sending'].includes(m.st)), since = k ? k.ts : 0; setTimeout(() => post({ t: 'hi', since }).catch(() => {}), 5000); } LS.setItem(NS + 'at', Date.now()); const last = LS.getItem(NS + 'ev'); es = new EventSource(BASE + '/sse?since=' + (last || '12h'));
    es.onopen = () => { beat = Date.now(); $('net').textContent = ''; }; es.addEventListener('keepalive', () => { beat = Date.now(); LS.setItem(NS + 'at', beat); });
    es.onmessage = (e) => { beat = Date.now(); const ev = JSON.parse(e.data); q = q.then(() => handle(ev)).catch(() => {}).then(() => { LS.setItem(NS + 'ev', ev.id); LS.setItem(NS + 'at', Date.now()); }); };
    es.onerror = () => { es.close(); $('net').textContent = '다시 연결하고 있어요'; beat = Date.now() - 98000; };
  }
  setInterval(() => { if (Date.now() - beat > 110000) connect(); }, 5000); addEventListener('online', connect);
  // 맥이 아직 못 받은 글은 10분마다 다시 보냄(맥은 같은 글을 두 번 넣지 않음). 2시간 반 넘게 닫혀 있었으면 connect()가 빠진 대화를 달라고 함(ntfy 사진 보관이 3시간이라)
  const again = () => { for (const m of ms) if (m.d === 'f' && m.src === 'pc' && ['sent', 'sending', 'fail'].includes(m.st) && Date.now() - (m.tried || m.ts) > 600000 && Date.now() - m.ts < 7 * 864e5) push(m, 1); };
  draw(); connect(); setTimeout(() => q.then(again), 8000); setInterval(again, 60000);
  x.focus();
})();
