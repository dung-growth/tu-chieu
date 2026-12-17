/* Tứ Chiếu: đếm xem người dùng đi tới bước nào (lập lá số, đọc, đăng nhập, mở chương, quay lại...).
   Chỉ gửi TÊN BƯỚC và loại máy (điện thoại / máy tính). Không gửi tên, ngày sinh, câu hỏi hay lời kể.
   Ai đã đăng nhập VÀ tự đồng ý (mục Tài khoản) thì gửi kèm phiên đăng nhập, máy chủ ghi tài khoản đó tới bước nào. Còn lại là ẩn danh.
   Mỗi trình duyệt báo tối đa một lần mỗi ngày cho mỗi bước. Sổ đã báo chỉ nằm trên máy người dùng.
   Không đếm: máy của chủ trang (mở trang với ?khongdem=1 một lần, hoặc đang dùng mã chủ trang), bản xem thử, trình duyệt tự động. */
(() => {
  const K = 'tuchieu:buoc', $ = s => document.querySelector(s);
  const doc = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
  const ghi = v => { try { localStorage.setItem(K, JSON.stringify(v)); return true; } catch (e) { return false; } };
  try { const u = new URL(location.href), q = u.searchParams.get('khongdem');
    if (q != null) { const s = doc(); if (q === '0') delete s.tat; else s.tat = 1; ghi(s); u.searchParams.delete('khongdem'); history.replaceState(null, '', u.pathname + u.search + u.hash);
      setTimeout(() => window.TCUI && TCUI.toast(q === '0' ? 'Máy này được đếm lại.' : 'Đã tắt đếm trên máy này.'), 800); } } catch (e) {}
  const THU = window.__TC_THU_DEM; // chỉ dùng khi kiểm tra tự động
  if (!THU && (location.hostname !== 'tu-chieu.vercel.app' || navigator.webdriver)) return;
  const nay = () => { const d = new Date(Date.now() + 7 * 36e5); return d.toISOString().slice(0, 10); };
  const may = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900 ? 'dt' : 'mt';
  let cho = [];
  async function gui(b) {
    const A = window.TCAUTH, c = A && A.cfg; if (!c || !c.supabaseUrl) { cho.push(b); return; }
    const t = A.theo && A.theo() ? await A.token() : ''; // chỉ kèm phiên đăng nhập khi người dùng đã tự đồng ý
    fetch(c.supabaseUrl + '/rest/v1/rpc/dem', { method: 'POST', keepalive: true, headers: { apikey: c.supabaseAnon, 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify({ p_buoc: b, p_may: may }) }).catch(() => {});
  }
  function dem(b) {
    const s = doc(); if (s.tat || (window.TCPTS && TCPTS.owner)) return;
    const n = nay(); if (s.ngay !== n) { s.ngay = n; s.da = []; } if (s.da.includes(b)) return;
    s.da.push(b); if (!s.dau) s.dau = n; if (!ghi(s)) return; // không ghi được sổ thì thôi, kẻo đếm trùng
    gui(b);
  }
  document.addEventListener('tc:auth', e => { if (e.detail && e.detail.ready) setTimeout(() => { const q = cho; cho = []; if (!(window.TCPTS && TCPTS.owner)) q.forEach(gui); }, 2500); else if (e.detail && e.detail.in) setTimeout(() => dem('dn'), 4000); });
  // mở trang, và quay lại sau ngày đầu
  dem('mo');
  { const s = doc(); if (s.dau) { const d = Math.round((Date.parse(nay()) - Date.parse(s.dau)) / 864e5); if (d === 1) dem('lai1'); else if (d > 1 && d <= 7) dem('lai7'); else if (d > 7 && d <= 30) dem('lai30'); } }
  const f = $('#f'); if (f) f.addEventListener('submit', () => setTimeout(() => { if (window.TCUI && TCUI.R()) dem('lap'); }, 50));
  document.addEventListener('tc:reading', () => dem('doc'));
  document.addEventListener('tc:ke', e => { if (e.detail && e.detail.list && e.detail.list.length) dem('ke'); });
  document.addEventListener('tc:checkin', () => dem('cham'));
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('button, a'); if (!t) return;
    if (t.matches('.fl-ch[data-k]')) dem('chuong'); else if (t.matches('#askGo, .fl-dock-go, .sug-q')) dem('hoi'); else if (t.matches('#flShare')) dem('story'); else if (t.matches('.fl-nav [data-sec=homnay]')) dem('homnay'); else if (t.closest('.fl-push')) dem('nhac'); }, true);
  // đọc tới bốn câu dưới bầu trời
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { dem('bon'); io.disconnect(); mo.disconnect(); } }), { threshold: .5 });
    const gan = () => { const b = $('.bc-ds'); if (b && b !== gan.b) { gan.b = b; io.observe(b.children[1] || b); } }, mo = new MutationObserver(gan); const r = $('#result') || document.body; mo.observe(r, { childList: true, subtree: true }); gan(); }
})();
