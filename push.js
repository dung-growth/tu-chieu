/* Tứ Chiếu: nhắc mỗi sáng (6h, có thể tới trước 7h) và tối (21h) bằng thông báo của trình duyệt.
   Trình duyệt tính sẵn câu "Hôm nay" của 14 ngày tới từ lá số rồi gửi lên cùng địa chỉ nhận; máy chủ chỉ việc gửi đúng câu của ngày.
   Mở app mỗi ngày thì tính lại. Tắt ở ngay thẻ Hôm nay. iPhone: phải cài Tứ Chiếu ra màn hình chính mới nhận được. */
(() => {
  const UI = window.TCUI; if (!UI) return;
  const KEY = 'tuchieu:push', DAYS = 14;
  const st = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const save = v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch (e) {} };
  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent), STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let vapid = '';
  const ymd = dt => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  const skin = () => document.documentElement.dataset.skin === 'vui' ? 'vui' : 'yen';
  const lc = t => t ? t.charAt(0).toLowerCase() + t.slice(1) : '';

  // Câu sáng của từng ngày, theo giọng giao diện đang dùng
  function lines() {
    const R = UI.R(); if (!R || typeof TODAY === 'undefined') return {};
    const out = {}, now = new Date(), vui = skin() === 'vui';
    for (let i = 0; i < DAYS; i++) {
      const d = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
      try { const T = TODAY.build(R, d), nen = T.nen && T.nen[0];
        out[d] = vui ? `${T.theme}! ${nen ? 'Hôm nay thử ' + lc(nen) + ' nha.' : ''}`.trim() : `${T.theme}. ${nen ? 'Nên: ' + lc(nen) + '.' : ''}`.trim();
      } catch (e) {}
    }
    return out;
  }
  const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  async function send(sub, test) {
    const r = await fetch('/api/push-sub', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON ? sub.toJSON() : sub, skin: skin(), lines: lines(), evening: true, test: !!test }) });
    if (!r.ok) { let j = {}; try { j = await r.json(); } catch (e) {} throw new Error(j.error || 'Chưa bật được, thử lại sau.'); }
  }
  async function on(btn) {
    btn.disabled = true;
    try {
      const perm = await Notification.requestPermission(); // phải gọi ngay khi người dùng bấm (iPhone bắt buộc)
      if (perm !== 'granted') { UI.toast(perm === 'denied' ? 'Trình duyệt đang chặn thông báo của Tứ Chiếu. Mở lại trong phần cài đặt của trình duyệt.' : 'Chưa bật thông báo.'); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(vapid) });
      await send(sub, true);
      save({ endpoint: sub.endpoint, at: ymd(new Date()), skin: skin() });
      UI.toast('Đã bật. Sáng khoảng 6–7 giờ và tối 9 giờ Tứ Chiếu sẽ nhắc bạn.');
    } catch (e) { UI.toast(e.message || 'Chưa bật được, thử lại sau.'); }
    finally { btn.disabled = false; paint(); }
  }
  async function off() {
    const s = st(); save(null);
    try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
    if (s) fetch('/api/push-sub', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: s.endpoint }) }).catch(() => {});
    UI.toast('Đã tắt nhắc mỗi ngày.'); paint();
  }
  // mỗi ngày mở app (hoặc đổi giao diện): tính lại 14 ngày tới
  async function refresh(force) {
    const s = st(); if (!s || !supported() || !UI.R()) return;
    if (!force && s.at === ymd(new Date()) && s.skin === skin()) return;
    try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      if (!sub) { save(null); paint(); return; }
      await send(sub, false); save({ endpoint: sub.endpoint, at: ymd(new Date()), skin: skin() });
    } catch (e) {}
  }
  function paint(isToday = true) {
    const box = document.querySelector('.fl-today .fl-push'); if (!box) return;
    if (!vapid || !isToday) { box.hidden = true; return; }
    const s = st();
    if (s) { box.hidden = false; box.innerHTML = `<span>Đang nhắc mỗi sáng và tối.</span><button type="button" class="fl-link" data-off>Tắt</button>`; box.querySelector('[data-off]').onclick = off; return; }
    if (supported()) { box.hidden = false; box.innerHTML = `<span>Mỗi sáng nhận một câu "Hôm nay" của riêng bạn, tối nhắc chấm điểm.</span><button type="button" class="btn-ghost btn-sm" data-on>Nhắc tôi mỗi ngày</button>`; const b = box.querySelector('[data-on]'); b.onclick = () => on(b); return; }
    if (IOS && !STANDALONE) { box.hidden = false; box.innerHTML = '<span>Muốn được nhắc mỗi sáng trên iPhone: bấm nút Chia sẻ của Safari, chọn "Thêm vào MH chính", rồi mở Tứ Chiếu từ màn hình chính.</span>'; return; }
    box.hidden = true;
  }
  window.TCPUSH = { lines }; // để kiểm tra
  document.addEventListener('tc:today', e => { paint(e.detail && e.detail.isToday); refresh(false); });
  document.addEventListener('tc:skin', () => refresh(true));
  (async () => { try { const c = await (await fetch('/api/config')).json(); vapid = c.vapidPublic || ''; } catch (e) {} paint(); refresh(false); })();
})();
