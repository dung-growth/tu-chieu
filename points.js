/* Tứ Chiếu: điểm (bật khi /api/config có points: true, tức POINTS_ON=1 trên Vercel).
   - 100 người đăng nhập đầu tiên được tặng 100 điểm (người sau 20). Điểm là quà, không mua bán.
   - Giá ghi ngay trên từng nút. Món từ 10 điểm hỏi lại trước khi tiêu. AI lỗi thì không trừ (máy chủ chỉ trừ khi đã có chữ).
   - Máy chủ (api/luangiai.js + SQL points_cost) mới là nơi quyết định giá thật; ở đây chỉ để hiện và hỏi lại. */
(() => {
  const $ = s => document.querySelector(s), UI = window.TCUI;
  if (!UI) return;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const PRICE = { hoi: 2, ky: 3, sau: 10, hop: 25, chuong: 5, ke: 1 };
  const NAME = { tong: 'viết luận giải', hoi: 'hỏi một câu', ky: 'viết kỹ hơn', sau: 'luận sâu', hop: 'Hợp nhau', chuong: 'mở một chương', full: 'mở hết các chương', ke: 'kể thêm' };
  const FREE_ANON = new Set(['tong', 'ke']);
  // giống reasonOf trong api/luangiai.js
  function reasonOf(b) {
    const brief = String(b.brief || '');
    if (b.action === 'unlock_all') return 'full';
    if (b.mode === 'ke') return 'ke';
    if (b.mode === 'chuong') return 'chuong';
    if (b.mode === 'hd') return 'sau';
    if (b.mode === 'qm-menh') return 'sau';
    if (b.mode === 'qm-hoi') return b.long ? 'ky' : 'hoi';
    if (/SO SÁNH ĐỘ HỢP|người thứ hai/i.test(brief + ' ' + (b.question || ''))) return 'hop';
    if (b.question) return b.que ? (b.long ? 'ky' : 'hoi') : b.style !== 'thay' ? 'ky' : 'hoi';
    return 'tong';
  }
  const S = { balance: null, rank: null, granted: null, unlocked: new Set(), freeUsed: false, keToday: 0, wanted: false, left: null };
  const A = () => window.TCAUTH;
  const logged = () => !!(A() && A().user());
  const ckey = () => { const s = UI.saved(); return s && A() ? A().ckey(s) : ''; };

  /* ---------- hộp thoại nhỏ (không dùng confirm() của trình duyệt) ---------- */
  function dialog(html, buttons) {
    return new Promise(done => {
      const d = document.createElement('div'); d.className = 'pts-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
      d.innerHTML = `<div class="pts-bg"></div><div class="pts-card">${html}<div class="pts-btns">${buttons.map((b, i) => `<button type="button" class="${b.primary ? 'btn-primary' : 'btn-ghost'}" data-i="${i}">${esc(b.t)}</button>`).join('')}</div></div>`;
      const close = v => { d.remove(); document.removeEventListener('keydown', key); done(v); };
      const key = e => { if (e.key === 'Escape') close(null); };
      d.querySelector('.pts-bg').onclick = () => close(null);
      d.querySelectorAll('[data-i]').forEach(b => b.onclick = () => close(buttons[+b.dataset.i].v));
      document.addEventListener('keydown', key); document.body.append(d);
      (d.querySelector('.btn-primary') || d.querySelector('button')).focus();
    });
  }
  const stop = msg => Object.assign(new Error(msg), { points: true });
  function giftLine() {
    if (S.left == null) return '<p class="pts-gift">Đăng nhập để nhận điểm dùng các phần đọc kỹ.</p>';
    return S.left > 0 ? `<p class="pts-gift"><b>${S.left}/100 suất</b> còn lại: 100 người đầu tiên đăng nhập được tặng <b>100 điểm</b> để hỏi, mở chương, Hợp nhau.</p>`
      : '<p class="pts-gift">Đã hết 100 suất tặng điểm. Đăng nhập vẫn đọc miễn phí tóm tắt và 1 chương cho 2 lá số đầu, và lưu lá số vào tài khoản.</p>';
  }
  async function askLogin(why) {
    const v = await dialog(`<h3>Đăng nhập để dùng</h3><p>${esc(why || 'Phần này dùng điểm.')}</p>${giftLine()}`, [{ t: 'Để sau', v: false }, { t: 'Đăng nhập', v: true, primary: true }]);
    if (v && A()) A().login();
  }
  async function outOfPoints(need, bal) {
    const v = await dialog(`<h3>Chưa đủ điểm</h3><p>Phần này cần <b>${need} điểm</b>, bạn còn <b>${bal}</b>.</p><p class="small muted">Tứ Chiếu chưa bán điểm. Bấm "Muốn mua thêm" để Tứ Chiếu biết và báo bạn khi mở bán.</p>`,
      [{ t: 'Để sau', v: false }, { t: S.wanted ? 'Đã ghi nhận' : 'Muốn mua thêm', v: true, primary: true }]);
    if (v) { try { await A().sb().rpc('points_want_more'); S.wanted = true; UI.toast('Đã ghi nhận. Khi mở bán, Tứ Chiếu sẽ báo bạn.'); } catch (e) { UI.toast('Chưa ghi được, thử lại sau.'); } }
  }

  /* ---------- trước và sau mỗi lần gọi AI ---------- */
  async function before(payload) {
    const r = reasonOf(payload);
    if (!logged()) { if (FREE_ANON.has(r)) return; askLogin(`Đăng nhập để ${NAME[r]}.`); throw stop('Cần đăng nhập để dùng phần này.'); }
    let q = null;
    try { const { data, error } = await A().sb().rpc('points_quote', { p_reason: r, p_ckey: payload.ckey || null, p_ref: r === 'tong' ? (payload.rewrite ? 'viet-lai' : null) : r === 'sau' ? (payload.mode === 'qm-menh' ? 'qm-menh' : 'hd') : r === 'hop' ? 'hop:' + (String(payload.hopKey || '').slice(0, 120).replace(/[^\w|.,:-]/g, '') || 'x') : payload.chapter || null }); if (error) throw error; q = data; }
    catch (e) { if (/ke_max/.test(e.message || '')) throw stop('Hôm nay bạn kể đủ 10 lần rồi, mai kể tiếp nhé.'); return; } // không xem trước được thì để máy chủ quyết
    S.balance = q.balance; paint();
    if (!q.ok) { outOfPoints(q.cost, q.balance); throw stop(`Cần ${q.cost} điểm, bạn còn ${q.balance}.`); }
    if (q.cost >= 10) {
      const ok = await dialog(`<h3>Dùng ${q.cost} điểm?</h3><p>Để ${r === 'tong' && !payload.rewrite ? 'đọc lá số thứ 3 trở đi (miễn phí chỉ cho 2 lá số đầu)' : r === 'tong' ? 'viết lại luận giải' : NAME[r]}. Bạn còn <b>${q.balance}</b> → <b>${q.balance - q.cost}</b> điểm.</p><p class="small muted">AI lỗi giữa chừng trước khi có chữ thì không trừ.</p>`,
        [{ t: 'Thôi', v: false }, { t: `Dùng ${q.cost} điểm`, v: true, primary: true }]);
      if (!ok) throw Object.assign(new Error('Đã hủy.'), { name: 'AbortError' });
    }
  }
  async function headers() { const t = A() ? await A().token() : ''; return t ? { Authorization: 'Bearer ' + t } : {}; }
  function after(res) {
    const b = res.headers.get('X-Points-Balance'), c = +res.headers.get('X-Points-Cost') || 0;
    if (b != null && b !== '') { S.balance = +b; paint(); if (c) flash(-c); document.dispatchEvent(new CustomEvent('tc:points')); }
  }
  // máy chủ báo hết phiên mà máy này vẫn đang đăng nhập: tự làm mới phiên, đừng bắt đăng nhập lại từ đầu
  async function renew(msg) {
    let ok = false; try { const { data, error } = await A().sb().auth.refreshSession(); ok = !error && !!data.session; } catch (e) {}
    if (ok) UI.toast('Đã làm mới phiên đăng nhập. Bạn bấm lại lần nữa nhé.'); else askLogin(msg);
  }
  function fail(status, j) {
    if (status === 401 && j && j.login) logged() ? renew(j.error) : askLogin(j.error);
    else if (status === 402 && j && j.need != null) { S.balance = j.balance; paint(); outOfPoints(j.need, j.balance); }
  }

  /* ---------- số dư trên thanh trên cùng ---------- */
  let chip = null;
  function paint() {
    if (!PT.on) return;
    if (!chip) { const ab = $('#authBtn'); if (!ab) return; chip = document.createElement('button'); chip.type = 'button'; chip.className = 'pts-chip'; ab.before(chip); chip.onclick = info; }
    chip.hidden = !logged() || S.balance == null;
    chip.innerHTML = `<b>${S.balance ?? ''}</b> điểm`; chip.title = 'Điểm của bạn';
    const di = $('.fl-dock input[name=q]'); if (di) di.placeholder = logged() ? 'Hỏi Tứ Chiếu · 2 điểm/câu' : 'Đăng nhập để hỏi Tứ Chiếu';
    tagAll();
  }
  function flash(d) { if (!chip) return; const s = document.createElement('span'); s.className = 'pts-flash'; s.textContent = (d > 0 ? '+' : '') + d; chip.append(s); setTimeout(() => s.remove(), 1400); }
  function info() {
    UI.openSheet(`<h3 id="sheetTitle" style="margin:0 0 6px">Điểm của bạn: ${S.balance ?? 0}</h3>
      <p class="muted" style="margin:0 0 14px">${S.granted > 0 ? `Bạn là người thứ ${S.rank} nhận quà, được tặng ${S.granted} điểm. Điểm là quà tặng, không đổi ra tiền.` : 'Bạn đăng nhập sau khi đã hết 100 suất tặng điểm. Bạn vẫn đọc miễn phí phần tóm tắt và 1 chương mỗi lá số.'}</p>
      <table class="pts-table"><tbody>
        <tr><td>Hôm nay, chấm điểm buổi tối</td><td>miễn phí</td></tr>
        <tr><td>Tóm tắt "Bốn lá số cùng nói" và 1 chương tự chọn, cho 2 lá số đầu (của bạn và 1 người)</td><td>miễn phí</td></tr>
        <tr><td>Kể nghe</td><td>lần đầu mỗi ngày miễn phí, sau đó 1</td></tr>
        <tr><td>Hỏi một câu, gieo quẻ, Kỳ Môn hỏi việc</td><td>2</td></tr>
        <tr><td>Giải thích kỹ hơn</td><td>3</td></tr>
        <tr><td>Mở một chương</td><td>5</td></tr>
        <tr><td>Mở hết các chương của một lá số</td><td>5 mỗi chương còn khóa, tối đa 25</td></tr>
        <tr><td>Tóm tắt từ lá số thứ 3 trở đi</td><td>5</td></tr>
        <tr><td>Viết lại luận giải, Human Design đọc kỹ, Kỳ Môn mệnh bàn</td><td>10</td></tr>
        <tr><td>Hợp nhau</td><td>25</td></tr>
      </tbody></table>
      <p class="small muted" style="margin-top:12px">AI lỗi trước khi có chữ thì không trừ. Tóm tắt, chương, Human Design, Kỳ Môn mệnh bàn và Hợp nhau đã viết được lưu vào tài khoản, đọc lại trên máy nào cũng không tốn. </p>
      <button type="button" class="btn-ghost btn-sm" id="ptsWant">${S.wanted ? 'Đã ghi nhận muốn mua thêm' : 'Muốn mua thêm điểm'}</button>`);
    const w = $('#ptsWant'); if (w) w.onclick = async () => { try { await A().sb().rpc('points_want_more'); S.wanted = true; w.textContent = 'Đã ghi nhận muốn mua thêm'; UI.toast('Đã ghi nhận. Khi mở bán, Tứ Chiếu sẽ báo bạn.'); } catch (e) { UI.toast('Chưa ghi được, thử lại sau.'); } };
  }

  /* ---------- ghi giá lên nút ---------- */
  // nút nào gọi AI và tốn bao nhiêu (nút vẽ lại thì tự gắn lại)
  const TAGS = [['.fl-reread', 10], ['#hdAiGo', 10], ['#qmAiGo', 10], ['#hopAiGo', 25], ['#tipAsk', 2], ['#shAsk', 2], ['.mo-ask', 2], ['#yrAsk', 2], ['#qmGo', 2], ['#castGo', 2], ['#askGo', 2], ['.qa-more', 3], ['.qm-fu-go', 2], ['.fl-dock-chips .fl-chip', 2], ['.sug-q', 2]];
  let tagging = false;
  function tagAll() {
    if (!PT.on || tagging) return; tagging = true;
    TAGS.forEach(([sel, n]) => document.querySelectorAll(sel).forEach(b => {
      if (b.querySelector('.pts-tag')) return;
      b.insertAdjacentHTML('beforeend', `<span class="pts-tag"> · ${n} điểm</span>`);
    }));
    const fr = document.getElementById('flRead'); // Đọc luận giải: chỉ ghi giá khi lá số này không còn miễn phí
    if (fr) { const t = fr.querySelector('.pts-tag'), n = logged() ? S.tongCost : 0; if (n && !t) fr.insertAdjacentHTML('beforeend', `<span class="pts-tag"> · ${n} điểm</span>`); else if (!n && t) t.remove(); }
    tagging = false;
  }
  new MutationObserver(() => { if (PT.on) { clearTimeout(tagAll.t); tagAll.t = setTimeout(tagAll, 60); } }).observe(document.body, { childList: true, subtree: true });

  /* ---------- tải tình trạng điểm ---------- */
  async function refresh() {
    if (!PT.on) return;
    if (!logged()) { S.balance = null; S.unlocked = new Set(); S.freeUsed = false; S.keToday = 0; paint(); left(); document.dispatchEvent(new CustomEvent('tc:points')); return; }
    try {
      const { data, error } = await A().sb().rpc('points_me', { p_ckey: ckey() || null }); if (error) throw error;
      Object.assign(S, { tongCost: data.tongCost || 0, balance: data.balance, rank: data.rank, granted: data.granted, unlocked: new Set(data.unlocked || []), freeUsed: !!data.freeUsed, keToday: data.keToday || 0, wanted: !!data.wanted });
      if (data.new && data.granted > 0) setTimeout(() => UI.toast(`Chào mừng! Bạn là người thứ ${data.rank}, được tặng ${data.granted} điểm.`), 900);
    } catch (e) { console.error('points:', e.message); }
    paint(); document.dispatchEvent(new CustomEvent('tc:points'));
  }
  async function left() { try { const { data } = await A().sb().rpc('points_left'); S.left = data; } catch (e) {} }

  const PT = window.TCPTS = { on: false, state: S, reasonOf, before, headers, after, fail, ckey, logged, refresh, giftLine, askLogin, dialog, price: PRICE,
    unlock: k => { S.unlocked.add(k); if (!S.freeUsed) S.freeUsed = true; document.dispatchEvent(new CustomEvent('tc:points')); } };
  // Mã chủ trang: nhập ở ô "Mã truy cập" (hoặc mở trang với ?code=...) thì đọc hết, không cần đăng nhập, không tốn điểm
  const CODE_KEY = 'tuchieu:code';
  // Google và link trong email cũng trả về ?code=... (dạng UUID). Đó là mã đăng nhập của auth.js: không được lấy, không được xóa khỏi địa chỉ.
  const LOGIN_CODE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  try { if (LOGIN_CODE.test(localStorage.getItem(CODE_KEY) || '')) { localStorage.removeItem(CODE_KEY); const el = $('#code'); if (el) el.value = ''; } } catch (e) {}
  try {
    const u = new URL(location.href), c = u.searchParams.get('code');
    if (c != null && !LOGIN_CODE.test(c)) { localStorage.setItem(CODE_KEY, c.trim()); const el = $('#code'); if (el) el.value = c.trim(); u.searchParams.delete('code'); history.replaceState(null, '', u.pathname + u.search + u.hash); }
  } catch (e) {}
  const codeNow = () => { const el = $('#code'); return ((el && el.value) || '').trim(); };
  let ownerCheck = null;
  function isOwner() {
    const c = codeNow(); if (!c) return Promise.resolve(false);
    return ownerCheck || (ownerCheck = fetch('/api/config', { headers: { 'x-access-code': c }, cache: 'no-store' }).then(r => r.json()).then(j => !!j.owner).catch(() => false));
  }
  const codeEl = $('#code');
  if (codeEl) codeEl.addEventListener('change', () => {
    const c = codeEl.value.trim(); let old = ''; try { old = localStorage.getItem(CODE_KEY) || ''; localStorage.setItem(CODE_KEY, c); } catch (e) {}
    if (c !== old) { UI.toast('Đã lưu mã, đang tải lại trang…'); setTimeout(() => location.reload(), 600); }
  });
  async function start() {
    const a = A(); if (!a) return;
    const want = !!(a.cfg && a.cfg.points && a.sb());
    PT.owner = want && await isOwner();
    PT.on = want && !PT.owner;
    document.documentElement.classList.toggle('pts-on', PT.on);
    if (PT.on) { left(); refresh(); }
    if (PT.owner && !start.told) { start.told = true; UI.toast('Mã chủ trang: đọc hết, không cần đăng nhập, không tốn điểm.'); }
  }
  document.addEventListener('tc:auth', start);
  document.addEventListener('tc:saved', () => PT.on && refresh()); // đổi lá số: tải lại chương đã mở của lá số đó
  if (A()) start();
})();
