/* Tứ Chiếu — bố cục trang kết quả.
   Một tầng điều hướng duy nhất: Tổng quan · Lá số · Hợp nhau. Chỉ có một chỗ hỏi: ngay dưới bài luận ở Tổng quan. Không tab con, không mục gập: cứ cuộn là đọc hết.
   Lớp này chỉ sắp xếp lại các khối mà trang đã vẽ (dùng window.TCUI = { R, show, go, labOpen }), không đổi phần tính toán. */
(() => {
  const $ = s => document.querySelector(s), UI = window.TCUI;
  if (!UI) return;
  document.body.classList.add('flow');

  /* ---------- 3 mục; mục Lá số có hàng chọn môn ---------- */
  const SYS = [
    { k: 'tv', name: 'Tử vi', tab: 't-tv' }, { k: 'bz', name: 'Bát tự', tab: 't-bz' }, { k: 'as', name: 'Chiêm tinh', tab: 't-as' }, { k: 'nm', name: 'Thần số', tab: 't-nm' },
    { k: 'qm', name: 'Kỳ Môn', tab: 't-lab', lab: 'qm', beta: true }, { k: 'hd', name: 'Human Design', tab: 't-lab', lab: 'hd', beta: true }, { k: 'kd', name: 'Kinh Dịch', tab: 't-lab', lab: 'kd', beta: true }
  ];
  const ICON = {
    ban: '<path d="M12 3 13.6 10.4 21 12 13.6 13.6 12 21 10.4 13.6 3 12 10.4 10.4Z"/>',
    homnay: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    laso: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    hop: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>'
  };
  // ba màn: Bạn (thẻ + luận giải) · Hôm nay (ngày, năm, Kể nghe) · Lá số (từng môn, Hợp nhau)
  const SEC = [['ban', 'Bạn'], ['homnay', 'Hôm nay'], ['laso', 'Lá số']];
  let cur = 'ban', sys = 'tv';
  // chuyển động: Yên chậm, êm; Vui nảy hơn. Máy bật "giảm chuyển động" thì bỏ hết
  const DD = k => (window.DOODLE && DOODLE[k]) || '';
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const vui = () => document.documentElement.dataset.skin === 'vui';
  const EASE = () => vui() ? 'cubic-bezier(.34,1.56,.64,1)' : 'cubic-bezier(.2,.8,.2,1)';
  const anim = (node, kf, ms) => !RM.matches && node && node.animate ? node.animate(kf, { duration: ms * (vui() ? .8 : 1), easing: EASE(), fill: 'backwards' }) : null;

  { const lede = $('.hero .lede'); if (lede && DD('A')) lede.insertAdjacentHTML('afterend', DD('A')); }
  const res = $('#ket-qua .container');
  const bar = el('div', 'fl-who'); bar.id = 'flWho';
  const nav = el('nav', 'fl-nav'); nav.setAttribute('aria-label', 'Các mục kết quả');
  nav.innerHTML = SEC.map(([k, n]) => `<button type="button" data-sec="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg><span>${n}</span></button>`).join('');
  const pick = el('div', 'fl-sys'); pick.setAttribute('role', 'group'); pick.setAttribute('aria-label', 'Chọn môn');
  pick.innerHTML = SYS.map((s, i) => `${s.beta && !SYS[i - 1].beta ? '<span class="fl-beta">Beta</span>' : ''}<button type="button" data-sys="${s.k}">${s.name}</button>`).join('') + '<span class="fl-beta"></span><button type="button" data-hop>Hợp nhau</button>';
  const topRow = el('div', 'fl-head'); topRow.append(bar, nav); res.prepend(topRow, pick);
  const ind = el('span', 'fl-nav-ind'); nav.append(ind);
  { const setH = () => document.documentElement.style.setProperty('--headH', (innerWidth >= 900 ? topRow.offsetHeight + 4 : 0) + 'px'); addEventListener('resize', setH); new ResizeObserver(setH).observe(topRow); }
  const bottom = nav.cloneNode(true); bottom.className = 'fl-bottom'; document.body.append(bottom);
  function el(t, c) { const e = document.createElement(t); e.className = c; return e; }

  function open(sec, s) {
    const changed = sec !== cur; cur = sec; if (s) sys = s;
    const S = SYS.find(x => x.k === sys);
    UI.show(sec === 'ban' || sec === 'homnay' ? 't-sum' : sec === 'hop' ? 't-hop' : S.tab);
    if (sec === 'laso' && S.lab) UI.labOpen(S.lab);
    sync();
    if (changed) { anim($('#result'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 320); if (sec === 'homnay') countDay(); }
    const y = res.getBoundingClientRect().top + scrollY - 64; if (scrollY > y + 10) scrollTo({ top: y });
  }
  function sync() {
    // trang cũ vẫn tự gọi show() (nút "Xem Tử vi →", "Hỏi AI về điều này"): suy ra mục đang mở từ tab đang chọn
    const t = (document.querySelector('.tabs [role=tab][aria-selected=true]') || {}).id || 't-sum';
    // nút cũ mở "Luận giải AI" (Hỏi AI về năm…, Hỏi AI về điều này): đưa về Tổng quan, cuộn tới ô hỏi
    if (t === 't-ai') { UI.show('t-sum'); if (cur !== 'homnay') cur = 'ban'; askOpen(); }
    else if (t === 't-sum') { if (cur !== 'homnay') cur = 'ban'; } else if (t === 't-hop') cur = 'hop';
    else { cur = 'laso'; const S = SYS.find(x => x.tab === t && (!x.lab || x.lab === (document.querySelector('#labNav [aria-pressed=true]') || {}).dataset?.lab)); if (S) sys = S.k; }
    const navCur = cur === 'hop' ? 'laso' : cur;
    [nav, bottom].forEach(n => n.querySelectorAll('[data-sec]').forEach(b => b.setAttribute('aria-current', b.dataset.sec === navCur ? 'page' : 'false')));
    document.body.dataset.sec = cur; moveInd(); if (cur !== 'ban') document.body.classList.remove('in-scene'); if (SC && cur === 'ban') requestAnimationFrame(() => SC && SC.tick());
    pick.hidden = cur !== 'laso' && cur !== 'hop';
    pick.querySelectorAll('[data-sys]').forEach(b => b.setAttribute('aria-pressed', cur === 'laso' && b.dataset.sys === sys));
    pick.querySelector('[data-hop]').setAttribute('aria-pressed', cur === 'hop');
    hero.hidden = synth.hidden = cur !== 'ban'; todayBox.hidden = cur !== 'homnay'; read.hidden = traits.hidden = tiles.hidden = true;
  }
  [nav, bottom].forEach(n => n.querySelectorAll('[data-sec]').forEach(b => b.onclick = () => open(b.dataset.sec)));
  pick.querySelectorAll('[data-sys]').forEach(b => b.onclick = () => open('laso', b.dataset.sys));
  pick.querySelector('[data-hop]').onclick = () => open('hop');
  new MutationObserver(sync).observe($('.tabs'), { attributes: true, subtree: true, attributeFilter: ['aria-selected'] });

  /* ---------- Hai chế độ: nhập thông tin / xem kết quả ---------- */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function who() {
    const R = UI.R(); if (!R) return; const i = R.input;
    bar.innerHTML = `<div><b>${esc(i.name)}</b><span>${i.gender === 'nam' ? 'Nam' : 'Nữ'} · ${i.date.split('-').reverse().join('/')} · ${esc(i.timeLabel)} · ${esc(i.place)}</span></div><button type="button" class="btn-ghost btn-sm" id="flEdit">Sửa</button>`;
    $('#flEdit').onclick = () => { document.body.classList.remove('has-result'); scrollTo({ top: 0 }); };
  }
  function showResult() { document.body.classList.add('has-result'); who(); sync(); }
  $('#f').addEventListener('submit', () => setTimeout(() => { if (!UI.R()) return; arrange(false); showResult(); open('ban'); scrollTo({ top: 0 }); restoreReading(); }, 0));

  /* ---------- Tổng quan chứa luôn bài luận AI; mục Hỏi chỉ còn ô hỏi ---------- */
  const read = el('section', 'fl-read'); read.setAttribute('aria-label', 'Luận giải');
  // bỏ ô "bối cảnh": bài Tổng quan luôn là bài tổng quát, muốn hỏi gì thì hỏi ở ô ngay dưới bài
  const ctxField = $('#ctx').closest('.field'); ctxField.hidden = true; $('#ctx').value = '';
  const head = $('#p-ai .ai-head'); head.querySelector('h2').textContent = 'Luận giải của bạn';
  const chatSlot = el('div', 'fl-chatslot');
  const synth = el('section', 'fl-luan'); synth.setAttribute('aria-label', 'Luận giải của bạn');
  synth.innerHTML = `<div class="fl-say"></div>
    <div class="fl-chap-h" hidden><span class="fl-lab">Đọc theo từng mảng</span><button type="button" class="btn-ghost btn-sm fl-ch-all" hidden></button><span class="fl-vtog" role="group" aria-label="Cách hiện"><button type="button" data-v="list" aria-pressed="true">Danh sách</button><button type="button" data-v="grid" aria-pressed="false">Dạng ô</button></span></div>
    <div class="fl-chlist"></div>
    <div class="fl-luan-foot" hidden><button type="button" class="fl-link" id="flFull">Đọc luận giải đầy đủ ›</button></div>
    <div class="fl-luan-src"></div>`;
  synth.querySelector('.fl-luan-src').append(head, $('#aiOut'));
  read.append(chatSlot);
  // đặt ngoài #p-sum (khối đó bị vẽ lại mỗi lần lập lá số), ẩn hiện theo mục Tổng quan
  const traits = el('div', 'fl-traits'); traits.hidden = true;
  const hero = el('section', 'fl-hero'); hero.hidden = true;
  const tiles = el('div', 'fl-tiles'); tiles.hidden = true;
  const todayBox = el('section', 'fl-today'); todayBox.hidden = true; todayBox.setAttribute('aria-label', 'Hôm nay của bạn');
  $('#p-sum').before(hero, todayBox, traits); $('#p-sum').after(tiles, synth, read);
  // khách quay lại (mở trang đã có lá số lưu sẵn): Hôm nay lên đầu; lần đầu lập lá số: thẻ bầu trời lên đầu
  function arrange(back) { if (back) tiles.before(hero); else todayBox.before(hero); }
  const opt = el('details', 'fl-opt'); opt.innerHTML = '<summary>Tùy chọn</summary><div class="fl-opt-body"></div>';
  [head.querySelector('label[for=focus]'), $('#focus'), $('#code'), $('#copyPrompt')].forEach(x => x && opt.lastChild.append(x));
  synth.querySelector('.fl-luan-src').before(opt);
  { const re = document.createElement('button'); re.type = 'button'; re.className = 'btn-ghost btn-sm fl-reread'; re.textContent = 'Viết lại luận giải';
    re.onclick = () => { const P = window.TCPTS; if (P && P.on && !P.logged()) { P.askLogin('Đăng nhập để viết lại luận giải.'); return; } if (P && P.on) P.rewrite = true; opt.open = false; startRead(); synth.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; opt.lastChild.append(re); }
  // ô hỏi: tiêu đề và gợi ý
  // ô hỏi: chỉ một chỗ, ngay dưới bài luận ở Tổng quan
  const chat = $('#chat'); chatSlot.append(chat);
  chat.insertAdjacentHTML('afterbegin', '<p class="small muted" style="margin:0 0 10px">Hỏi về tính cách, công việc, tình cảm, năm nay… Câu "có nên…" sẽ được đọc bằng Kỳ Môn theo đúng lúc hỏi.</p>');
  const hint = chat.querySelector('.chat-hint'); if (hint) hint.remove();
  chat.append($('#askStatus'));

  /* ---------- Sau mỗi lần vẽ lại: gỡ tab con, gom khối về đúng chỗ ---------- */
  const TECH = ['Các hành tinh tác động lẫn nhau', 'Các hành tinh lúc bạn sinh', '12 mảng đời sống'];
  function tidy() {
    // nét tính cách nổi bật (Tử vi), ngay dưới bài luận; tính lại khi lá số đổi
    const R = UI.R();
    if (R && R.tuvi !== tidy.tv) { tidy.tv = R.tuvi; traits.innerHTML = '';
      const top = R.tuvi && typeof TVP !== 'undefined' ? TVP.traits(R.tuvi).filter(x => x.pct >= 75 || x.pct <= 25).sort((a, b) => Math.abs(b.pct - 50) - Math.abs(a.pct - 50)).slice(0, 3) : [];
      if (top.length) traits.innerHTML = `<span class="label">Nổi bật nhất theo Tử vi</span><div>${top.map(x => `<span class="fl-trait"><b>${x.name}</b> <span class="${x.pct >= 75 ? 't-tot' : 't-luuy'}">${x.level.toLowerCase()}</span> <small>hơn ${x.pct}% người</small></span>`).join('')}</div>`;
      traits.classList.toggle('empty', !top.length); }
    if (R && R !== tidy.r) { tidy.r = R; visuals(R); renderToday(R, localYmd(new Date())); }
    const hp = $('#p-hop .panel h3'); if (hp && DD('F') && !$('#p-hop .dd-f')) hp.insertAdjacentHTML('beforebegin', DD('F'));
    // Năm của bạn: bản gọn (tên năm, nhãn); bấm mới mở bốn ô chi tiết
    const yp = $('#yearPanel');
    if (yp && !yp.querySelector('.fl-yr-more')) { const t = el('button', 'btn-ghost btn-sm fl-yr-more'); t.type = 'button'; t.textContent = 'Xem chi tiết năm';
      t.onclick = () => { const o = yp.classList.toggle('open'); t.textContent = o ? 'Thu gọn' : 'Xem chi tiết năm'; }; yp.append(t); }
    if (synth.classList.contains('streaming') && !$('#aiGo').disabled && !$('#aiOut .rd-sec')) { synth.classList.remove('streaming'); buildLuan(); }
    // bài luận: chưa viết thì ẩn khung chữ hướng dẫn
    const ao = $('#aiOut'); if (ao) ao.hidden = /Bấm\s*Đọc luận giải/.test(ao.textContent) && ao.children.length <= 1;
    // Tử vi: hiện liền mọi phần (cách cục, nét tính cách, đại hạn, 12 tháng)
    document.querySelectorAll('#p-tv [role=tabpanel][hidden]').forEach(x => x.hidden = false);
    // Kỳ Môn: bỏ nút chuyển chế độ, hiện liền hai phần: Hỏi việc ở trên, Mệnh bàn ở dưới
    const qmHead = $('#lab-qm .qm-head .seg'); if (qmHead) qmHead.remove();
    const qmM = $('#qmMenh'), qmH = $('#qmHoi');
    if (qmM && qmH && !qmH.dataset.fl) {
      qmH.dataset.fl = 1; qmH.hidden = false; qmM.hidden = false; qmM.before(qmH);
      qmH.insertAdjacentHTML('afterbegin', '<h3 class="fl-qmh">Hỏi một việc cụ thể</h3><p class="small muted" style="margin:0 0 8px">Bàn lập đúng lúc bạn hỏi. Hợp với câu kiểu "có nên…", "…được không", "khi nào nên…".</p>');
      qmM.insertAdjacentHTML('afterbegin', '<h3 class="fl-qmh" style="margin-top:28px">Bàn Kỳ Môn lúc bạn sinh</h3>');
      // câu hỏi việc từ ô Hỏi ở Tổng quan có thể đã mang khung kết quả đi; hỏi ở đây thì trả khung về chỗ cũ
      const go = $('#qmGo'), orig = go && go.onclick;
      if (go && orig) go.onclick = e => { const out = $('#qmHoiOut');
        if (out && !qmH.contains(out)) { if (out.innerHTML.trim()) { const snap = out.cloneNode(true); snap.removeAttribute('id'); snap.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); snap.querySelectorAll('.qm-chat,.qa-more').forEach(x => x.remove()); out.replaceWith(snap); } else out.remove();
          const fresh = document.createElement('div'); fresh.id = 'qmHoiOut'; qmH.append(fresh); }
        return orig.call(go, e); };
    }
    // bài luận: mở hết các phần, không gập
    document.querySelectorAll('#aiOut .rd-body[hidden]').forEach(b => b.hidden = false);
    // chiêm tinh: bảng kỹ thuật xuống cuối trang
    document.querySelectorAll('#p-as .panel h3').forEach(h => { if (TECH.includes(h.textContent.split('·')[0].trim())) h.closest('.panel').classList.add('fl-tech'); });
    // đoạn giải thích dài dưới tiêu đề: thu thành nút (?), không phải nội dung chính
    document.querySelectorAll('#result .panel h3, #result .cc-head h3').forEach(h => {
      if (h.dataset.fl) return; h.dataset.fl = 1;
      const anchor = h.closest('.cc-head') || h, p = anchor.nextElementSibling;
      if (!p || !p.matches('p.small.muted') || p.textContent.length < 60) return;
      p.hidden = true; p.classList.add('fl-help');
      const q = document.createElement('button'); q.type = 'button'; q.className = 'fl-q'; q.setAttribute('aria-label', 'Giải thích'); q.setAttribute('aria-expanded', 'false'); q.textContent = '?';
      q.onclick = () => { p.hidden = !p.hidden; q.setAttribute('aria-expanded', !p.hidden); }; h.append(q);
    });
    sync();
  }
  /* ---------- Thẻ đầu Tổng quan: bầu trời lúc sinh, trăng đúng pha, bốn tia là bốn môn (card.js lo phần nội dung) ---------- */
  function visuals(R) {
    if (typeof CARD === 'undefined') return;
    const K = CARD.build(R), i = R.input, by = Object.fromEntries(K.votes.map(v => [v.k, v]));
    let S = null; try { S = typeof STORY !== 'undefined' ? STORY.build(R, K) : null; } catch (e) { console.error(e); }
    const [y, mo, d] = i.date.split('-');
    // bốn tia: trên Bát tự, phải Chiêm tinh, dưới Tử vi, trái Thần số; tia đồng ý thì rõ, nói khác thì mờ
    const ray = (v, dPath) => v ? `<path d="${dPath}" fill="${K.RAY[v.el]}" opacity="${v.agree || !K.main ? 1 : .42}"/>` : '';
    const rays = ray(by.bz, 'M100 10 102.5 92 100 100 97.5 92Z') + ray(by.as, 'M190 100 108 102.5 100 100 108 97.5Z') + ray(by.tv, 'M100 190 97.5 108 100 100 102.5 108Z')
      + `<path d="M10 100 92 97.5 100 100 92 102.5Z" fill="#f1dca8" opacity=".55"/>`;
    const stars = [[14, 22, 2, .8], [31, 14, 1.5, .5], [70, 20, 2, .7], [84, 36, 1.5, .5], [9, 46, 1.5, .4], [58, 10, 1.5, .6], [42, 30, 1.2, .35]]
      .map(([x, yy, r, o]) => `<span class="fl-star" style="left:${x}%;top:${yy}%;width:${r}px;height:${r}px;--o:${o};animation-delay:${(x * 7 % 30) / 10}s"></span>`).join('');
    const moonSvg = K.moon ? `<svg width="26" height="26" viewBox="-23 -23 46 46" role="img" aria-label="${K.moon.name}, ngày ${K.lunarDay} âm"><circle r="18" fill="#fff" opacity=".1"/>${K.moon.dark ? '' : `<path d="${K.moon.path}" fill="#F6EEDC"/>`}</svg>` : '';
    const [g0, g1, g2] = K.sky.g, tint = K.main ? K.INK[K.main] : '#5a6aa0';
    const SHAREBTN = typeof SHARE !== 'undefined' ? '<button type="button" class="fl-sharebtn" id="flShare" aria-label="Tạo ảnh story"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v13"/><path d="m7 8 5-5 5 5"/></svg></button>' : '';
    if (sceneOk(R)) hero.innerHTML = sceneHtml(R, K, S, SHAREBTN, `${K.timeKnown ? esc(i.time) + ' · ' : ''}${d}.${mo}.${y}`);
    else hero.innerHTML = `<div class="fl-card${S ? ' has-sil' : ''}" style="--g0:${g0};--g1:${g1};--g2:${g2};--tint:${tint}">
        <div class="fl-sky"><div class="fl-grain"></div>${stars}${S ? `<img class="fl-sil" src="${S.sil.replace('/bong/', '/bong-rong/')}" alt="" width="1440" height="720" decoding="async">` : ''}</div>
        <div class="fl-ctop"><span>${K.timeKnown ? esc(i.time) + ' · ' : ''}${d}.${mo}.${y}</span><span class="fl-ctop-r">${moonSvg}${typeof SHARE !== 'undefined' ? '<button type="button" class="fl-sharebtn" id="flShare" aria-label="Tạo ảnh story"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v13"/><path d="m7 8 5-5 5 5"/></svg></button>' : ''}</span></div>
        <svg class="fl-mark" width="200" height="200" viewBox="0 0 200 200" aria-hidden="true"><defs><radialGradient id="flh"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
          <circle cx="100" cy="100" r="62" fill="none" stroke="#fff" stroke-opacity=".14"/><circle class="fl-ring" cx="100" cy="100" r="62" fill="none" stroke="#fff" stroke-width="1.5"/><circle class="fl-halo" cx="100" cy="100" r="30" fill="url(#flh)"/><g class="fl-rays">${rays}</g><circle cx="100" cy="100" r="3.5" fill="#fff"/></svg>
        <div class="fl-ct">${S ? `<span class="fl-k">${esc(i.name)} · ${esc(K.title)}</span><h2>${S.lines.map(x => `<span style="white-space:nowrap">${esc(x)}</span>`).join(' ')}</h2><p class="fl-nhu">${esc(S.nhu)}</p><button type="button" class="fl-link fl-storyb" aria-expanded="false">Câu chuyện lúc bạn sinh ›</button><div class="fl-storyx" hidden><p class="fl-story">${esc(S.story)}</p><p>${esc(S.trait)}</p></div>`
          : `<span class="fl-k">${esc(i.name)}</span><h2>${esc(K.title)}</h2><p>${esc(K.body)}</p>`}</div>
      </div>`;
    const tv = R.tuvi, menh = tv && tv.palaces.find(p => p.name === 'Mệnh'), pts = R.astro.points, known = i.timeMode !== 'unknown';
    const four = [
      ['bz', 'Bát tự', `Nhật chủ ${R.bazi.dayMaster} ${R.bazi.dayMasterHanh}, ${R.bazi.strength.level.toLowerCase()}`, by.bz],
      ['tv', 'Tử vi', !tv ? 'Cần giờ sinh để lập' : menh.major.length ? `Mệnh có ${menh.major.map(x => x.name).join(', ')}` : 'Mệnh vô chính diệu', by.tv],
      ['as', 'Chiêm tinh', `Mặt Trời ${pts[0].sign}, Trăng ${pts[1].sign}${known && R.astro.asc ? `, Mọc ${R.astro.asc.sign}` : ''}`, by.as],
      ['nm', 'Thần số', `Đường đời ${K.num}`, null]];
    tiles.innerHTML = `<div class="fl-four-h"><h2 class="fl-sec-h">Xem từng lá số</h2></div>
      <div class="fl-four">${four.map(([k, name, line, v]) => `<button type="button" class="fl-fc" data-open="${k}"><span class="fl-fc-n"><i style="background:${v ? K.INK[v.el] : '#C9A95A'}"></i>${name}${v ? ` <small>${v.el}${K.main && !v.agree ? ', nói khác' : ''}</small>` : ''}</span><span class="fl-fc-l">${esc(line)}</span><span class="fl-fc-go">Xem lá số →</span></button>`).join('')}</div>`;
    tiles.querySelectorAll('[data-open]').forEach(x => x.onclick = () => open('laso', x.dataset.open));
    if (hero.querySelector('.fl-scene')) sceneStart(R);
    const stb = hero.querySelector('.fl-storyb'); if (stb) stb.onclick = () => { const x = hero.querySelector('.fl-storyx'); x.hidden = !x.hidden; stb.setAttribute('aria-expanded', !x.hidden); };
    const sb = hero.querySelector('#flShare');
    if (sb) sb.onclick = async () => { sb.disabled = true; const t = sb.innerHTML; UI.toast('Đang tạo ảnh story…');
      try { await SHARE.share(R, UI.openSheet); } catch (e) { console.error(e); UI.toast('Không tạo được ảnh, thử lại'); }
      sb.innerHTML = t; sb.disabled = false; };
  }

  /* ---------- Bầu trời thật lúc sinh, trải kín màn: cuộn xuống thì trời hạ dần về chân trời, hình người trồi lên ----------
     Sao và hành tinh tính bằng astronomy-engine theo giờ, nơi sinh. Không rõ giờ sinh thì dùng thẻ cũ. */
  const PNAME = { Moon: 'Mặt Trăng', Mercury: 'Sao Thủy', Venus: 'Sao Kim', Mars: 'Sao Hỏa', Jupiter: 'Sao Mộc', Saturn: 'Sao Thổ' };
  const PKW = { Moon: 'cảm xúc và nhu cầu được an tâm', Mercury: 'suy nghĩ và lời nói', Venus: 'tình cảm, cái đẹp và tiền bạc', Mars: 'hành động và sự hăng hái', Jupiter: 'mở rộng và cơ hội', Saturn: 'kỷ luật và trách nhiệm' };
  const HAREA = ['', 'bản thân và cách người khác nhìn bạn', 'tiền bạc và những thứ bạn giữ', 'lời nói, học hành và anh chị em', 'nhà cửa và gia đình', 'vui chơi, sáng tạo và chuyện yêu', 'việc hằng ngày và sức khỏe', 'vợ chồng và người cùng làm', 'tiền chung và những thay đổi sâu', 'đi xa, học cao và niềm tin', 'việc làm và chỗ đứng ngoài xã hội', 'bạn bè, nhóm và điều bạn mong', 'phần riêng tư và lúc nghỉ ngơi'];
  const sceneOk = R => R && R.input && R.input.timeMode !== 'unknown' && R.input.time && typeof Astronomy !== 'undefined' && typeof SKY !== 'undefined' && typeof SKYV !== 'undefined' && isFinite(R.input.lat) && isFinite(R.input.lon);
  function sceneHtml(R, K, S, shareBtn, when) {
    const i = R.input;
    return `<section class="fl-scene" aria-label="Bầu trời lúc bạn sinh"><div class="fl-stage">
      <canvas class="sc-cv" aria-hidden="true"></canvas>
      <div class="sc-top"><span>${when}${i.place ? ' · ' + esc(String(i.place).split(/[,(]/)[0].trim()) : ''}</span>${shareBtn}</div>
      <div class="sc-txt"><p class="sc-cap"></p><p class="sc-gone"></p></div><p class="sc-tap">Chạm chấm cam để xem nghĩa</p>
      <div class="sc-pop" role="dialog" hidden></div>
      ${S ? `<div class="sc-sil"><img src="${S.sil.replace('/bong/', '/bong-rong/')}" alt="" width="1440" height="720" decoding="async"></div>` : ''}
      <div class="sc-ttl fl-ct">${S ? `<span class="fl-k">${esc(i.name)} · ${esc(K.title)}</span><h2>${S.lines.map(x => `<span style="white-space:nowrap">${esc(x)}</span>`).join(' ')}</h2><p class="fl-nhu">${esc(S.nhu)}</p><button type="button" class="fl-link fl-storyb" aria-expanded="false">Câu chuyện lúc bạn sinh ›</button><div class="fl-storyx" hidden><p class="fl-story">${esc(S.story)}</p><p>${esc(S.trait)}</p></div>`
        : `<span class="fl-k">${esc(i.name)}</span><h2>${esc(K.title)}</h2><p>${esc(K.body)}</p>`}
        <p class="sc-note">Vẽ theo giờ sinh bạn nhập. Lệch một tiếng là trời lệch khá nhiều.</p></div>
      <div class="sc-hint">Kéo xuống</div>
    </div></section>`;
  }
  var SC = null;
  function sceneStart(R) {
    const root = hero.querySelector('.fl-scene'); if (!root) return;
    const i = R.input, D = Math.PI / 180;
    const [y, mo, d] = i.date.split('-').map(Number), [h, mi] = i.time.split(':').map(Number);
    const date = new Date(Date.UTC(y, mo - 1, d, h, mi) - (+i.tz || 7) * 3600e3), lat = +i.lat, lon = +i.lon;
    const lst = ((Astronomy.SiderealTime(date) * 15 + lon) % 360 + 360) % 360, obs = new Astronomy.Observer(lat, lon, 0);
    const hz = b => { const e = Astronomy.Equator(b, date, obs, true, true); return Astronomy.Horizon(date, obs, e.ra, e.dec, 'normal'); };
    const sun = hz('Sun');
    const houses = Object.fromEntries((R.astro.points || []).map(p => [p.key, p.house]));
    const up = [], hidden = [];
    Object.keys(PNAME).forEach(b => { const p = hz(b); if (p.altitude > 0) up.push({ b, alt: p.altitude, az: p.azimuth }); else hidden.push(b); });
    const stars = SKY.stars.filter(s => s[2] < 5.2).map(([ra, dec, m]) => { const [alt, az] = SKYV.altaz(ra, dec, lat, lst); return { alt, az, m }; }).filter(s => s.alt > -8);
    const lines = SKY.west.map(l => l.map(([ra, dec]) => { const [alt, az] = SKYV.altaz(ra, dec, lat, lst); return { alt, az }; }));
    // câu mô tả: tính từ số liệu, không để AI viết
    const dir = az => ['Bắc', 'Đông Bắc', 'Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc'][Math.round(az / 45) % 8];
    const hi = a => a > 60 ? 'gần đỉnh đầu' : a > 30 ? 'trên cao' : 'thấp';
    const order = ['Moon', 'Venus', 'Jupiter', 'Mars', 'Saturn', 'Mercury'], shown = up.slice().sort((a, b) => order.indexOf(a.b) - order.indexOf(b.b));
    const pl = shown.slice(0, 2).map(x => `${PNAME[x.b]} ${hi(x.alt)} phía ${dir(x.az)}`).join(', ');
    root.querySelector('.sc-cap').textContent = sun.altitude > 2 ? `Trời đang sáng, Mặt Trời ${hi(sun.altitude)} phía ${dir(sun.azimuth)}.` + (shown.length ? ` ${shown.slice(0, 2).map(x => PNAME[x.b]).join(', ')} cũng ở trên trời nhưng bị nắng che.` : '')
      : sun.altitude > -6 ? (sun.azimuth < 180 ? 'Trời rạng sáng.' : 'Trời chạng vạng.') + (pl ? ' ' + pl + '.' : '')
      : (pl ? pl + '.' : 'Không hành tinh sáng nào trên trời lúc đó.');
    const fmt = t => { const x = new Date(t.date.getTime() + (+i.tz || 7) * 3600e3); return `${x.getUTCHours()}:${String(x.getUTCMinutes()).padStart(2, '0')}`; };
    const gs = [], gr = [];
    hidden.forEach(b => { let rise = null, set = null; try { rise = Astronomy.SearchRiseSet(b, obs, +1, date, 1); set = Astronomy.SearchRiseSet(b, obs, -1, new Date(date.getTime() - 864e5), 1); } catch (e) {}
      if (rise && rise.date - date < 6 * 36e5) gr.push(PNAME[b]); else if (set && set.date < date) gs.push(PNAME[b]); });
    root.querySelector('.sc-gone').textContent = [gs.length ? gs.join(', ') + ' đã lặn' : '', gr.length ? gr.join(', ') + ' chưa mọc' : ''].filter(Boolean).join(' · ');
    if (!up.length) root.querySelector('.sc-tap').remove();
    const cv = root.querySelector('.sc-cv'), ctx = cv.getContext('2d'), sil = root.querySelector('.sc-sil'), pop = root.querySelector('.sc-pop');
    const vec = (alt, az) => [Math.cos(alt * D) * Math.sin(az * D), Math.cos(alt * D) * Math.cos(az * D), Math.sin(alt * D)];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const focus = sun.altitude > 0 ? { az: sun.azimuth } : (up.slice().sort((a, b) => b.alt - a.alt)[0] || { az: (sun.azimuth + 180) % 360 }), AZ0 = focus.az, hits = [];
    // màu trời theo độ cao Mặt Trời: đêm, chạng vạng / rạng đông, ban ngày
    const sa = sun.altitude, mode = sa < -12 ? 'dem' : sa < -4 ? 'toi' : sa < 2 ? 'rang' : 'ngay';
    const SKYC = { dem: ['#05081c', '#121a3d', '#2a2f5c'], toi: ['#0a1236', '#25306a', '#5a4a7e'], rang: ['#1d3270', '#6a6fa8', '#e7a27a'], ngay: ['#2f6fc4', '#5f9be0', '#a9d1f2'] }[mode];
    const starA = { dem: 1, toi: .55, rang: .18, ngay: 0 }[mode];
    root.classList.toggle('sc-day', mode === 'ngay' || mode === 'rang');
    const [gTop, gMid, gBot] = SKYC;
    function draw(p) {
      const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!W || !H) return;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, gTop); g.addColorStop(.6, gMid); g.addColorStop(1, gBot); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const alt0 = 62 - 42 * p, az0 = AZ0 - 12 + 12 * p;
      const f = vec(alt0, az0), r = [f[1], -f[0], 0], rl = Math.hypot(r[0], r[1]) || 1; r[0] /= rl; r[1] /= rl;
      const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      const fov = W > 800 ? 100 : 115, K2 = Math.max(W, H * .75) / (2 * Math.tan(fov * D / 4));
      const P = (alt, az) => { const v = vec(alt, az), dd = dot(v, f); if (dd < -0.2) return null; return [W / 2 + dot(v, r) / (1 + dd) * K2, H * .62 - dot(v, u) / (1 + dd) * K2]; };
      ctx.font = '600 12px Inter, system-ui, sans-serif';
      const labs = [];
      const labAt = (x, y, txt) => { const w = ctx.measureText(txt).width; let lx = x + 9, ly = y + 4; for (let k = 0; k < 4 && labs.some(r => lx < r[0] + r[2] && lx + w > r[0] && Math.abs(ly - r[1]) < 14); k++) { if (k === 0) { lx = x - 9 - w; } else { ly += 15; lx = x + 9; } } labs.push([lx, ly, w]); return [lx, ly]; };
      if (starA > 0) { ctx.strokeStyle = `rgba(200,215,255,${(.22 * starA).toFixed(3)})`; ctx.lineWidth = .8; ctx.beginPath();
      lines.forEach(l => { let pen = false; l.forEach(pt => { const q = pt.alt > -2 && P(pt.alt, pt.az); if (!q) { pen = false; return; } pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); pen = true; }); }); ctx.stroke(); }
      if (starA > 0) stars.forEach(s => { const q = P(s.alt, s.az); if (!q || q[0] < -5 || q[0] > W + 5 || q[1] < -5 || q[1] > H + 5) return; const rr = Math.max(.5, 2.3 - s.m * .38);
        if (s.m < 1.6) { const gg = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], rr * 6); gg.addColorStop(0, 'rgba(255,255,255,.45)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(q[0], q[1], rr * 6, 0, 7); ctx.fill(); }
        ctx.fillStyle = `rgba(255,255,255,${(Math.min(1, 1.15 - s.m * .13) * starA).toFixed(3)})`; ctx.beginPath(); ctx.arc(q[0], q[1], rr, 0, 7); ctx.fill(); });
      // Mặt Trời khi đã mọc
      if (sun.altitude > -1) { const q = P(sun.altitude, sun.azimuth); if (q) { const gg = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 90); gg.addColorStop(0, 'rgba(255,250,230,1)'); gg.addColorStop(.12, 'rgba(255,240,200,.95)'); gg.addColorStop(.35, 'rgba(255,220,170,.35)'); gg.addColorStop(1, 'rgba(255,220,170,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(q[0], q[1], 90, 0, 7); ctx.fill();
        ctx.font = '600 12px Inter, system-ui, sans-serif'; const [lx, ly] = labAt(q[0] + 7, q[1], 'Mặt Trời'); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,40,90,.6)'; ctx.strokeText('Mặt Trời', lx, ly); ctx.fillStyle = '#fff'; ctx.fillText('Mặt Trời', lx, ly); } }
      ctx.font = '600 12px Inter, system-ui, sans-serif'; hits.length = 0;
      ctx.globalAlpha = mode === 'ngay' ? .75 : 1;
      up.forEach(x => { const q = P(x.alt, x.az); if (!q) return; hits.push({ b: x.b, x: q[0], y: q[1] });
        const moon = x.b === 'Moon', c = moon ? '246,238,220' : '240,128,90';
        const gg = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], moon ? 22 : 16); gg.addColorStop(0, `rgba(${c},.6)`); gg.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(q[0], q[1], moon ? 22 : 16, 0, 7); ctx.fill();
        ctx.fillStyle = `rgb(${c})`; ctx.beginPath(); ctx.arc(q[0], q[1], moon ? 6 : 3.6, 0, 7); ctx.fill();
        const [lx, ly] = labAt(q[0], q[1], PNAME[x.b]); ctx.lineWidth = 3; ctx.strokeStyle = '#05081c'; ctx.strokeText(PNAME[x.b], lx, ly); ctx.fillStyle = '#F6EEDC'; ctx.fillText(PNAME[x.b], lx, ly); });
      ctx.globalAlpha = 1;
      const hq = mode === 'dem' || mode === 'toi' ? P(0, az0) : null; if (hq) { const top = Math.min(hq[1], H) - 160, gl = ctx.createLinearGradient(0, top, 0, top + 160); gl.addColorStop(0, 'rgba(90,106,160,0)'); gl.addColorStop(1, 'rgba(90,106,160,.32)'); ctx.fillStyle = gl; ctx.fillRect(0, top, W, H - top); }
    }
    function tick() {
      const rc = root.getBoundingClientRect(), stage = root.firstElementChild, total = Math.max(1, root.offsetHeight - stage.offsetHeight), top0 = parseFloat(getComputedStyle(stage).top) || 0;
      const p = Math.min(1, Math.max(0, (top0 - rc.top) / total));
      draw(p);
      const e = 1 - Math.pow(1 - Math.min(1, p / .85), 3);
      if (sil) sil.style.transform = `translateY(${((1 - e) * 100).toFixed(2)}%)`;
      root.style.setProperty('--p', p.toFixed(3));
      document.body.classList.toggle('in-scene', rc.top <= top0 + 1 && p < .98);
      root.classList.toggle('s1', p > .1); root.classList.toggle('s2', p > .2 && p < .78); root.classList.toggle('s3', p > .78); root.classList.toggle('s0', p < .04);
      if (p >= .78) pop.hidden = true;
    }
    cv.addEventListener('click', e => { const rc = cv.getBoundingClientRect(), x = e.clientX - rc.left, yy = e.clientY - rc.top, hh = hits.find(t => Math.hypot(t.x - x, t.y - yy) < 28);
      if (!hh) { pop.hidden = true; return; } root.classList.add('tapped'); const hs = houses[hh.b];
      pop.innerHTML = `<b>${PNAME[hh.b]}${hs ? ` · nhà ${hs} trong lá số của bạn` : ''}</b>${hh.b === 'Moon' ? 'Mặt Trăng' : 'Sao'} của ${PKW[hh.b]}${hs ? `, nằm ở mảng ${HAREA[hs]}` : ''}. <button type="button" class="fl-link sc-more">Xem trong lá số chiêm tinh ›</button>`;
      pop.hidden = false; const pw = Math.min(260, rc.width - 20), below = hh.y + 20 + 130 < rc.height;
      pop.style.width = pw + 'px'; pop.style.left = Math.min(rc.width - pw - 10, Math.max(10, hh.x - 40)) + 'px'; pop.style.top = (below ? hh.y + 20 : Math.max(10, hh.y - 150)) + 'px';
      pop.querySelector('.sc-more').onclick = () => open('laso', 'as'); });
    SC = { tick };
    tick();
  }
  { let raf = 0; const run = () => { raf = 0; if (SC && !hero.hidden) SC.tick(); };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(run); }, { passive: true }); addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(run); });
    document.addEventListener('tc:skin', () => setTimeout(run, 50)); }

  /* ---------- Hôm nay của bạn: tính bằng công thức (today.js), chọn được ngày khác ---------- */
  function localYmd(dt) { return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`; }
  function renderToday(R, ymd) {
    if (typeof TODAY === 'undefined' || !R) return;
    let T; try { T = TODAY.build(R, ymd); } catch (e) { console.error(e); todayBox.innerHTML = ''; return; }
    const isToday = ymd === localYmd(new Date()), li = a => a.map(x => `<li>${esc(x)}</li>`).join('');
    const mood = T.moon ? [T.moon.hit ? T.moon.hit.text + '.' : '', T.moon.houseTxt].filter(Boolean).join(' ') : '';
    todayBox.innerHTML = `<div class="fl-td-head"><div class="fl-td-num" aria-hidden="true">${T.d}</div><div class="fl-td-hx"><h2 class="fl-sec-h">${isToday ? 'Hôm nay của bạn' : 'Ngày bạn chọn'}</h2>
        <div class="fl-td-date">${T.thu}, ${T.d}/${T.m}/${T.y} · ngày ${esc(T.gz)}${T.lunar ? ' · ' + T.lunar : ''}</div></div>
        <div class="fl-td-nav"><button type="button" class="btn-ghost btn-sm" data-step="-1" aria-label="Ngày trước">‹</button><input type="date" value="${ymd}" aria-label="Chọn ngày"><button type="button" class="btn-ghost btn-sm" data-step="1" aria-label="Ngày sau">›</button>${isToday ? '' : '<button type="button" class="btn-ghost btn-sm" data-today>Hôm nay</button>'}</div></div>
      <div class="fl-mood" hidden></div>
      <h3 class="fl-td-theme">${esc(T.theme)}</h3>
      <div class="fl-td-tags"><span class="fl-td-tag ${T.hoang ? 'good' : 'bad'}">Ngày ${T.hoang ? 'hoàng đạo' : 'hắc đạo'} (${T.dayThan})</span>${T.notes.slice(0, 1).map(n => `<span class="fl-td-tag ${/xung|hại/.test(n) ? 'bad' : 'good'}">${esc(n[0].toUpperCase() + n.slice(1))}</span>`).join('')}</div>
      <div class="fl-td-cols"><div><h4>Nên</h4><ul>${li(T.nen.slice(0, 2))}</ul></div><div><h4>Tránh</h4><ul>${li(T.tranh.slice(0, 2))}</ul></div></div>
      <p class="fl-td-line"><b>Giờ tốt:</b> ${T.gio.map(g => g.gio).join(', ') || 'không có giờ hoàng đạo ban ngày'}</p>
      ${mood ? `<p class="fl-td-line"><b>Tâm trạng:</b> ${esc(mood)}</p>` : ''}
      
      <details class="fl-td-why"><summary>Vì sao?</summary> Bát tự, ngày ${esc(T.gz)} là ngày ${T.god} với nhật chủ ${esc(R.bazi.dayMaster)}${T.notes.length ? '; ' + esc(T.notes.join(', ')) : ''}. Chiêm tinh, Mặt Trăng ở ${T.moon ? T.moon.sign : '?'}${T.moon && T.moon.house ? ', nhà ' + T.moon.house : ''}. Lịch Việt, ngày ${T.dayThan}, giờ hoàng đạo theo 12 thần. Thần số, số ngày cá nhân ${T.pday.n}.</details>
      <div class="fl-ck"></div>
      <div class="fl-ke"></div>
      <div class="fl-push" hidden></div>`;
    const go = v => { renderToday(R, v); anim(todayBox, [{ opacity: .3, transform: 'perspective(900px) rotateX(8deg) translateY(6px)' }, { opacity: 1, transform: 'none' }], 380); };
    todayBox.querySelector('input[type=date]').onchange = e => e.target.value && go(e.target.value);
    todayBox.querySelectorAll('[data-step]').forEach(bt => bt.onclick = () => { const [y, m, d] = ymd.split('-').map(Number); go(localYmd(new Date(y, m - 1, d + +bt.dataset.step))); });
    const tb = todayBox.querySelector('[data-today]'); if (tb) tb.onclick = () => go(localYmd(new Date()));
    const dayTxt = `Ngày ${T.thu}, ${T.d}/${T.m}/${T.y} (${T.gz}${T.lunar ? ', ' + T.lunar : ''}): chủ đề "${T.theme}"; ngày ${T.god} với nhật chủ; ${T.hoang ? 'hoàng đạo' : 'hắc đạo'} ${T.dayThan}${T.notes.length ? '; ' + T.notes.join(', ') : ''}; nên: ${T.nen.join('; ')}; nên tránh: ${T.tranh.join('; ')}; giờ tốt: ${T.gio.map(g => g.gio).join(', ') || 'không'}; Mặt Trăng ở ${T.moon ? T.moon.sign : '?'}${T.moon && T.moon.house ? ' nhà ' + T.moon.house : ''}${mood ? ' (' + mood + ')' : ''}; số ngày cá nhân ${T.pday.n}.`;
    lastYmd = ymd; renderKe(R, ymd, isToday, dayTxt); moodTip(T, ymd); renderCheck(R, T, ymd, isToday);
    document.dispatchEvent(new CustomEvent('tc:today', { detail: { isToday } })); // push.js gắn nút "Nhắc tôi mỗi ngày"
  }

  /* ---------- Kể nghe: than riêng, chỉ lưu trên máy này ---------- */
  const KE_KEY = 'tuchieu:ke', KE_MAX = 3;
  const keId = R => [R.input.name, R.input.date, R.input.time || ''].join('|');
  function keAll() { try { return JSON.parse(localStorage.getItem(KE_KEY)) || {}; } catch (e) { return {}; } }
  function keSave(all) { try { localStorage.setItem(KE_KEY, JSON.stringify(all)); } catch (e) {} }
  const keGet = (R, ymd) => ((keAll()[keId(R)] || {})[ymd]) || [];
  function kePut(R, ymd, list) { const all = keAll(), id = keId(R); all[id] = all[id] || {}; if (list.length) all[id][ymd] = list; else delete all[id][ymd]; keSave(all);
    document.dispatchEvent(new CustomEvent('tc:ke', { detail: { id, ymd, list } })); } // auth.js đồng bộ nếu người dùng bật
  // auth.js vừa kéo lời kể từ tài khoản về: vẽ lại thẻ Hôm nay
  let lastYmd = null;
  document.addEventListener('tc:ke-refresh', () => { if (UI.R() && lastYmd) renderToday(UI.R(), lastYmd); });
  document.addEventListener('tc:points', () => { const f = todayBox.querySelector('.fl-ke textarea'); if (UI.R() && lastYmd && !(f && (f.value || f.disabled || document.activeElement === f))) renderToday(UI.R(), lastYmd); });
  // dấu hiệu nguy hiểm: hiện ngay chỗ có người thật hỗ trợ, không chờ AI
  const deacc = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  function risky(t) {
    const x = t.toLowerCase(), y = deacc(x);
    if (/tự tử|tự sát|tu sat|không muốn sống|khong muon song|không thiết sống|khong thiet song|chán sống|chan song|kết liễu|ket lieu|tự làm (hại|đau)|tu lam (hai|dau)|rạch tay|rach tay|cắt tay|cat tay|chết quách|chet quach|nhảy cầu|nhay cau|muốn biến mất|muon bien mat|không muốn tỉnh dậy|khong muon tinh day/.test(x + ' ' + y)) return true;
    const m = y.match(/(\S+)\s+muon chet/); if (!/muon chet/.test(y)) return false;
    return !m || !/^(met|nong|doi|vui|so|lo|ngai|lanh|them|kho|cuoi|chan|dau|buon|ret|nhuc|xau|ho|ngu|ngai)$/.test(m[1]);
  }
  const HELP = `<div class="fl-ke-help" role="note"><b>Bạn không phải một mình.</b> Nếu bạn đang nghĩ tới chuyện làm hại bản thân, hãy nói ngay với một người bạn tin, hoặc gọi đường dây Ngày Mai <a href="tel:0963061414">096 306 1414</a> (13h–20h30, thứ Tư đến Chủ nhật, miễn phí). Đang gặp nguy hiểm thì gọi <a href="tel:115">115</a>.</div>`;
  let keCtl = null;
  function renderKe(R, ymd, isToday, dayTxt) {
    const box = todayBox.querySelector('.fl-ke'); if (!box) return;
    const list = keGet(R, ymd), days = Object.keys(keAll()[keId(R)] || {}).length;
    const item = e => `<div class="fl-ke-it"><div class="fl-ke-q">${esc(e.q)}</div>${risky(e.q) ? HELP : ''}<div class="fl-ke-a">${UI.md(e.a)}</div></div>`;
    // có điểm: 3 lần đầu mỗi ngày miễn phí, sau đó 1 điểm, tối đa 10 (đếm theo tài khoản); chưa đăng nhập: 3 lần
    const P = window.TCPTS, pon = !!(P && P.on), pin = pon && P.logged();
    const keFree = pon ? 1 : KE_MAX; // có điểm: lần đầu mỗi ngày miễn phí; chưa bật điểm: như cũ 3 lần
    const used = pin ? Math.max(P.state.keToday, list.length) : list.length, max = pin ? 10 : keFree, left = max - used, paid = pin && used >= keFree;
    box.innerHTML = `${isToday ? `<div class="fl-ke-top">${list.length ? '' : DD('C')}<h4>Hôm nay của bạn thế nào?</h4></div>` : list.length ? '<h4>Bạn đã kể hôm đó</h4>' : ''}
      <div class="fl-ke-list">${list.map(item).join('')}</div>
      ${isToday ? (left > 0 ? `<form class="fl-ke-f"><textarea rows="2" maxlength="800" placeholder="${list.length ? 'Kể tiếp…' : 'Kể nghe, chuyện gì cũng được…'}" aria-label="Kể chuyện hôm nay"></textarea><button type="submit" class="btn-primary btn-sm">Gửi${paid ? '<span class="pts-tag"> · 1 điểm</span>' : ''}</button></form>${pin && !paid ? `<p class="small muted fl-ke-left">Hôm nay còn ${keFree - used} lần miễn phí, sau đó 1 điểm mỗi lần.</p>` : ''}`
        : pon && !pin ? `<p class="small muted">Hôm nay bạn đã kể lần miễn phí rồi. <button type="button" class="fl-link fl-ke-login">Đăng nhập</button> để kể thêm (1 điểm mỗi lần).</p>`
        : `<p class="small muted">Hôm nay bạn kể đủ ${max} lần rồi, mai kể tiếp nhé.</p>`) : ''}
      <p class="fl-ke-st small" aria-live="polite"></p>
      ${days ? `<p class="fl-ke-note small"><button type="button" class="fl-ke-old">Những ngày đã kể (${days})</button></p>` : ''}`;
    const ob = box.querySelector('.fl-ke-old'); if (ob) ob.onclick = () => keSheet(R);
    const kl = box.querySelector('.fl-ke-login'); if (kl) kl.onclick = () => window.TCAUTH && TCAUTH.login();
    const f = box.querySelector('form'); if (!f) return;
    const ta = f.querySelector('textarea'), st = box.querySelector('.fl-ke-st');
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit(); } };
    f.onsubmit = async e => {
      e.preventDefault(); const q = ta.value.trim(); if (!q) return;
      // lần đầu: hỏi đồng ý gửi lời kể tới dịch vụ AI (im lặng không tính là đồng ý)
      let agreed = false; try { agreed = !!localStorage.getItem('tuchieu:ke-ok'); } catch (x) {}
      if (!agreed) {
        if (!box.querySelector('.fl-ke-ok')) {
          f.insertAdjacentHTML('beforebegin', `<div class="fl-ke-ok"><span>Tứ Chiếu dùng AI để nghe và đáp, không ai khác đọc lời kể của bạn. <a href="/chinh-sach-bao-mat.html" target="_blank" rel="noopener">chi tiết</a></span><button type="button" class="btn-primary btn-sm">Đồng ý và gửi</button></div>`);
          box.querySelector('.fl-ke-ok button').onclick = () => { try { localStorage.setItem('tuchieu:ke-ok', new Date().toISOString()); } catch (x) {} box.querySelector('.fl-ke-ok').remove(); f.requestSubmit(); };
        }
        return;
      }
      const it = document.createElement('div'); it.className = 'fl-ke-it'; it.innerHTML = `<div class="fl-ke-q">${esc(q)}</div>${risky(q) ? HELP : ''}<div class="fl-ke-a"><div class="fl-think sm">${DD('G')}<p class="fl-wait">Đang nghe<span class="fl-dots"><i></i><i></i><i></i></span></p></div></div>`;
      box.querySelector('.fl-ke-list').append(it); const a = it.querySelector('.fl-ke-a');
      ta.value = ''; ta.disabled = f.querySelector('button').disabled = true; st.textContent = '';
      keCtl = new AbortController(); let text = '';
      try {
        const body = { mode: 'ke', brief: UI.brief(), today: dayTxt, text: q, history: list.slice(-4) };
        if (pon) await P.before(body); // đã quá 3 lần: hỏi đăng nhập hoặc báo hết điểm
        const res = await fetch('/api/luangiai', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-access-code': UI.code(), ...(pon ? await P.headers() : {}) }, signal: keCtl.signal,
          body: JSON.stringify(body) });
        if (!res.ok) { let j = {}; try { j = await res.json(); } catch (x) {} if (pon) P.fail(res.status, j); throw new Error(j.error || 'Máy chủ báo lỗi (' + res.status + ').'); }
        if (pon) { P.after(res); if (pin) P.state.keToday = used + 1; }
        const rd = res.body.getReader(), dec = new TextDecoder();
        for (;;) { const { done, value } = await rd.read(); if (done) break; text += dec.decode(value, { stream: true }); a.innerHTML = UI.md(text.split('\u0000ERR:')[0]); }
        if (text.includes('\u0000ERR:')) throw new Error(text.split('\u0000ERR:')[1] || 'Bị gián đoạn giữa chừng. Bấm Gửi lại.');
        kePut(R, ymd, [...list, { q, a: text, t: Date.now() }]);
        renderKe(R, ymd, isToday, dayTxt);
      } catch (err) {
        if (!text) { it.remove(); ta.value = q; }
        else kePut(R, ymd, [...list, { q, a: text.split('\u0000ERR:')[0], t: Date.now() }]);
        st.innerHTML = `<span class="fl-oops sm">${DD('E')}<span><span class="err">Chưa gửi được.</span> Kiểm tra mạng rồi bấm Gửi lại. <small class="muted">${esc(err.message)}</small></span></span>`; ta.disabled = f.querySelector('button').disabled = false;
      }
    };
  }
  function keSheet(R) {
    const mine = keAll()[keId(R)] || {}, ds = Object.keys(mine).sort().reverse();
    const fmt = d => { const [y, m, dd] = d.split('-'); return `${+dd}/${+m}/${y}`; };
    UI.openSheet(`<h3 id="sheetTitle" style="margin:0 0 6px">Những ngày đã kể</h3><p class="small muted" style="margin:0 0 14px">Chỉ nằm trên máy này. Xóa là mất hẳn.</p>
      ${ds.length ? ds.map(d => `<section class="fl-ke-day" data-d="${d}"><div class="fl-ke-dh"><b>${fmt(d)}</b><button type="button" class="btn-ghost btn-sm" data-del="${d}">Xóa ngày này</button></div>
        ${mine[d].map(e => `<div class="fl-ke-q">${esc(e.q)}</div><div class="fl-ke-a">${UI.md(e.a)}</div>`).join('')}</section>`).join('') : `<div class="fl-empty">${DD('D')}<p class="muted">Chưa có ngày nào. Kể một chuyện ở thẻ Hôm nay là ngày đó được lưu ở đây.</p></div>`}`);
    document.querySelectorAll('#sheet [data-del]').forEach(b => b.onclick = () => { kePut(R, b.dataset.del, []); b.closest('.fl-ke-day').remove(); renderToday(R, localYmd(new Date())); });
  }

  /* ---------- Bạn: luận giải là phần chính ---------- */
  const say = synth.querySelector('.fl-say'), chList = synth.querySelector('.fl-chlist'), chHead = synth.querySelector('.fl-chap-h'), lFoot = synth.querySelector('.fl-luan-foot'), lSrc = synth.querySelector('.fl-luan-src');
  const CH_EL = [[/tính cách/i, 'moc'], [/sự nghiệp|tài chính|tiền/i, 'kim'], [/tình cảm|quan hệ/i, 'hoa'], [/thời vận|năm/i, 'tho'], [/khác nhau/i, 'diff'], [/lời khuyên|nên làm/i, 'thuy']];
  function rKey() { const s = UI.saved(); return s ? 'tuchieu:reading:' + [s.name, s.date, s.time, s.placeName, s.gender].join('|') : ''; }
  function firstSentence(t) { t = t.replace(/\s+/g, ' ').trim(); const m = t.match(/^.{20,160}?[.!?](\s|$)/); return m ? m[0].trim() : t.slice(0, 140) + (t.length > 140 ? '…' : ''); }
  let view = 'list'; try { view = localStorage.getItem('tuchieu:chview') || 'list'; } catch (e) {}
  function buildLuan() {
    const secs = [...$('#aiOut').querySelectorAll('.rd-sec')];
    if (!secs.length) { // chưa có luận giải: một lời mời
      chHead.hidden = lFoot.hidden = true; chList.innerHTML = ''; synth.classList.remove('has-luan');
      const err = $('#aiStatus .err'); synth.classList.toggle('has-err', !!err);
      say.innerHTML = err ? `<span class="fl-lab">Bốn lá số cùng nói</span><div class="fl-oops">${DD('E')}<div><p class="fl-say-big">Chưa đọc xong.</p><p class="small muted">Kiểm tra mạng rồi bấm Đọc lại. ${esc(err.textContent)}</p></div></div><button type="button" class="btn-primary" id="flRead">Đọc lại</button>`
        : `<span class="fl-lab">Bốn lá số cùng nói</span><p class="fl-say-big">Bát tự, Tử vi, Chiêm tinh và Thần số đọc chéo nhau, ra một kết luận về bạn.</p><button type="button" class="btn-primary" id="flRead">Đọc luận giải</button>`;
      say.querySelector('#flRead').onclick = startRead;
      return; }
    buildDone(secs);
  }
  function startRead() { $('#aiGo').click(); synth.classList.add('streaming'); synth.classList.remove('has-err', 'has-luan', 'show-full'); chHead.hidden = lFoot.hidden = true; chList.innerHTML = '';
        say.innerHTML = `<span class="fl-lab">Bốn lá số cùng nói</span><div class="fl-think">${DD('H') || '<div class="fl-skel"><i></i><i></i><i style="width:62%"></i></div>'}<p class="fl-wait">Đang đọc chéo bốn lá số<span class="fl-dots"><i></i><i></i><i></i></span></p></div>`; }
  function buildDone(secs) {
    synth.classList.add('has-luan'); synth.classList.remove('streaming', 'has-err');
    const get = sec => ({ title: sec.querySelector('.rd-toggle').textContent.trim(), body: sec.querySelector('.rd-body') });
    const all = secs.map(get), quick = all.find(x => /đọc nhanh/i.test(x.title)), main = all.find(x => /cùng nói|chân dung/i.test(x.title));
    const mp = main && main.body.querySelector('p');
    say.innerHTML = `<span class="fl-lab">Bốn lá số cùng nói</span>${mp ? `<p class="fl-say-big">${mp.innerHTML}</p>` : ''}${quick ? `<ul class="fl-say-list">${[...quick.body.querySelectorAll('li')].slice(0, 4).map(li => `<li>${li.innerHTML}</li>`).join('')}</ul>` : ''}${main && main.body.children.length > 1 ? '<button type="button" class="fl-link" data-ch="main">Đọc tiếp ›</button>' : ''}`;
    const chSec = all.find(x => /^các chương$/i.test(x.title));
    if (chSec) { buildChapters(chSec, all.filter(x => x !== quick && x !== main && x !== chSec)); finishLuan(main); return; }
    const chs = all.filter(x => x !== quick && x !== main);
    chList.innerHTML = chs.map((c, i) => { const e = (CH_EL.find(([r]) => r.test(c.title)) || [0, 'tho'])[1];
      return `<button type="button" class="fl-ch el-${e}" data-ch="${i}"><span class="fl-ch-t">${esc(c.title)}</span><span class="fl-ch-s">${esc(firstSentence(c.body.textContent))}</span><span class="fl-ch-go" aria-hidden="true">›</span></button>`; }).join('');
    chHead.hidden = !chs.length; allBtn.hidden = true; lFoot.hidden = false; setView(view);
    anim(say, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 600);
    [...say.children].forEach((c, i) => anim(c, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 500 + i * 120));
    revealChs();
    const openCh = (c, from) => { UI.openSheet(`<div class="sh-top"><div><span class="fl-lab">Luận giải</span><h3 id="sheetTitle">${esc(c.title)}</h3></div></div><div class="ai-out">${c.body.innerHTML}</div>`, from); popFrom(from); chOpen = true; };
    chList.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => openCh(chs[+b.dataset.ch], b));
    const more = say.querySelector('[data-ch=main]'); if (more) more.onclick = () => openCh(main, more);
  }
  /* ---------- Chương viết riêng (từ 30/11/2026): tóm tắt miễn phí, mở chương thì AI mới viết ---------- */
  // giống CHAPTERS trong prompt.js (khóa và tên phải khớp)
  const CHAPTERS = [['tinh-cach', 'Tính cách: điểm mạnh và điểm cần lưu ý'], ['su-nghiep', 'Sự nghiệp và tài chính'], ['tinh-cam', 'Tình cảm và các mối quan hệ'],
    ['cach-tuvi', 'Các cách nổi bật trên lá số Tử vi'], ['thoi-van', 'Thời vận 3 năm tới'], ['khac-nhau', 'Chỗ các trường phái nói khác nhau'], ['loi-khuyen', 'Lời khuyên cụ thể']];
  const allBtn = chHead.querySelector('.fl-ch-all');
  const norm = t => t.toLowerCase().normalize('NFC').replace(/[*:\s]+/g, ' ').trim();
  const chKey = k => rKey() + '#ch:' + k;
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let curChs = [];
  function buildChapters(chSec, extra) {
    const lis = [...chSec.body.querySelectorAll('li')].map(li => li.textContent.trim());
    curChs = CHAPTERS.map(([k, t]) => { const li = lis.find(x => norm(x).startsWith(norm(t))); if (!li) return null; const at = li.toLowerCase().indexOf(t.toLowerCase()), rest = at >= 0 ? li.slice(at + t.length) : li.slice(li.indexOf(':') + 1); return { k, t, s: rest.replace(/^[\s*:.\-–]+/, '').trim() }; }).filter(Boolean);
    if (!curChs.length) curChs = CHAPTERS.filter(([k]) => k !== 'cach-tuvi' || /\[TỬ VI/.test(UI.brief())).map(([k, t]) => ({ k, t, s: '' }));
    chList.innerHTML = curChs.map((c, i) => { const e = (CH_EL.find(([r]) => r.test(c.t)) || [0, 'tho'])[1];
      return `<button type="button" class="fl-ch el-${e}" data-k="${c.k}"><span class="fl-ch-t">${esc(c.t)}</span><span class="fl-ch-s">${esc(c.s || 'Bấm để đọc chương này.')}</span><span class="fl-ch-p"></span><span class="fl-ch-go" aria-hidden="true">›</span></button>`; }).join('');
    chList.querySelectorAll('[data-k]').forEach(b => b.onclick = () => openChapter(curChs.find(c => c.k === b.dataset.k), b));
    chHead.hidden = false; lFoot.hidden = false; setView(view); paintCh();
  }
  function finishLuan(main) {
    anim(say, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 600);
    [...say.children].forEach((c, i) => anim(c, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 500 + i * 120));
    revealChs();
    const more = say.querySelector('[data-ch=main]');
    if (more) more.onclick = () => { UI.openSheet(`<div class="sh-top"><div><span class="fl-lab">Luận giải</span><h3 id="sheetTitle">${esc(main.title)}</h3></div></div><div class="ai-out">${main.body.innerHTML}</div>`, more); popFrom(more); chOpen = true; };
  }
  // nhãn trên từng chương: Đã mở / Miễn phí / 3 điểm, và nút Mở hết
  function allCost() { const P = window.TCPTS; if (!P || !P.on) return 0;
    const locked = curChs.filter(c => !P.state.unlocked.has(c.k) && !lsGet(chKey(c.k))).length;
    return Math.min(25, 5 * Math.max(0, locked - (P.state.freeUsed ? 0 : 1))); }
  function paintCh() {
    const P = window.TCPTS, on = !!(P && P.on);
    chList.querySelectorAll('[data-k]').forEach(b => { const k = b.dataset.k, p = b.querySelector('.fl-ch-p'); if (!p) return;
      const done = !!lsGet(chKey(k)) || (on && P.state.unlocked.has(k));
      p.textContent = !on ? '' : done ? 'Đã mở' : !P.logged() || !P.state.freeUsed ? 'Miễn phí 1 chương' : '5 điểm';
      p.className = 'fl-ch-p' + (done ? ' done' : ''); });
    const n = allCost(); allBtn.hidden = !on || !curChs.length || n === 0; allBtn.textContent = `Mở hết · ${n} điểm`;
  }
  document.addEventListener('tc:points', paintCh);
  // bấm Viết lại rồi chọn Thôi (hoặc thiếu điểm): trả lại bài đang có
  document.addEventListener('tc:read-cancel', () => { synth.classList.remove('streaming'); buildLuan(); });
  async function openChapter(c, from) {
    if (!c) return;
    const shell = body => `<div class="sh-top"><div><span class="fl-lab">Luận giải · đọc kỹ</span><h3 id="sheetTitle">${esc(c.t)}</h3></div></div><div class="ai-out fl-ch-out">${body}</div>`;
    const cached = lsGet(chKey(c.k));
    if (cached) { UI.openSheet(shell(UI.md(cached)), from); popFrom(from); chOpen = true; return; }
    const P = window.TCPTS;
    if (P && P.on && !P.logged()) { P.askLogin('Đăng nhập để đọc miễn phí 1 chương tự chọn. Các chương khác 5 điểm mỗi chương.'); return; }
    UI.openSheet(shell(`<div class="fl-think">${DD('H')}<p class="fl-wait">Đang viết chương này<span class="fl-dots"><i></i><i></i><i></i></span></p></div>`), from); popFrom(from); chOpen = true;
    const out = $('#sheet .fl-ch-out');
    try {
      const text = await UI.aiStream({ mode: 'chuong', chapter: c.k, brief: UI.brief(), first: UI.first(), focus: ($('#focus') || {}).value, ctx: ($('#ctx') || {}).value || '' }, t => { if (out.isConnected) out.innerHTML = UI.md(t); });
      lsSet(chKey(c.k), text); if (P && P.on) P.unlock(c.k); paintCh();
    } catch (e) {
      if (e.points) { $('#sheet [data-close]')?.click(); return; }
      if (out.isConnected) out.innerHTML = e.name === 'AbortError' ? '<p class="muted">Đã dừng.</p>' : `<p class="err">${esc(e.message)}</p>`;
    }
  }
  allBtn.onclick = async () => {
    const P = window.TCPTS; if (!P || !P.on) return;
    if (!P.logged()) { P.askLogin('Đăng nhập để mở các chương.'); return; }
    const n = allCost(), keys = curChs.map(c => c.k), bal = P.state.balance ?? 0; if (!n) return;
    if (bal < n) { P.fail(402, { need: n, balance: bal }); return; }
    const nLeft = curChs.filter(c => !P.state.unlocked.has(c.k) && !lsGet(chKey(c.k))).length;
    const ok = await P.dialog(`<h3>Mở ${nLeft === keys.length ? 'hết ' + keys.length : nLeft + ' chương còn lại'}${nLeft === keys.length ? ' chương' : ''}?</h3><p>Dùng <b>${n} điểm</b>, bạn còn <b>${bal}</b> → <b>${bal - n}</b>. Mở rồi thì đọc lúc nào cũng được, không tốn thêm.</p>`, [{ t: 'Thôi', v: false }, { t: `Mở hết · ${n} điểm`, v: true, primary: true }]);
    if (!ok) return;
    allBtn.disabled = true;
    try {
      const res = await fetch('/api/luangiai', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-access-code': UI.code(), ...(await P.headers()) }, body: JSON.stringify({ action: 'unlock_all', ckey: P.ckey(), chapters: keys }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { P.fail(res.status, j); if (res.status !== 401 && res.status !== 402) UI.toast(j.error || 'Chưa mở được, thử lại sau.'); return; }
      keys.forEach(k => P.state.unlocked.add(k)); P.state.freeUsed = true; P.state.balance = j.balance; P.refresh();
      UI.toast('Đã mở hết. Bấm chương nào để đọc, không tốn thêm điểm.');
    } finally { allBtn.disabled = false; }
  };

  // đọc xong một chương (đóng khung chương) thì báo cho install.js mời cài lên điện thoại
  let chOpen = false;
  { const sh = $('#sheet'); if (sh) new MutationObserver(() => { if (sh.hidden && chOpen) { chOpen = false; document.dispatchEvent(new CustomEvent('tc:chapter-read')); } }).observe(sh, { attributes: true, attributeFilter: ['hidden'] }); }
  function setView(v, flip) {
    const items = [...chList.children], before = flip && !RM.matches ? items.map(x => x.getBoundingClientRect()) : null;
    view = v; chList.classList.toggle('grid', v === 'grid'); chHead.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); try { localStorage.setItem('tuchieu:chview', v); } catch (e) {}
    if (before) items.forEach((x, i) => { const a = before[i], b = x.getBoundingClientRect();
      x.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)`, opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: vui() ? 420 : 380, easing: EASE(), delay: i * 25, fill: 'backwards' }); }); }
  chHead.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { if (b.dataset.v !== view) setView(b.dataset.v, true); });
  // các chương hiện lần lượt khi cuộn tới
  const chObs = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('seen'); chObs.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
  function revealChs() { [...chList.children].forEach((x, i) => { x.style.setProperty('--i', i % 6); if (chObs && !RM.matches) { x.classList.add('rv'); chObs.observe(x); } }); }
  synth.querySelector('#flFull').onclick = () => { synth.classList.toggle('show-full'); const on = synth.classList.contains('show-full'); synth.querySelector('#flFull').textContent = on ? 'Thu gọn luận giải đầy đủ' : 'Đọc luận giải đầy đủ ›'; if (on) lSrc.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  document.addEventListener('tc:reading', e => { const k = rKey(); if (k && e.detail) try { localStorage.setItem(k, e.detail); } catch (er) {} setTimeout(buildLuan, 0); });
  function restoreReading() { const k = rKey(); let t = null; try { t = k && localStorage.getItem(k); } catch (e) {} if (t) UI.setReading(t); buildLuan(); }

  /* ---------- Thanh hỏi ở đáy: mở khung hỏi đáp ---------- */
  const askSheet = el('div', 'fl-asksheet'); askSheet.hidden = true; askSheet.setAttribute('role', 'dialog'); askSheet.setAttribute('aria-label', 'Hỏi Tứ Chiếu');
  askSheet.innerHTML = '<div class="fl-as-bg"></div><div class="fl-as-panel"><div class="fl-as-top"><b>Hỏi Tứ Chiếu</b><button type="button" class="fl-as-x" aria-label="Đóng">×</button></div><div class="fl-as-body"></div></div>';
  document.body.append(askSheet); askSheet.querySelector('.fl-as-body').append(chatSlot); chat.hidden = false;
  const CHIPS = ['Tháng này của tôi thế nào?', 'Năm sau có nên đổi việc không?', 'Tiền bạc của tôi nên giữ thế nào?'];
  const dock = el('form', 'fl-dock'); dock.setAttribute('aria-label', 'Hỏi Tứ Chiếu');
  dock.innerHTML = `<div class="fl-dock-chips">${CHIPS.map(c => `<button type="button" class="fl-chip" data-q="${c}">${c}</button>`).join('')}</div><div class="fl-dock-row"><input name="q" placeholder="Hỏi Tứ Chiếu về bạn…" autocomplete="off" aria-label="Câu hỏi"><button type="submit" class="fl-dock-go" aria-label="Hỏi"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></div>`;
  dock.insertAdjacentHTML('beforeend', '<p class="pts-dock-note"></p>');
  document.body.append(dock);
  function askOpen(q) { askSheet.hidden = false; document.body.classList.add('asking');
    if (q) { $('#ask').value = q; $('#askGo').click(); } else requestAnimationFrame(() => $('#ask').focus({ preventScroll: true }));
    const l = $('#qaList'); requestAnimationFrame(() => { const b = askSheet.querySelector('.fl-as-body'); b.scrollTop = b.scrollHeight; }); }
  function askClose() { askSheet.hidden = true; document.body.classList.remove('asking'); }
  dock.onsubmit = e => { e.preventDefault(); const q = dock.q.value.trim(); dock.q.value = ''; askOpen(q); };
  dock.querySelectorAll('.fl-chip').forEach(b => b.onclick = () => askOpen(b.dataset.q || b.textContent));
  askSheet.querySelector('.fl-as-x').onclick = askSheet.querySelector('.fl-as-bg').onclick = askClose;
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !askSheet.hidden) askClose(); });

  /* ---------- Chuyển động phụ ---------- */
  function moveInd() { const b = nav.querySelector('[aria-current=page]'); if (!b) return; ind.style.width = b.offsetWidth + 'px'; ind.style.transform = `translateX(${b.offsetLeft}px)`; ind.style.height = b.offsetHeight + 'px'; ind.style.top = b.offsetTop + 'px'; }
  addEventListener('resize', moveInd);
  // cuộn xuống: ẩn thanh chọn màn cho rộng chỗ đọc; cuộn lên: hiện lại
  let lastY = scrollY, tick = false;
  addEventListener('scroll', () => { if (tick) return; tick = true; requestAnimationFrame(() => { const y = scrollY, d = y - lastY;
    if (Math.abs(d) > 6) { document.body.classList.toggle('fl-down', d > 0 && y > 260); lastY = y; } tick = false; }); }, { passive: true });
  function countDay() { const n = todayBox.querySelector('.fl-td-num'); if (!n || RM.matches) return; const to = +n.textContent, t0 = performance.now(), dur = 550;
    const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); n.textContent = Math.max(1, Math.round(to * e)); if (k < 1) requestAnimationFrame(step); else n.textContent = to; }; requestAnimationFrame(step); }
  function popFrom(from) { const card = $('#sheet .sheet-card'); if (!card || !from || RM.matches) return; const a = from.getBoundingClientRect(), b = card.getBoundingClientRect();
    card.animate([{ transform: `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px,${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${Math.max(.2, a.width / b.width)},${Math.max(.1, a.height / b.height)})`, opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: vui() ? 380 : 340, easing: EASE() }); }

  /* ---------- Tối chấm "Hôm nay có đúng không?" và "Đúng với bạn tới đâu?" ----------
     Lưu trên máy: tuchieu:checkin = { <id lá số>: { <ngày>: { v: 'd'|'h'|'k', pick, said, tag } } } */
  const CK_KEY = 'tuchieu:checkin', CK_NEED = 21;
  const CK_LBL = { d: 'Đúng', h: 'Hơi đúng', k: 'Không' };
  const FACE = { d: '<path d="M13 22 Q20 29 27 22"/>', h: '<path d="M13 24 L27 22"/>', k: '<path d="M13 26 Q20 20 27 26"/>' };
  const face = v => `<svg viewBox="0 0 40 40" class="ck-face" aria-hidden="true"><circle cx="20" cy="20" r="16"/><circle cx="14.5" cy="16" r="1.8" class="f"/><circle cx="25.5" cy="16" r="1.8" class="f"/>${FACE[v]}</svg>`;
  function ckAll() { try { return JSON.parse(localStorage.getItem(CK_KEY)) || {}; } catch (e) { return {}; } }
  function ckMine(R) { return ckAll()[keId(R)] || {}; }
  function ckPut(R, ymd, rec) { const all = ckAll(), id = keId(R); all[id] = all[id] || {}; all[id][ymd] = rec; try { localStorage.setItem(CK_KEY, JSON.stringify(all)); } catch (e) {}
    document.dispatchEvent(new CustomEvent('tc:checkin', { detail: { id, ymd, rec } })); }
  // ba ý sáng nay Tứ Chiếu đã nói, để người dùng nhớ lại khi chấm
  function ckSaid(T) {
    const out = [['theme', T.theme]];
    if (T.moon && T.moon.hit) out.push(['mood', T.moon.hit.text]);
    if (T.nen && T.nen[0]) out.push(['nen', 'Nên: ' + T.nen[0]]);
    if (out.length < 3 && T.tranh && T.tranh[0]) out.push(['tranh', 'Tránh: ' + T.tranh[0]]);
    return out.slice(0, 3);
  }
  const ckTag = T => ({ moon: T.moon && T.moon.hit ? T.moon.hit.kind : '', hoang: !!T.hoang, pday: T.pday ? T.pday.n : null });
  function renderCheck(R, T, ymd, isToday) {
    const box = todayBox.querySelector('.fl-ck'); if (!box) return;
    const mine = ckMine(R), n = Object.keys(mine).length, now = new Date(), hr = now.getHours();
    const yest = localYmd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    // tối nay (từ 17h) chấm hôm nay; sáng hôm sau (trước 12h) còn chấm bù được hôm qua
    let target = null, tT = T;
    if (isToday && hr >= 17 && !mine[ymd]) target = ymd;
    else if (isToday && hr < 12 && !mine[yest]) { target = yest; try { tT = TODAY.build(R, yest); } catch (e) { target = null; } }
    const link = n ? `<button type="button" class="fl-link ck-open">Đúng với bạn tới đâu? <span class="muted">${n >= CK_NEED ? '' : n + '/' + CK_NEED + ' ngày'}</span> ›</button>` : '';
    if (!target) { box.innerHTML = link ? `<div class="ck-line">${link}</div>` : ''; bindOpen(); return; }
    const said = ckSaid(tT), isY = target !== ymd;
    box.innerHTML = `<div class="ck-card"><span class="fl-lab">${isY ? 'Hôm qua' : 'Tối nay'}</span><h3 class="ck-h">${isY ? 'Hôm qua có đúng không?' : 'Hôm nay có đúng không?'}</h3>
      <div class="ck-said"><b>${isY ? 'Hôm qua' : 'Sáng nay'} Tứ Chiếu nói:</b><ul>${said.map(([, t]) => `<li>${esc(t)}</li>`).join('')}</ul></div>
      <div class="ck-three" role="group" aria-label="Chấm điểm">${['d', 'h', 'k'].map(v => `<button type="button" data-v="${v}">${face(v)}<span>${CK_LBL[v]}</span></button>`).join('')}</div>
      <p class="small muted ck-foot">Chỉ cần một chạm. Lưu trên máy này.</p></div>`;
    box.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
      const rec = { v: b.dataset.v, said: said.map(x => x[0]), pick: [], tag: ckTag(tT), t: Date.now() };
      ckPut(R, target, rec); const m = ckMine(R), c = Object.keys(m).length;
      box.innerHTML = `<div class="ck-card done"><span class="fl-lab">Đã ghi</span><h3 class="ck-h">Cảm ơn, mai gặp lại.</h3>
        ${c < CK_NEED ? `<div class="ck-prog"><div class="ck-bar"><i style="width:${Math.round(c / CK_NEED * 100)}%"></i></div><p><b>${c}/${CK_NEED} ngày.</b> Chấm thêm ${CK_NEED - c} ngày nữa là biết Tứ Chiếu đúng với bạn tới đâu.</p></div>` : `<p>Đủ ${CK_NEED} ngày rồi. <button type="button" class="fl-link ck-open">Xem đúng tới đâu ›</button></p>`}
        ${rec.v !== 'k' ? `<div class="ck-said"><b>Ý nào đúng nhất?</b> <span class="small muted">(không bắt buộc)</span><div class="ck-chips">${said.map(([k, t]) => `<button type="button" data-k="${k}">${esc(t.replace(/^(Nên|Tránh): /, ''))}</button>`).join('')}</div></div>` : ''}</div>`;
      anim(box.firstElementChild, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 320);
      box.querySelectorAll('[data-k]').forEach(c2 => c2.onclick = () => { const on = c2.getAttribute('aria-pressed') !== 'true'; c2.setAttribute('aria-pressed', on);
        const r2 = ckMine(R)[target]; r2.pick = [...box.querySelectorAll('[data-k][aria-pressed=true]')].map(x => x.dataset.k); ckPut(R, target, r2); });
      bindOpen();
    });
    function bindOpen() { box.querySelectorAll('.ck-open').forEach(x => x.onclick = () => ckSheet(R, x)); }
  }
  function ckSheet(R, from) {
    const mine = ckMine(R), days = Object.keys(mine).sort(), n = days.length;
    const ok = r => r.v === 'd' || r.v === 'h', rate = arr => arr.length ? arr.filter(ok).length : 0;
    const pct = n ? Math.round(rate(days.map(d => mine[d])) / n * 100) : 0;
    // lịch 35 ngày gần nhất
    const now = new Date(), cells = [];
    for (let i = 34; i >= 0; i--) { const d = localYmd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)), r = mine[d];
      cells.push(`<i class="ck-c ${r ? r.v : 'e'}" title="${d.split('-').reverse().join('/')}${r ? ': ' + CK_LBL[r.v] : ''}"></i>`); }
    // điều rút ra: chỉ nói khi đủ số ngày, nói thật cả khi không đúng
    const ins = [], recs = days.map(d => mine[d]);
    const hard = recs.filter(r => r.tag && r.tag.moon === 'khó');
    if (hard.length >= 3) { const k = rate(hard); ins.push(k / hard.length >= .65 ? [`Ngày báo dễ mệt, bạn thấy đúng`, `${k}/${hard.length} lần. Gặp ngày như vậy nên xếp việc nhẹ.`] : [`Ngày báo dễ mệt, chưa trúng lắm với bạn`, `Chỉ đúng ${k}/${hard.length} lần. Ngày đó cứ làm như thường.`]); }
    const hd = recs.filter(r => r.tag && r.tag.hoang), hx = recs.filter(r => r.tag && !r.tag.hoang);
    if (hd.length >= 4 && hx.length >= 4) { const a = rate(hd) / hd.length, b = rate(hx) / hx.length;
      ins.push(Math.abs(a - b) < .15 ? ['Ngày tốt hay xấu không khác mấy với bạn', `Ngày hoàng đạo đúng ${rate(hd)}/${hd.length} lần, ngày thường ${rate(hx)}/${hx.length} lần. Việc nhỏ khỏi cần chờ ngày đẹp.`]
        : a > b ? ['Ngày hoàng đạo bạn thấy suôn hơn', `Đúng ${Math.round(a * 100)}% so với ${Math.round(b * 100)}% ngày thường. Việc quan trọng nên xếp vào ngày hoàng đạo.`]
        : ['Ngày hoàng đạo không suôn hơn với bạn', `Chỉ ${Math.round(a * 100)}%, ngày thường lại ${Math.round(b * 100)}%. Đừng chờ ngày đẹp mới làm.`]); }
    const cnt = {}; recs.forEach(r => (r.pick || []).forEach(k => cnt[k] = (cnt[k] || 0) + 1));
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0], NAME = { theme: 'Chủ đề trong ngày', mood: 'Tâm trạng', nen: 'Việc nên làm', tranh: 'Việc nên tránh' };
    if (top && top[1] >= 3) ins.push([`${NAME[top[0]]} là phần trúng nhất`, `Bạn chọn phần này ${top[1]} lần.`]);
    const enough = n >= CK_NEED;
    UI.openSheet(`<div class="sh-top"><div><span class="fl-lab">${n} ngày đã chấm</span><h3 id="sheetTitle">Đúng với bạn tới đâu?</h3></div></div>
      ${enough ? `<div class="ck-big"><b>${pct}%</b><span>số ngày bạn thấy Tứ Chiếu nói đúng hoặc hơi đúng</span></div>` : `<div class="ck-prog"><div class="ck-bar"><i style="width:${Math.round(n / CK_NEED * 100)}%"></i></div><p><b>${n}/${CK_NEED} ngày.</b> Chấm thêm ${CK_NEED - n} ngày nữa là thấy rõ. Hiện tạm ${pct}% đúng hoặc hơi đúng.</p></div>`}
      <div class="ck-cal">${cells.join('')}</div>
      <div class="ck-lg"><span><i class="ck-c d"></i>Đúng</span><span><i class="ck-c h"></i>Hơi đúng</span><span><i class="ck-c k"></i>Không</span><span><i class="ck-c e"></i>Chưa chấm</span></div>
      ${enough && ins.length ? ins.map(([h, p]) => `<div class="ck-ins"><b>${esc(h)}</b><p>${esc(p)}</p></div>`).join('') : enough ? '<p class="small muted">Chưa đủ ngày giống nhau để so. Chấm thêm ít hôm nữa.</p>' : ''}
      <p class="small muted" style="margin-top:12px">Rút ra từ những lần bạn chấm, chưa phải kết luận. Chỉ lưu trên máy này.</p>`, from);
  }

  /* ---------- Gợi ý giao diện theo Mặt Trăng, hai chiều: ngày khó mà đang Vui → mời Yên; ngày thuận mà đang Yên → mời Vui ---------- */
  function moodTip(T, ymd) {
    const box = todayBox.querySelector('.fl-mood'); if (!box) return;
    const k = 'tuchieu:moodtip:' + ymd; let off = false; try { off = !!localStorage.getItem(k); } catch (e) {}
    const kind = T.moon && T.moon.hit && T.moon.hit.kind, skin = document.documentElement.dataset.skin === 'vui' ? 'vui' : 'yen';
    const tip = kind === 'khó' && skin === 'vui' ? { to: 'yen', p: 'Hôm nay Mặt Trăng chiếu khó, dễ mệt hơn thường. Đổi sang giao diện Yên cho dịu mắt?', b: 'Đổi sang Yên' }
      : kind === 'thuận' && skin === 'yen' ? { to: 'vui', p: 'Hôm nay Mặt Trăng chiếu thuận, dễ thấy hứng khởi. Thử giao diện Vui cho tươi?', b: 'Thử Vui' } : null;
    if (!tip || off || ymd !== localYmd(new Date())) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = `<p>${tip.p}</p><button type="button" class="btn-ghost btn-sm" data-to="${tip.to}">${tip.b}</button><button type="button" class="fl-mood-x" aria-label="Ẩn gợi ý">×</button>`;
    const done = () => { try { localStorage.setItem(k, 1); } catch (e) {} box.hidden = true; };
    box.querySelector('[data-to]').onclick = () => { done(); UI.setSkin(tip.to); };
    box.querySelector('.fl-mood-x').onclick = done;
  }
  document.addEventListener('tc:skin', () => { if (UI.R() && lastYmd) renderToday(UI.R(), lastYmd); });
  function themeMeta() { const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = document.documentElement.dataset.skin === 'vui' ? '#FFF6E9' : '#131110'; }
  themeMeta(); document.addEventListener('tc:skin', themeMeta);

  let tm; new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(tidy, 30); }).observe($('#result'), { childList: true, subtree: true });
  tidy();
  // mở lại lá số đã lưu: chạy sau cùng, khi mọi khối ở trên đã dựng xong
  let saved = null; try { saved = localStorage.getItem('tuchieu:last'); } catch (e) {}
  if (saved && UI.R()) { arrange(true); showResult(); restoreReading(); } else buildLuan();
  // mở từ thông báo: vào thẳng Hôm nay
  if (location.hash === '#homnay' && UI.R()) { open('homnay'); history.replaceState(null, '', location.pathname + location.search); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.kind === 'open' && e.data.hash === '#homnay' && UI.R()) open('homnay'); });
})();
